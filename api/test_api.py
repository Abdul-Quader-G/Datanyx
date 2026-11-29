from fastapi.testclient import TestClient

from api.main import app

client = TestClient(app)


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok" and body["as_of"] == "2026-11-28" and body["final_model"]


def test_whatif_matches_export():
    """The API runs the pipeline's own model, so it must reproduce the exported what-if grid exactly."""
    gm = next(c for c in client.get("/api/communities").json() if c["hero"])
    r = client.post("/api/whatif", json={"community_id": gm["id"], "stagger": True, "demand_cut": 0.2})
    assert r.status_code == 200
    body = r.json()
    assert body["days_p10"] <= body["days_p50"] <= body["days_p90"]
    assert body["cost_inr"] > 0
    assert len(body["series"]["p50"]) == 15
    exported = client.get(f"/api/communities/{gm['id']}").json()
    assert exported["bundles"][1]["days_p50"] == body["days_p50"]


def test_procurement():
    r = client.post("/api/procurement", json={"horizon_days": 30, "risk_level": "P50"})
    assert r.status_code == 200
    body = r.json()
    assert body["total"]["contractedTankers"] > 0
    assert len(body["costCurve"]) > 10
    assert body["sweetSpot"]["total"] <= max(p["total"] for p in body["costCurve"])


def test_assistant_parses_a_mix():
    r = client.post("/api/assistant", json={"community_id": "GM-014", "text": "stagger and cut 20%"})
    assert r.status_code == 200
    assert r.json()["whatif_result"]["days_p50"] >= 0
