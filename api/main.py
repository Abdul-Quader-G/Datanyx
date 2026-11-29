"""JalRakShak API. Run from the repo root:  uvicorn api.main:app --reload --port 8000   (docs at /docs)

Serves the pipeline's exports (app/web/src/generated/*.json) and runs the pipeline's own risk and procurement
functions for interactive requests, so the API and the app's offline fallback use the same model.
"""
import json
import os
import re
import sys
from functools import lru_cache
from pathlib import Path
from typing import Literal, Optional

import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from pipeline import config as C  # noqa: E402
from pipeline import procurement as P  # noqa: E402
from pipeline import risk as R  # noqa: E402

GEN = C.OUT_WEB
ARTIFACTS = ROOT / "pipeline" / "artifacts" / "community_members.npz"
# Set ASSISTANT_LLM=1 (and implement _llm_reply) to answer free text with a language model instead of rules.
USE_LLM = os.getenv("ASSISTANT_LLM", "0") == "1"


def _load(name):
    path = GEN / f"{name}.json"
    if not path.exists():
        raise RuntimeError(f"{path} is missing: run `python pipeline/run.py` first")
    return json.loads(path.read_text(encoding="utf-8"))


DATA = {n: _load(n) for n in ("meta", "cells", "stations", "clusters", "rainfall", "coverage", "crosscheck", "backtest", "communities", "borewells", "divisions", "alerts")}
MEMBERS = dict(np.load(ARTIFACTS)) if ARTIFACTS.exists() else {}
COMMUNITIES = {c["id"]: c for c in DATA["communities"]}

app = FastAPI(title="JalRakShak API", version="1.0", description="Groundwater early warning for Hyderabad: real data, forecasts, risk and planning.")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["*"], allow_headers=["*"])


def _community_model(cid: str):
    """Rebuild the pipeline's community dict (with borewells) + its daily depth members."""
    if cid not in COMMUNITIES:
        raise HTTPException(404, f"Unknown community {cid}")
    if cid not in MEMBERS:
        raise HTTPException(503, "Model members are missing: run `python pipeline/run.py`")
    c = COMMUNITIES[cid]
    wells = [w for w in DATA["borewells"] if w["community_id"] == cid]
    com = {**c, "borewells": [{"name": w["name"], "intake_m": w["intake_m"], "s0": w["s0"], "yield_kl_day": w["yield_kl_day"]} for w in wells]}
    return com, MEMBERS[cid].astype(float)


# ---------- models ----------
class Health(BaseModel):
    status: str
    as_of: str
    model_run: str
    final_model: str


class WhatIfIn(BaseModel):
    community_id: str = "GM-014"
    stagger: bool = False
    demand_cut: float = Field(0.0, ge=0, le=0.6, description="Share of demand cut, 0–0.6")
    pits: int = Field(0, ge=0, le=20)
    tanker: bool = False


class Band(BaseModel):
    p10: float
    p50: float
    p90: float


class WhatIfOut(BaseModel):
    community_id: str
    days_p10: int
    days_p50: int
    days_p90: int
    bw2_win_p50: int
    bw2_premonsoon: float
    dwc_p50: float
    net_draw: float
    cost_inr: int
    recharge_kl_next_monsoon: int
    p_gain_14: float
    first_failing_well: str
    series: dict


class ProcurementIn(BaseModel):
    horizon_days: int = Field(30, ge=7, le=30)
    risk_level: Literal["P50", "P75", "P90"] = "P50"
    assumptions: Optional[dict] = None


class AssistantIn(BaseModel):
    community_id: str = "GM-014"
    text: str


class AssistantOut(BaseModel):
    reply: str
    whatif_result: Optional[WhatIfOut] = None


# ---------- read endpoints ----------
@app.get("/api/health", response_model=Health)
def health():
    m = DATA["meta"]
    return {"status": "ok", "as_of": m["as_of"], "model_run": m["model_run"], "final_model": m["final_model"]["name"]}


@app.get("/api/meta")
def meta():
    return DATA["meta"]


@app.get("/api/cells")
def cells():
    return DATA["cells"]


@app.get("/api/stations")
def stations():
    return DATA["stations"]


@app.get("/api/clusters")
def clusters():
    return DATA["clusters"]


@app.get("/api/rainfall")
def rainfall():
    return DATA["rainfall"]


@app.get("/api/backtest")
def backtest():
    return DATA["backtest"]


@app.get("/api/divisions")
def divisions():
    return DATA["divisions"]


@app.get("/api/communities")
def communities():
    return [{k: c[k] for k in ("id", "name", "locality", "lat", "lng", "hex", "residents", "flats", "hero")} | {"resilience": c["resilience"]} for c in DATA["communities"]]


