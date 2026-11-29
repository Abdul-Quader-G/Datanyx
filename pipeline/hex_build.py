"""Builds the hex layer (the frontend's Cell type) from station ensemble members."""
import h3
import numpy as np

from pipeline import config as C
from pipeline.hexes import DIVISIONS, KONDAPUR, LOCALITIES, core_cells, haversine_km, idw_weights, nearest_name


def _pct_rank(x):
    order = np.argsort(np.argsort(x))
    return order / max(1, len(x) - 1)


def interp_months(members: np.ndarray, months: np.ndarray, when) -> np.ndarray:
    """Value at a date, linear between mid-month values (monthly values are treated as the 15th)."""
    import pandas as pd
    t = pd.Timestamp(when)
    pos = (t.year * 12 + t.month - 1) + (t.day - 15) / 30.44
    k = np.searchsorted(months, pos) - 1
    k = int(np.clip(k, 0, len(months) - 2))
    f = float(np.clip(pos - months[k], 0, 1))
    return members[..., k] * (1 - f) + members[..., k + 1] * f


def daily(members: np.ndarray, months: np.ndarray, start, end) -> tuple[np.ndarray, list]:
    """[..., D] daily values from start to end (inclusive), linear between mid-month values."""
    import pandas as pd
    days = pd.date_range(start, end, freq="D")
    pos = np.array([(d.year * 12 + d.month - 1) + (d.day - 15) / 30.44 for d in days])
    k = np.clip(np.searchsorted(months, pos) - 1, 0, len(months) - 2)
    f = np.clip(pos - months[k], 0, 1)
    out = members[..., k] * (1 - f) + members[..., k + 1] * f
    return out, [d.strftime("%Y-%m-%d") for d in days]


def build(station_ids, st_lat, st_lon, M: np.ndarray, months: np.ndarray, year_ago: np.ndarray, seed=C.SEED):
    """M: [S, N, T] station members on `months`. Returns (cells list, hex members [H, N, T], helpers)."""
    rng = np.random.default_rng(seed + 7)
    ids, centres = core_cells()
    W, dmin, used = idw_weights(centres, st_lat, st_lon)
    HM = np.einsum("hs,snt->hnt", W, M, optimize=True)            # hex members
    now = interp_months(HM, months, C.AS_OF)                         # [H, N]
    apr = interp_months(HM, months, "2027-04-15")
    months_to_apr = (C.to_mi("2027-04") - C.AS_OF_MI) + (15 - C.AS_OF.day) / 30.44
    decline = (apr - now) / months_to_apr                            # m/month, positive = falling water table
    peak_k = [i for i, mi in enumerate(months) if C.to_mi("2026-12") <= mi <= C.to_mi("2027-06")]
    peak = HM[:, :, peak_k].max(axis=2)                              # pre-monsoon peak depth per member
    rise2 = (apr - now) >= 2.0                                       # deepens by >= 2 m by April
    q = lambda a, p: np.percentile(a, p, axis=1)                     # noqa: E731
    p05, p10, p50, p90, p95 = (q(now, p) for p in (5, 10, 50, 90, 95))
    st_now = interp_months(M, months, C.AS_OF).mean(axis=1)          # station medians-ish (mean of members)
    nb_std = np.array([np.std(st_now[u]) if len(u) > 1 else 0.0 for u in used])
    ci_raw = np.exp(-dmin / C.CI_DIST_KM) / (1 + nb_std / C.CI_STD_M)
    ci = ci_raw / ci_raw.max()
    band = np.where(ci >= 0.6, "High", np.where(ci >= 0.35, "Medium", "Low"))

    # Population: SIMULATED density prior (seeded), denser towards the old city and the IT corridor
    cc = haversine_km(centres[:, 0], centres[:, 1], 17.40, 78.47)
    it = haversine_km(centres[:, 0], centres[:, 1], 17.445, 78.375)
    pop = np.clip(np.round(9000 + 16000 * np.exp(-cc / 6) + 9000 * np.exp(-it / 3) + rng.normal(0, 3500, len(ids))), 1500, 38000).astype(int)

    # PRI components (0..1). H, U from the forecast; E from population; V and A partly simulated priors.
    dec50 = np.median(decline, axis=1)
    H = 0.5 * _pct_rank(np.median(peak, axis=1)) + 0.5 * _pct_rank(dec50)
    E = _pct_rank(pop)                                               # exposure: people (simulated), as a city rank
    U = rise2.mean(axis=1)
    V = np.clip(0.15 + 0.5 * (pop / 38000) + rng.normal(0, 0.12, len(ids)), 0, 1)      # simulated coping-deficit prior
    A = np.clip(0.7 * np.clip(1 - p50 / 40, 0.05, 1) + 0.3 * rng.random(len(ids)), 0, 1)  # recharge works best where the water is shallower
    score = 0.35 * H + 0.25 * E + 0.15 * U + 0.15 * V + 0.1 * A
    pri = np.round(score * 100).astype(int)
    order = np.argsort(-score)
    rank = np.empty(len(ids), int); rank[order] = np.arange(1, len(ids) + 1)
    # rank ranges: perturb the score by its uncertainty (wider where confidence is low) and re-rank
    draws = score[None, :] + rng.normal(0, 1, (200, len(ids))) * (0.015 + 0.05 * (1 - ci))[None, :]
    ranks = np.argsort(np.argsort(-draws, axis=1), axis=1) + 1
    r10, r90 = np.percentile(ranks, 10, axis=0).astype(int), np.percentile(ranks, 90, axis=0).astype(int)

    gm_hex = h3.latlng_to_cell(KONDAPUR[0], KONDAPUR[1], C.H3_RES)
    pilot = set(h3.grid_disk(gm_hex, 4))
    year_ago_hex = W @ year_ago
    cells = []
    for i, c in enumerate(ids):
        lat, lng = float(centres[i, 0]), float(centres[i, 1])
        cells.append({
            "h3": c, "locality": nearest_name(lat, lng, LOCALITIES)[0], "division": nearest_name(lat, lng, DIVISIONS)[0],
            "lat": round(lat, 5), "lng": round(lng, 5), "pilot": c in pilot, "pop": int(pop[i]),
            "dtw_p50": round(float(p50[i]), 1), "dtw_p05": round(float(p05[i]), 1), "dtw_p10": round(float(p10[i]), 1),
            "dtw_p90": round(float(p90[i]), 1), "dtw_p95": round(float(p95[i]), 1),
            "decline_p50": round(float(dec50[i]), 2), "decline_p10": round(float(np.percentile(decline[i], 10)), 2),
            "decline_p90": round(float(np.percentile(decline[i], 90)), 2),
            "annual_change": round(float(p50[i] - year_ago_hex[i]), 1),
            "ci": round(float(ci[i]), 2), "ci_band": str(band[i]), "pri": int(pri[i]),
            "rank_p10": int(min(r10[i], rank[i])), "rank_p50": int(rank[i]), "rank_p90": int(max(r90[i], rank[i])),
            "voi": int(round(pri[i] * (1 - ci[i]))),
            "components": {"H": round(float(H[i]), 2), "E": round(float(E[i]), 2), "U": round(float(U[i]), 2), "V": round(float(V[i]), 2), "A": round(float(A[i]), 2)},
            "nearest_obs_km": round(float(dmin[i]), 1),
        })
    index = {c: i for i, c in enumerate(ids)}
    return cells, HM, {"index": index, "gm_hex": gm_hex, "W": W, "used": used, "dmin": dmin}
