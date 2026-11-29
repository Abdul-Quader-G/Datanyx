"""SIMULATED assets (clearly labelled as such in the app): communities, borewells and tanker bookings.
They sit on the REAL hex forecast, so their risk follows the real water table."""
import h3
import numpy as np
import pandas as pd

from pipeline import config as C
from pipeline.hexes import DIVISIONS, LOCALITIES

LOC = {name: (lat, lon) for name, lat, lon in LOCALITIES}
COMMUNITIES = [  # (id, name, locality)
    ("GM-014", "Green Meadows", "Kondapur"), ("GB-021", "Gachibowli Heights", "Gachibowli"), ("MD-008", "Madhapur Residency", "Madhapur"),
    ("MK-033", "Manikonda Gardens", "Manikonda"), ("KK-017", "Kukatpally Enclave", "Kukatpally"), ("MY-026", "Miyapur Greens", "Miyapur"),
    ("LB-011", "LB Nagar Towers", "LB Nagar"), ("UP-019", "Uppal Meadows", "Uppal"), ("SN-005", "Saroornagar Lakeview", "Saroornagar"),
    ("BH-002", "Banjara Hills Court", "Banjara Hills"),
]
# Green Meadows is the worked example: fixed values (inside the same ranges as everyone else) so it is reproducible.
GREEN_MEADOWS = {
    "residents": 420, "flats": 120, "sump_kl": 150, "overhead_kl": 30, "storage_kl": 90, "supply_days_per_week": 2, "supply_kl_per_day_delivered": 40,
    "pump_hours": 3.85,
    "borewells": [  # name, intake offset below today's water table (m), own drawdown s0 (m), yield (lpm), age, extra depth, intake estimated
        ("BW1", "Borewell 1", 24.5, 3.9, 44, 3, 28, True),
        ("BW2", "Borewell 2", 12.0, 4.5, 38, 14, 12, False),
        ("BW3", "Borewell 3", 18.0, 5.8, 52, 6, 25, False),
    ],
}
BASE_BOOKINGS = {  # relative division size (share of the city's tanker bookings before the depth effect)
    "Serilingampally": 1650, "Gachibowli–Madhapur": 1500, "Kukatpally": 1250, "Jubilee Hills": 1050, "Banjara Hills": 210,
    "Secunderabad": 190, "Uppal": 170, "LB Nagar": 160, "Charminar": 120, "Mehdipatnam": 200,
}
CITY_TOTAL_OCT_NOV = 6500  # bookings a day, inside the reported 5,000–8,000 (HMWSSB, Oct–Nov 2026)


def normal_monsoon_m():
    y = pd.read_csv(C.DATA / "yearbook_rainfall_2024_monthly_region.csv")
    y = y[(y.district == "Hyderabad") & y.period.str[5:7].isin(["06", "07", "08", "09"])]
    return round(float(y.normal_mm.sum()) / 1000, 3)


def communities(dtw_now: dict, seed=C.SEED):
    """dtw_now: hex -> today's median depth. Returns community dicts with their borewells."""
    rng = np.random.default_rng(seed + 3)
    rain_m = normal_monsoon_m()
    out = []
    for cid, name, loc in COMMUNITIES:
        lat, lon = LOC[loc]
        hx = h3.latlng_to_cell(lat, lon, C.H3_RES)
        d0 = dtw_now[hx]
        if cid == "GM-014":
            g = GREEN_MEADOWS
            residents, flats, cap = g["residents"], g["flats"], g["sump_kl"] + g["overhead_kl"]
            storage, dpw, sup = g["storage_kl"], g["supply_days_per_week"], g["supply_kl_per_day_delivered"]
            hours = g["pump_hours"]
            wells = [{"id": i, "name": n, "intake_m": round(d0 + off, 1), "s0": s0, "yield_lpm": y, "age_years": a,
                      "total_depth_m": round(d0 + off + extra, 0), "intake_estimated": est} for i, n, off, s0, y, a, extra, est in g["borewells"]]
            sump, overhead = g["sump_kl"], g["overhead_kl"]
        else:
            residents = int(rng.integers(200, 1501))
            flats = max(20, int(round(residents / 3.5)))
            demand = residents * 0.135
            cap = round(demand * rng.uniform(2.5, 3.5))
            sump, overhead = round(cap * 0.83), cap - round(cap * 0.83)
            storage = round(cap * rng.uniform(0.35, 0.65))
            dpw = int(rng.choice([2, 3, 4]))
            sup = round(demand * 7 / dpw * rng.uniform(0.25, 0.45), 1)
            hours = round(rng.uniform(3, 5), 2)
            n = int(rng.integers(2, 5))
            wells = []
            for k in range(n):
                off = rng.uniform(4, 25)
                wells.append({"id": f"BW{k + 1}", "name": f"Borewell {k + 1}", "intake_m": round(d0 + off, 1), "s0": round(rng.uniform(3, 10), 1),
                              "yield_lpm": int(rng.integers(25, 61)), "age_years": int(rng.integers(2, 21)),
                              "total_depth_m": round(d0 + off + rng.uniform(8, 30), 0), "intake_estimated": bool(rng.random() < 0.3)})
        for w in wells:
            w["yield_kl_day"] = round(w["yield_lpm"] * 60 * hours / 1000, 1)
        out.append({
            "id": cid, "name": name, "locality": loc, "lat": lat, "lng": lon, "hex": hx, "residents": residents, "flats": flats, "lpcd": 135,
            "sump_kl": sump, "overhead_kl": overhead, "capacity_kl": cap, "storage_kl": storage,
            "supply_days_per_week": dpw, "supply_kl_per_day_delivered": sup, "pump_hours": hours,
            "municipal": f"{dpw} days a week, about {round(sup)} kL per supply day",
            "normal_monsoon_m": rain_m, "borewells": wells, "hero": cid == "GM-014",
        })
    return out


