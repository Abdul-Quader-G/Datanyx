"""REAL VALIDATION: train on data up to Jun 2025, forecast Jul–Dec 2025, score against what the wells actually did."""
import numpy as np

from pipeline import config as C, ml_forecast as ML, stat_forecast as SF, stations


def _score(pairs, pred_key, lo_key=None, hi_key=None):
    err = np.array([p[pred_key] - p["actual"] for p in pairs])
    out = {"mae": float(np.mean(np.abs(err))), "rmse": float(np.sqrt(np.mean(err ** 2)))}
    if lo_key:
        inside = [p[lo_key] <= p["actual"] <= p[hi_key] for p in pairs]
        out["coverage90"] = float(np.mean(inside))
    else:
        out["coverage90"] = None
    return out


def run(m, meta, ratios, log=print):
    train_end, (t0, t1) = C.to_mi(C.BACKTEST_TRAIN_END), (C.to_mi(C.BACKTEST_TEST[0]), C.to_mi(C.BACKTEST_TEST[1]))
    fits, _ = stations.fit_all(m, until_mi=train_end)
    actual = m[(m.mi >= t0) & (m.mi <= t1)]
    fits = {s: f for s, f in fits.items() if s in set(actual.station_id)}
    log(f"[backtest] stations with >= {C.MIN_MONTHS} training months and Jul–Dec 2025 actuals: {len(fits)}")

    ia = stations.interannual_sd(m, train_end)
    log(f"[backtest] inter-annual sd from training data: {ia:.2f} m")
    stat = SF.run(fits, None, t1, ratios, seed=C.SEED + 10, ia_sd=ia)
    df = ML.training_table(fits, meta, ratios, until_mi=train_end)
    params, cv = ML.tune(df)
    models = ML.fit(df, params)
    ml = ML.recursive_forecast(models, fits, meta, ratios, {s: f["last_mi"] for s, f in fits.items()}, t1)

    pairs = []
    for sid, f in fits.items():
        hist = dict(zip(f["t_obs"].tolist(), f["y_obs"].tolist()))
        months, mem = stat[sid]
        _, ml_med, ml_w = ml[sid]
        ml_mem = ML.members_from(mem, ml_med, ml_w)
        bl_mem = ML.members_from(mem, (np.median(mem, axis=0) + ml_med) / 2, ml_w, widen=1.2)
        q = {k: np.percentile(v, [5, 50, 95], axis=0) for k, v in (("stat", mem), ("ml", ml_mem), ("blend", bl_mem))}
        for r in actual[actual.station_id == sid].itertuples():
            k = int(np.where(months == r.mi)[0][0])
            row = {"station_id": sid, "mi": int(r.mi), "actual": float(r.depth_bgl_m),
                   "persistence": f["last_obs"],
                   "seasonal_naive": hist.get(int(r.mi) - 12, f["last_obs"]),
                   "sn_fallback": (int(r.mi) - 12) not in hist}
            for key in ("stat", "ml", "blend"):
                row[f"{key}_p05"], row[f"{key}_p50"], row[f"{key}_p95"] = (float(x) for x in q[key][:, k])
            pairs.append(row)

    n_st = len({p["station_id"] for p in pairs})
    base = _score(pairs, "persistence")
    table = []
    for name, key, lo, hi in [
        ("Persistence (last reading)", "persistence", None, None),
        ("Seasonal naive (same month last year)", "seasonal_naive", None, None),
        ("Stochastic seasonal-trend ensemble", "stat_p50", "stat_p05", "stat_p95"),
        ("Gradient-boosted quantile regression", "ml_p50", "ml_p05", "ml_p95"),
        ("Blend (mean of ensemble + ML medians)", "blend_p50", "blend_p05", "blend_p95"),
    ]:
        s = _score(pairs, key, lo, hi)
        s["skill"] = 1 - s["mae"] / base["mae"]
        table.append({"model": name, "key": key.split("_p")[0] if "_p" in key else key, **{k: round(v, 3) if isinstance(v, float) else v for k, v in s.items()},
                      "n_stations": n_st, "n_points": len(pairs)})

    cands = [t for t in table if t["key"] in ("stat", "ml", "blend")]
    ok = [t for t in cands if t["coverage90"] is not None and 0.80 <= t["coverage90"] <= 0.95]
    if ok:
        final = min(ok, key=lambda t: t["mae"])
        reason = f"Lowest MAE ({final['mae']:.2f} m) among the models whose 90% interval covered 80–95% of actuals ({final['coverage90']:.0%})."
    else:
        final = min(cands, key=lambda t: abs(t["coverage90"] - 0.9))
        reason = f"No model's 90% interval covered 80–95% of actuals; chose the best-calibrated one ({final['coverage90']:.0%} coverage, MAE {final['mae']:.2f} m)."
    sn_fb = sum(p["sn_fallback"] for p in pairs)
    log(f"[backtest] {len(pairs)} points; final model: {final['model']} ({reason})")
    return {
        "train_end": C.BACKTEST_TRAIN_END, "test": list(C.BACKTEST_TEST), "table": table,
        "final_key": final["key"], "final_model": final["model"], "reason": reason,
        "ml_params": params, "ml_cv_mae": [round(x, 3) for x in cv],
        "seasonal_naive_fallbacks": int(sn_fb), "interannual_sd_m": round(ia, 2),
        "failure": {"metric": "Borewell failure (Brier / AUROC)", "value": "Not scored", "note": "No observed borewell failure records exist for these sites, so failure predictions cannot be validated yet."},
    }