@app.get("/api/communities/{cid}")
def community(cid: str):
    if cid not in COMMUNITIES:
        raise HTTPException(404, f"Unknown community {cid}")
    c = COMMUNITIES[cid]
    return {**{k: v for k, v in c.items() if k != "whatif"}, "borewells": [w for w in DATA["borewells"] if w["community_id"] == cid]}


@app.get("/api/alerts")
def alerts(role: Literal["rwa", "board", "research"] = Query("board"), community_id: Optional[str] = None):
    a = DATA["alerts"]
    if role == "research":
        return [x for x in a if "board" in x["audience"] and x["level"] != "Act"]
    out = [x for x in a if role in x["audience"]]
    if role == "rwa" and community_id:
        out = [x for x in out if x.get("community_id") in (None, community_id)]
    return out


# ---------- interactive endpoints ----------
@app.post("/api/whatif", response_model=WhatIfOut)
def whatif(body: WhatIfIn):
    com, dd = _community_model(body.community_id)
    r = R.whatif(com, dd, int(COMMUNITIES[body.community_id]["seed"]), body.stagger, body.demand_cut, body.pits, body.tanker)
    return {"community_id": body.community_id, **r}


@app.post("/api/procurement")
def procurement(body: ProcurementIn):
    return P.plan(DATA["divisions"], body.horizon_days, body.risk_level, body.assumptions)


def _parse(text: str):
    """Rule-based intent parsing (mirrors app/web/src/lib/assistant.ts)."""
    q = text.lower()
    x = {"stagger": False, "demand_cut": 0.0, "pits": 0, "tanker": False}
    hit = False
    if re.search(r"stagger|alternate|different (hours|times)", q):
        x["stagger"] = hit = True
    cut = re.search(r"(?:cut|reduce|save|less)[^\d]{0,20}(\d{1,2})\s*%|(\d{1,2})\s*%", q)
    if cut:
        x["demand_cut"] = min(40, round(int(cut.group(1) or cut.group(2)) / 5) * 5) / 100; hit = True
    elif re.search(r"cut|reduce|save water|less water", q):
        x["demand_cut"] = 0.2; hit = True
    pits = re.search(r"(\d{1,2})\s*(?:recharge\s*)?pits?", q)
    if pits:
        x["pits"] = min(12, int(pits.group(1))); hit = True
    elif re.search(r"pit|recharge", q):
        x["pits"] = 3; hit = True
    if "tanker" in q:
        x["tanker"] = hit = True
    return x if hit else None


def _llm_reply(text: str, cid: str) -> str:  # pragma: no cover
    # TODO(LLM): call a language model here, grounded in /api/communities/{cid} and /api/whatif results.
    raise NotImplementedError


@app.post("/api/assistant", response_model=AssistantOut)
def assistant(body: AssistantIn):
    if USE_LLM:
        return {"reply": _llm_reply(body.text, body.community_id)}
    c = COMMUNITIES.get(body.community_id) or next(iter(COMMUNITIES.values()))
    mix = _parse(body.text)
    if mix:
        r = whatif(WhatIfIn(community_id=c["id"], **mix))
        parts = [p for p, on in (("stagger pumps", mix["stagger"]), (f"cut demand {round(mix['demand_cut'] * 100)}%", mix["demand_cut"] > 0),
                                 (f"{mix['pits']} recharge pits", mix["pits"] > 0), ("book 2 tankers", mix["tanker"])) if on]
        if r["days_p50"] > 0:
            reply = f"With {' + '.join(parts)}: about {r['days_p50']} extra days before {r['first_failing_well']} fails (likely {r['days_p10']}–{r['days_p90']}), for ₹{r['cost_inr']:,}."
        else:
            reply = f"{' + '.join(parts).capitalize()} doesn't add days before {r['first_failing_well']} fails. Cost ₹{r['cost_inr']:,}."
        return {"reply": reply, "whatif_result": r}
    q = body.text.lower()
    res = c["resilience"]
    if re.search(r"how (many|long)|days (left|of water)|run(s)? (out|dry)|\btank\b", q):
        return {"reply": f"About {round(res['dwc_days']['p50'])} days of water left (likely {round(res['dwc_days']['p10'])}–{round(res['dwc_days']['p90'])}). Order tankers by {res['order_by']}."}
    if re.search(r"which (bore)?well|borewell|weakest|at risk|fail", q):
        wells = sorted([w for w in DATA["borewells"] if w["community_id"] == c["id"]], key=lambda w: -w["p_premonsoon"])
        w = wells[0]
        return {"reply": f"{w['name']} is most at risk: {round(w['p_premonsoon'] * 100)}% chance of failing before the monsoon."}
    return {"reply": 'I can work out how many days a change buys you. Try "stagger the pumps", "cut 20%", "4 pits" or "book a tanker".'}
