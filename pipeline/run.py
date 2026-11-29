"""One command: python pipeline/run.py  ->  app/web/src/generated/*.json and pipeline/RESULTS.md."""
import json
import re
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pipeline import config as C  # noqa: E402
from pipeline import backtest, clusters, hex_build, ml_forecast as ML, procurement, rainfall, risk, simulated, stat_forecast as SF, stations  # noqa: E402
from pipeline.report import write_results  # noqa: E402

T0 = time.time()
# Windows consoles may use a legacy code page; never let a log line (e.g. the rupee sign) crash the run.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def log(msg):
    print(f"[{time.time() - T0:5.1f}s] {msg}", flush=True)


def write(name, obj):
    C.OUT_WEB.mkdir(parents=True, exist_ok=True)
    (C.OUT_WEB / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8")


def qc_pass_rate():
    txt = (C.DATA / "qc_report.txt").read_text(encoding="utf-8")
    m = re.search(r"valid readings: ([\d,]+) of ([\d,]+) \(([\d.]+)%\)", txt)
    valid, total, pct = (int(m.group(1).replace(",", "")), int(m.group(2).replace(",", "")), float(m.group(3))) if m else (None, None, None)
    return {"valid": valid, "total": total, "pass_pct": pct, "text": txt}


def main():
    rng = np.random.default_rng(C.SEED)
    # ---------- A2 stations (REAL) ----------
    m, meta, counts = stations.load_levels()
    st_all = pd.read_csv(C.DATA / "stations_region.csv")
    log(f"stations: {m.station_id.nunique()} DWLR stations with >= {C.MIN_MONTHS} months "
        f"({int(meta.loc[m.station_id.unique(), 'in_core_grid'].sum())} in the core grid), months {C.mi_to_str(int(m.mi.min()))}..{C.mi_to_str(int(m.mi.max()))}")

    # ---------- A3 rainfall (REAL) ----------
    rain = rainfall.monsoon_2026()
    ratios = rainfall.water_year_ratios(rain["ratio"])
    log(f"rainfall: monsoon ratio 2026 r = {rain['ratio']} (Aug–Nov, IMD); 2024 Yearbook ratio {ratios[2024]}; history file: {rainfall.history_available()}")

    # ---------- A6 backtest (REAL VALIDATION) ----------
    bt = backtest.run(m, meta, ratios, log=log)

    # ---------- A4/A5 production forecasts ----------
    fits, regional = stations.fit_all(m)
    ia = stations.interannual_sd(m)
    stat = SF.run(fits, None, C.HORIZON_MI, ratios, ia_sd=ia)
    df = ML.training_table(fits, meta, ratios)
    params = bt["ml_params"]  # tuned by GroupKFold in the backtest (training data only); reused here
    models = ML.fit(df, params)
    importance = ML.importance(models, df)
    ml = ML.recursive_forecast(models, fits, meta, ratios, {s: f["last_mi"] for s, f in fits.items()}, C.HORIZON_MI)
    log(f"forecasts: stat ensemble ({C.N_MEMBERS} members) + ML quantile GBM ({params}); top feature: {importance[0]['feature']}")

    # Final-model members on a common monthly axis (Jan 2026 .. Jun 2027)
    months = np.arange(C.to_mi("2026-01"), C.HORIZON_MI + 1)
    sids = sorted(fits)
    M = np.zeros((len(sids), C.N_MEMBERS, len(months)))
    for i, s in enumerate(sids):
        mo, mem = stat[s]
        _, ml_med, ml_w = ml[s]
        if bt["final_key"] == "ml":
            mem = ML.members_from(mem, ml_med, ml_w)
        elif bt["final_key"] == "blend":
            mem = ML.members_from(mem, (np.median(mem, axis=0) + ml_med) / 2, ml_w, widen=1.2)
        M[i] = mem[:, np.searchsorted(mo, months)]
    st_lat = np.array([float(meta.loc[s, "lat"]) for s in sids])
    st_lon = np.array([float(meta.loc[s, "lon"]) for s in sids])

    # a year before AS_OF: observed Nov 2025 where available, otherwise the station model's own estimate
    nov25 = C.to_mi("2025-11")
    year_ago = []
    for s in sids:
        f = fits[s]
        obs = dict(zip(f["t_obs"].tolist(), f["y_obs"].tolist()))
        year_ago.append(obs.get(nov25, f["mean"] + f["slope"] * (nov25 - f["tc"]) + f["profile"][10]))
    year_ago = np.array(year_ago)

    # ---------- A8 hexes ----------
    cells, HM, hx = hex_build.build(sids, st_lat, st_lon, M, months, year_ago)
    log(f"hexes: {len(cells)} H3 res-{C.H3_RES} cells; median dtw {np.median([c['dtw_p50'] for c in cells]):.1f} m")

    # ---------- A7 clusters ----------
    cl = clusters.run(fits, log=log)

    # ---------- A9 simulated assets + A10 risk ----------
    dtw_now = {c["h3"]: c["dtw_p50"] for c in cells}
    coms = simulated.communities(dtw_now)
    H = risk.horizon_days()
    out_coms, out_wells, members_out = [], [], {}
    for ci, com in enumerate(coms):
        k = hx["index"][com["hex"]]
        dd, dates = hex_build.daily(HM[k], months, C.AS_OF, C.HORIZON_END)  # [N, D]
        seed = C.SEED + 100 + ci
        members_out[com["id"]] = dd.astype(np.float32)
        base = risk.resilience(com, dd, seed)
        fd = base.pop("fail_days")
        wells = []
        s_eff = risk.effective_drawdown(com["borewells"], False, 0.0)
        for w, f, se in zip(com["borewells"], fd, s_eff):
            ws = risk.well_summary(f, H, risk.cutoff_day())
            col = round(w["intake_m"] - dtw_now[com["hex"]] - se, 1)
            drivers = [f"Pump sits {max(0.0, round(col, 1))} m above the pumping water level today" if col > 0 else "Pumping water level is already at the pump",
                       f"Its own drawdown {w['s0']} m, plus {round(se - w['s0'], 1)} m from neighbouring wells pumping at the same time" if se > w["s0"] else f"Own drawdown {w['s0']} m",
                       f"Area water table expected to fall about {cells[k]['decline_p50']} m a month until the monsoon"]
            wells.append({"community_id": com["id"], "id": w["id"], "name": w["name"], "intake_m": w["intake_m"], "total_depth_m": w["total_depth_m"],
                          "yield_lpm": w["yield_lpm"], "age_years": w["age_years"], "status": "dry" if ws["model_status"] == "Dry" else "ok",
                          "available_column_m": max(0.0, col), "peak_drawdown_m": round(float(se), 1), "s0": w["s0"], "yield_kl_day": w["yield_kl_day"],
                          "drivers": drivers, "intake_estimated": w["intake_estimated"], **ws})
        grid = risk.whatif_grid(com, dd, seed)
        sel = lambda st, cut, tk: grid[f"{int(st)}|{cut:.2f}|{int(tk)}"]  # noqa: E731
        has_pair = len(com["borewells"]) >= 2
        a = sel(True, 0.0, False) if has_pair else sel(False, 0.0, False)
        b = sel(True, 0.2, False)
        conf = cells[k]["ci_band"]
        ff = com["borewells"][risk.first_failing(fd)]["name"]
        bundles = [
            {"id": "A", "title": "Stagger the borewell pumps", "detail": f"Run the wells at different hours so their drawdown cones stop overlapping. Same daily volume; delays {ff}'s failure.",
             "cost_inr": 0, "days_p10": a["days_p10"], "days_p50": a["days_p50"], "days_p90": a["days_p90"], "season": "Immediate", "confidence": conf},
            {"id": "B", "title": "Stagger + cut demand 20%", "detail": f"Bundle A plus tap aerators and dual-flush retrofits across {com['flats']} flats.",
             "cost_inr": int(round(0.2 * com["flats"] * risk.COST_PER_FLAT_FULL_CUT)), "days_p10": b["days_p10"], "days_p50": b["days_p50"], "days_p90": b["days_p90"], "season": "Immediate", "confidence": conf},
            {"id": "C", "title": "Three recharge pits", "detail": "Pits fed by roof runoff. They add water to the aquifer when it rains, not before.",
             "cost_inr": int(3 * risk.PIT_COST), "days_p10": 0, "days_p50": 0, "days_p90": 0, "season": "Next monsoon", "confidence": "Low"},
        ]
        # fan chart: history (observed IDW where readings exist, else the model) + daily forecast percentiles
        W = hx["W"][k]
        hist_m = np.arange(C.to_mi("2025-06"), C.AS_OF_MI + 1)
        h_p50, h_obs = [], []
        for mi in hist_m:
            if mi < months[0]:
                vals, ws_, obs_v, obs_w = [], [], [], []
                for j, s in enumerate(sids):
                    if W[j] <= 0:
                        continue
                    f = fits[s]; o = dict(zip(f["t_obs"].tolist(), f["y_obs"].tolist()))
                    est = o.get(int(mi), f["mean"] + f["slope"] * (mi - f["tc"]) + f["profile"][mi % 12])
                    vals.append(est); ws_.append(W[j])
                    if int(mi) in o:
                        obs_v.append(o[int(mi)]); obs_w.append(W[j])
                h_p50.append(float(np.average(vals, weights=ws_)))
                h_obs.append(float(np.average(obs_v, weights=obs_w)) if obs_w and sum(obs_w) >= 0.5 else None)
            else:
                h_p50.append(float(np.median(HM[k][:, list(months).index(mi)])))
                h_obs.append(None)
        hist_days = pd.date_range(C.mi_mid(int(hist_m[0])), C.AS_OF - pd.Timedelta(days=1), freq="D")
        pos = np.array([(d.year * 12 + d.month - 1) + (d.day - 15) / 30.44 for d in hist_days])
        hp = np.interp(pos, hist_m.astype(float), h_p50)
        obs_daily = [None] * len(hist_days)
        for mi, ov in zip(hist_m, h_obs):
            if ov is None:
                continue
            day = C.mi_mid(int(mi))
            if day in hist_days:
                obs_daily[hist_days.get_loc(day)] = round(ov, 2)
        fq = np.percentile(dd, [5, 25, 50, 75, 95], axis=0)
        fan = {"history": {"start": hist_days[0].strftime("%Y-%m-%d"), "p50": [round(float(x), 2) for x in hp], "obs": obs_daily},
               "forecast": {"start": dates[0], **{f"p{p:02d}": [round(float(x), 2) for x in fq[i]] for i, p in enumerate((5, 25, 50, 75, 95))}}}
        res = {"community_id": com["id"], "dwc_days": base["dwc_days"], "p_empty": base["p_empty"], "order_by": risk.order_by(base["dwc_days"]["p10"]),
               "unserved_kl_14d": base["unserved_kl_14d"], "confidence": conf, "storage_kl": com["storage_kl"], "capacity_kl": com["capacity_kl"],
               "demand_kl_day": round(com["residents"] * com["lpcd"] / 1000, 1),
               "borewell_kl_day": round(sum(w["yield_kl_day"] for w, ww in zip(com["borewells"], wells) if ww["model_status"] != "Dry"), 1),
               "municipal_kl_day": round(com["supply_kl_per_day_delivered"] * com["supply_days_per_week"] / 7, 1)}
        out_coms.append({**{k2: v for k2, v in com.items() if k2 != "borewells"}, "resilience": res, "bundles": bundles, "whatif": grid,
                         "storage_base": base["series"], "net_draw": base["net_draw"], "fan": fan, "hex_ci": cells[k]["ci"],
                         "hex_decline": cells[k]["decline_p50"], "hex_dtw": cells[k]["dtw_p50"], "seed": seed})
        out_wells.extend(wells)
    gm = next(c for c in out_coms if c["hero"])
    log(f"communities: {len(out_coms)}; Green Meadows days of water {gm['resilience']['dwc_days']}, order by {gm['resilience']['order_by']}")

    # divisions (SIMULATED bookings driven by the real hex trend)
    city_mean = {int(mi): float(np.mean(np.median(HM[:, :, i], axis=1))) for i, mi in enumerate(months)}
    div_depth = {}
    for name in {c["division"] for c in cells}:
        rows = [i for i, c in enumerate(cells) if c["division"] == name]
        med = np.median(HM[rows], axis=1).mean(axis=0)   # mean over the division's hexes of the member median
        div_depth[name] = {int(mi): float(med[i]) for i, mi in enumerate(months)}
    divs = simulated.divisions(cells, city_mean, division_depth=div_depth)
    proc = procurement.plan(divs, 30, "P50")
    log(f"divisions: {len(divs)}; recommended fleet {proc['total']['contractedTankers']} tankers; saving vs reactive ₹{proc['savingsVsReactive'] / 1e5:.1f} lakh")

    # ---------- stations export ----------
    lv = pd.read_csv(C.DATA / "levels_monthly_unified.csv")
    lv = lv[lv.source == "DWLR_telemetry"]
    yoy = {}
    for sid, g in lv.groupby("station_id"):
        g = g.set_index("month").depth_bgl_m
        pairs = [g[f"2025-{mo:02d}"] - g[f"2024-{mo:02d}"] for mo in range(1, 13) if f"2025-{mo:02d}" in g.index and f"2024-{mo:02d}" in g.index]
        if len(pairs) >= 3:
            yoy[sid] = (round(float(np.median(pairs)), 2), len(pairs), round(float(g.iloc[-1]), 2), g.index[-1])
    now_st = hex_build.interp_months(M, months, C.AS_OF)
    sidx = {s: i for i, s in enumerate(sids)}
    st_out = []
    for r in st_all[st_all.usable == True].itertuples():  # noqa: E712
        d = {"id": r.station_id, "name": r.station, "source": r.source, "kind": "DWLR" if r.source != "CGWB_manual" else "Periodic",
             "lat": round(float(r.lat), 5), "lng": round(float(r.lon), 5), "in_core_grid": bool(r.in_core_grid), "median_depth_m": round(float(r.median_depth_m), 2),
             "first_time": str(r.first_time)[:10], "last_time": str(r.last_time)[:10], "n_valid": int(r.n_valid), "modelled": r.station_id in sidx}
        if r.station_id in yoy:
            d.update({"yoy_change_m": yoy[r.station_id][0], "yoy_pairs": yoy[r.station_id][1], "latest_depth_m": yoy[r.station_id][2], "latest_month": yoy[r.station_id][3]})
        if r.station_id in sidx:
            q = np.percentile(now_st[sidx[r.station_id]], [10, 50, 90])
            d.update({"nowcast": {"p10": round(float(q[0]), 1), "p50": round(float(q[1]), 1), "p90": round(float(q[2]), 1)},
                      "slope_m_per_month": round(fits[r.station_id]["slope"], 3), "cluster": cl["labels"].get(r.station_id)})
        st_out.append(d)

    # ---------- alerts (from the results) ----------
    alerts = []
    t = lambda hh, mm: f"{C.AS_OF.strftime('%Y-%m-%d')}T{hh:02d}:{mm:02d}:00+05:30"  # noqa: E731
    for c in out_coms:
        r_ = c["resilience"]
        if r_["p_empty"]["d7"] >= 0.25:
            od = pd.Timestamp(r_["order_by"])
            alerts.append({"id": f"{c['id']}-order", "level": "Act", "rule": "Order tankers now", "scope": f"{c['name']} · {c['id']}", "community_id": c["id"],
                           "title": f"Order a tanker by {od.strftime('%a %d %b').replace(' 0', ' ')}",
                           "body": f"Tank likely empty in {r_['dwc_days']['p10']:.0f}–{r_['dwc_days']['p90']:.0f} days. Book 2 × 10 kL now and stagger the borewell pumps.",
                           "confidence": r_["confidence"], "opened_at": t(7, 5), "audience": ["rwa"]})
            alerts.append({"id": f"{c['id']}-empty", "level": "Act", "rule": "Tank may run empty", "scope": f"{c['name']} · {c['id']}", "community_id": c["id"],
                           "title": f"{round(r_['p_empty']['d7'] * 100)}% chance the tank runs dry within 7 days",
                           "body": f"Borewells and municipal supply cover about {r_['borewell_kl_day'] + r_['municipal_kl_day']:.1f} kL of the {r_['demand_kl_day']} kL used each day.",
                           "confidence": r_["confidence"], "opened_at": t(7, 5), "audience": ["rwa"]})
    for w in out_wells:
        if w["p_premonsoon"] >= 0.5 and w["model_status"] != "Dry":
            c = next(x for x in out_coms if x["id"] == w["community_id"])
            win = f"most likely in {w['win_p10']}–{w['win_p90'] if w['win_p90'] is not None else 'beyond ' + str(H)} days" if w["win_p10"] is not None else "later this season"
            alerts.append({"id": f"{w['community_id']}-{w['id']}", "level": "Warning", "rule": "Borewell failure risk", "scope": f"{w['name']} · {c['name']}", "community_id": w["community_id"],
                           "title": f"{w['name']} may fail before the monsoon ({round(w['p_premonsoon'] * 100)}%)", "body": f"{win.capitalize()}. Staggering pump hours delays it.",
                           "confidence": c["resilience"]["confidence"], "opened_at": t(7, 4), "audience": ["rwa"]})
    for d in sorted(divs, key=lambda x: -x["gap_72h"]):
        if d["gap_72h"] > 0:
            alerts.append({"id": f"gap-{d['division']}", "level": "Warning", "rule": "Tanker capacity gap", "scope": f"{d['division']} division",
                           "title": "Bookings may exceed delivery capacity in the next 72 hours",
                           "body": f"Forecast shortfall of about {d['gap_72h']} bookings over 3 days (probability {d['p_gap']}). Consider moving spare fleet from eastern divisions.",
                           "opened_at": t(7, 6), "audience": ["board"]})
    fast = [c for c in cells if c["decline_p50"] > 0.5]
    if fast:
        locs = pd.Series([c["locality"] for c in fast]).value_counts().index[:3].tolist()
        alerts.append({"id": "rapid-decline", "level": "Warning", "rule": "Rapid decline", "scope": f"{len(fast)} hexes · {', '.join(locs)}",
                       "title": "Water table falling faster than 0.5 m a month", "body": f"Until April 2027 (median forecast). Check commercial extraction and filling points.",
                       "confidence": "Medium", "opened_at": t(7, 5), "audience": ["board"]})
    for d in divs:
        if d["anomaly"]:
            alerts.append({"id": f"anomaly-{d['division']}", "level": "Watch", "rule": "Tanker demand anomaly", "scope": f"{d['division']} division",
                           "title": "Bookings unusually high for 3 of the last 5 days", "body": "Robust z-score above 2. Often an early sign of borewells failing in the division.",
                           "opened_at": t(7, 6), "audience": ["board"]})
    top = min(cells, key=lambda c: c["rank_p50"])
    alerts.append({"id": "hotspot", "level": "Watch", "rule": "Top priority hotspot", "scope": f"{top['locality']} hex",
                   "title": f"{top['locality']} is the city's top priority", "body": f"Rank 1 (likely {top['rank_p10']}–{top['rank_p90']}), PRI {top['pri']}.",
                   "confidence": top["ci_band"], "opened_at": t(7, 7), "audience": ["board"]})
    alerts.append({"id": "telemetry-gap", "level": "System", "rule": "Data gap", "scope": "DWLR network",
                   "title": "No telemetry since 31 Dec 2025", "body": "Forecasts start from each station's last reading; ranges are wider for it. 2026 rainfall comes from IMD (19 Aug–27 Nov).",
                   "opened_at": t(6, 0), "audience": ["board"]})

    # ---------- A11 exports ----------
    qc = qc_pass_rate()
    cross = pd.read_csv(C.DATA / "cross_check_manual_vs_dwlr.csv")
    cov = pd.read_csv(C.DATA / "coverage_by_month.csv")
    yb = pd.read_csv(C.DATA / "yearbook_dtw_district_2024_25.csv")
    meta_out = {
        "as_of": C.AS_OF.strftime("%Y-%m-%d"), "model_run": C.MODEL_RUN, "horizon_end": C.HORIZON_END.strftime("%Y-%m-%d"),
        "monsoon_onset": C.MONSOON_ONSET.strftime("%Y-%m-%d"), "premonsoon_cutoff": C.PREMONSOON_CUTOFF.strftime("%Y-%m-%d"),
        "generated_at": pd.Timestamp.now(tz="Asia/Kolkata").isoformat(timespec="seconds"), "seed": C.SEED, "n_members": C.N_MEMBERS,
        "final_model": {"key": bt["final_key"], "name": bt["final_model"], "reason": bt["reason"]},
        "n_stations": len(sids), "n_stations_core": int(sum(bool(meta.loc[s, "in_core_grid"]) for s in sids)),
        "dwlr_months": [C.mi_to_str(int(m.mi.min())), C.mi_to_str(int(m.mi.max()))],
        "qc": {"valid": qc["valid"], "total": qc["total"], "pass_pct": qc["pass_pct"]},
        "interannual_sd_m": round(ia, 2), "monsoon_ratio_2026": rain["ratio"], "runtime_s": round(time.time() - T0, 1),
        "ml": {"params": params, "importance": importance, "features": ML.FEATURES},
        "sources": [
            {"name": "DWLR telemetry (CGWB), 6-hourly → monthly", "period": "2024–2025 (network from 2021)", "kind": "Observed", "file": "dwlr_monthly_region.csv"},
            {"name": "CGWB manual wells (quarterly)", "period": "2021–Aug 2023", "kind": "Observed", "file": "cgwb_manual_region_clean.csv", "note": "Context and cross-check only; not mixed into the model"},
            {"name": "IMD district rainfall", "period": "19 Aug–27 Nov 2026", "kind": "Observed", "file": "imd_rainfall_region_monthly_2026.csv"},
            {"name": "Groundwater Year Book (rainfall, depth to water)", "period": "2024–25", "kind": "Observed", "file": "yearbook_*.csv"},
            {"name": "Depth-to-water forecasts and ranges", "period": f"to {C.HORIZON_END.strftime('%b %Y')}", "kind": "Model estimate", "file": "stat_forecast.py / ml_forecast.py"},
            {"name": "Priority, confidence and value of information", "period": "as of run", "kind": "Model estimate", "file": "hex_build.py"},
            {"name": "Aquifer behaviour clusters", "period": "2024–2025", "kind": "Model estimate", "file": "clusters.py"},
            {"name": "Communities, borewells and tank sizes", "period": "", "kind": "Simulated", "file": "simulated.py"},
            {"name": "Tanker bookings by division", "period": "Jun–Nov 2026", "kind": "Simulated", "file": "simulated.py"},
            {"name": "Population by hex", "period": "", "kind": "Simulated", "file": "hex_build.py"},
        ],
        "limits": ["Manual wells end in Aug 2023; DWLR telemetry ends 31 Dec 2025, so 2026 is forecast, not measured.",
                   "IMD rainfall covers only 19 Aug–27 Nov 2026 (31 Oct missing); June–July 2026 are assumed to have behaved like Aug–Nov.",
                   "Manual and DWLR sites within 500 m differ by a median of 8.5 m, so the sources are not mixed.",
                   "No observed borewell failures exist, so failure probabilities are physics-based and not validated.",
                   "Some DWLR wells plateau (e.g. 58.7 m at Golconda) when the water falls below the sensor; those readings are a lower bound on depth.",
                   "Communities, borewells, tanker bookings and population are simulated."],
    }
    write("meta", meta_out)
    write("cells", cells)
    write("stations", st_out)
    write("clusters", {k: v for k, v in cl.items() if k != "labels"} | {"labels": cl["labels"]})
    write("rainfall", {**rain, "yearbook_2024_ratio": ratios[2024], "water_year_ratios": {str(k): v for k, v in ratios.items()},
                       "yearbook_dtw": yb.to_dict(orient="records")})
    write("coverage", cov.to_dict(orient="records"))
    write("crosscheck", {"pairs": cross.to_dict(orient="records"), "median_abs_diff_m": round(float(cross.difference_m.abs().median()), 2)})
    write("backtest", {**bt, "importance": importance})
    write("communities", out_coms)
    write("borewells", out_wells)
    write("divisions", divs)
    write("alerts", alerts)

    # Daily hex depth members per community, for the API's what-if (same inputs as here, so same answers)
    (C.ROOT / "pipeline" / "artifacts").mkdir(exist_ok=True)
    np.savez_compressed(C.ROOT / "pipeline" / "artifacts" / "community_members.npz", **members_out)

    # ---------- checks ----------
    problems = []
    for c in cells:
        if not (0 < c["dtw_p05"] <= c["dtw_p10"] <= c["dtw_p50"] <= c["dtw_p90"] <= c["dtw_p95"] < 120):
            problems.append(f"cell {c['h3']} percentiles out of order/range")
        if not (0 <= c["ci"] <= 1):
            problems.append(f"cell {c['h3']} ci out of range")
    for w in out_wells:
        for kk in ("p30", "p60", "p90", "p_premonsoon"):
            if not 0 <= w[kk] <= 1:
                problems.append(f"{w['community_id']}/{w['id']} {kk} not a probability")
        for kk in ("win_p10", "win_p50", "win_p90"):
            if w[kk] is not None and not 0 <= w[kk] <= H:
                problems.append(f"{w['community_id']}/{w['id']} {kk} outside horizon")
    for c in out_coms:
        f = c["fan"]["forecast"]
        if not all(a <= b <= cc <= dd_ <= e for a, b, cc, dd_, e in zip(f["p05"], f["p25"], f["p50"], f["p75"], f["p95"])):
            problems.append(f"{c['id']} fan percentiles out of order")
    log("CHECKS: " + ("all passed (dtw in (0,120) m, ordered percentiles, probabilities in [0,1], failure days within the horizon, no NaNs)" if not problems else f"{len(problems)} problems: {problems[:5]}"))

    write_results(meta_out, bt, importance, cl, cells, gm, [w for w in out_wells if w["community_id"] == gm["id"]], divs, proc, rain, qc)
    log(f"done: wrote {len(list(C.OUT_WEB.glob('*.json')))} JSON files to {C.OUT_WEB.relative_to(C.ROOT)} and {C.RESULTS_MD.relative_to(C.ROOT)}")
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(main())