def divisions(cells: list, hex_monthly_mean: dict, seed=C.SEED, division_depth: dict | None = None):
    """Daily tanker bookings Jun–Nov 2026 per division, a 30-day forecast, capacity and gap (all SIMULATED).
    hex_monthly_mean: month index -> mean hex median depth across the city (drives the trend)."""
    rng = np.random.default_rng(seed + 5)
    deep = {d[0]: [] for d in DIVISIONS}
    for c in cells:
        deep[c["division"]].append(c["dtw_p50"] > 15)
    frac = {k: (np.mean(v) if v else 0.0) for k, v in deep.items()}
    weight = {k: BASE_BOOKINGS[k] * (1 + 1.5 * frac[k]) for k in BASE_BOOKINGS}
    tot_w = sum(weight.values())
    hist_days = pd.date_range("2026-06-01", C.AS_OF - pd.Timedelta(days=1), freq="D")
    fc_days = pd.date_range(C.AS_OF, periods=30, freq="D")

    def depth_at(d, name=None):
        series = (division_depth or {}).get(name) or hex_monthly_mean
        mi = d.year * 12 + d.month - 1 + (d.day - 15) / 30.44
        ks = sorted(series)
        return float(np.interp(mi, ks, [series[k] for k in ks]))
    ELASTICITY = 2.0  # % change in bookings per % change in the division's median depth (assumption)
    weekday = lambda d: 0.88 if d.dayofweek == 6 else 0.95 if d.dayofweek == 5 else 1.02  # noqa: E731
    out = []
    for name, lat, lon, west in DIVISIONS:
        share = weight[name] / tot_w
        ref = np.mean([depth_at(d, name) for d in hist_days if d.month in (10, 11)])
        hist = []
        for d in hist_days:
            level = CITY_TOTAL_OCT_NOV * share * (depth_at(d, name) / ref) ** ELASTICITY
            hist.append({"date": d.strftime("%Y-%m-%d"), "bookings": int(round(level * weekday(d) * (1 + 0.05 * rng.standard_normal())))})
        last = np.array([h["bookings"] for h in hist[-56:]])
        cap = int(round(np.sort(last)[int(len(last) * 0.9)] * (1.0 if west else 1.18)))
        recent = np.mean([h["bookings"] for h in hist[-28:]])
        fc = []
        for i, d in enumerate(fc_days):
            p50 = recent * (depth_at(d, name) / depth_at(hist_days[-14], name)) ** ELASTICITY * weekday(d) / 0.995
            w = 0.06 + 0.012 * np.sqrt(i + 1) * 3
            fc.append({"date": d.strftime("%Y-%m-%d"), "p10": int(round(p50 * (1 - w))), "p50": int(round(p50)), "p90": int(round(p50 * (1 + w)))})
        gap = sum(f["p50"] - cap for f in fc[:3])
        p_gap = min(0.9, 0.55 + gap / (cap * 3)) if gap > 0 else max(0.05, 0.3 + gap / (cap * 2))
        # robust anomaly: last 5 days vs the 28 days before them
        prior = np.array([h["bookings"] for h in hist[-33:-5]])
        med, mad = np.median(prior), np.median(np.abs(prior - np.median(prior))) * 1.4826 + 1e-9
        z = [(h["bookings"] - med) / mad for h in hist[-5:]]
        out.append({
            "division": name, "share_west": west, "capacity": cap, "history": hist, "forecast": fc,
            "anomaly": bool(sum(abs(x) > 2 for x in z) >= 3), "gap_72h": int(round(gap)), "p_gap": round(float(p_gap), 2),
            "price_band": {"kl5": [500, 850], "kl10": [1000, 1600]} if west else {"kl5": [500, 700], "kl10": [1000, 1300]},
            "deep_hex_share": round(float(frac[name]), 2),
        })
    return out
