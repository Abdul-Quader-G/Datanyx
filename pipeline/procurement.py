"""Tanker procurement (newsvendor) for the Water Board. A Python port of app/web/src/lib/procurement.ts with the
same assumptions and method, so the API and the app's offline fallback agree.

Each division's daily bookings ~ Normal(P50, (P90 - P10) / 2.563). The cheapest constant fleet satisfies
P(demand <= fleet) on an average day = cu / (cu + co), cu = emergency - contract, co = contract. The accepted
shortage risk (P50/P75/P90) is a floor on that coverage. Costs = contract cost + expected emergency hire.
"""
import math

ASSUMPTIONS = {
    "tariffDomestic5kl": 500, "tariffCommercial5kl": 850, "tripsPerTankerPerDay": 6,
    "contractCostPerTrip": 400, "emergencyHireCostPerTrip": 1000, "backlogHoursPerUnfilledTrip": 24,
}
RISK_Q = {"P50": 0.5, "P75": 0.75, "P90": 0.9}


def _pdf(z):
    return math.exp(-0.5 * z * z) / math.sqrt(2 * math.pi)


def _cdf(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))


def _short(mu, sigma, c):
    z = (c - mu) / sigma
    return sigma * (_pdf(z) - z * (1 - _cdf(z)))


def _days(div, h):
    fc = div["forecast"]
    return [(fc[min(i, len(fc) - 1)]["p50"], max(1.0, (fc[min(i, len(fc) - 1)]["p90"] - fc[min(i, len(fc) - 1)]["p10"]) / 2.563)) for i in range(h)]


def _cover_at(ds, q):
    lo, hi = 0.0, max(mu + 6 * s for mu, s in ds)
    for _ in range(60):
        mid = (lo + hi) / 2
        cover = sum(_cdf((mid - mu) / s) for mu, s in ds) / len(ds)
        lo, hi = (mid, hi) if cover < q else (lo, mid)
    return (lo + hi) / 2


def _cost(ds, c, a):
    unmet = sum(_short(mu, s, c) for mu, s in ds)
    contract = c * a["contractCostPerTrip"] * len(ds)
    emergency = unmet * a["emergencyHireCostPerTrip"]
    return unmet, contract, emergency


def plan(divisions, horizon_days=30, risk="P50", assumptions=None):
    a = {**ASSUMPTIONS, **(assumptions or {})}
    trips = max(1, a["tripsPerTankerPerDay"])
    cu, co = a["emergencyHireCostPerTrip"] - a["contractCostPerTrip"], a["contractCostPerTrip"]
    cr = 0.0 if cu <= 0 else 1.0 if co <= 0 else cu / (cu + co)
    rows, total = [], {k: 0.0 for k in ("contractedTrips", "contractedTankers", "sweetSpotTrips", "currentTrips", "expectedUnmetTrips", "contractCost", "emergencyCost", "totalCost", "reactiveCost")}
    cache = []
    for d in divisions:
        ds = _days(d, horizon_days)
        sweet = 0.0 if cr <= 0 else _cover_at(ds, min(0.999, cr))
        floor = _cover_at(ds, RISK_Q[risk])
        tankers = math.ceil(max(sweet, floor) / trips)
        ct = tankers * trips
        unmet, cc, ec = _cost(ds, ct, a)
        ru, rc, re = _cost(ds, d["capacity"], a)
        fc = d["forecast"][:horizon_days]
        row = {"division": d["division"], "demand": {k: round(sum(f[k] for f in fc) / len(fc)) for k in ("p10", "p50", "p90")},
               "currentTrips": d["capacity"], "sweetSpotTrips": sweet, "contractedTrips": ct, "contractedTankers": tankers,
               "expectedUnmetTrips": unmet, "contractCost": cc, "emergencyCost": ec, "totalCost": cc + ec, "reactiveCost": rc + re}
        rows.append(row)
        cache.append((ds, ct))
        for k, v in (("contractedTrips", ct), ("contractedTankers", tankers), ("sweetSpotTrips", sweet), ("currentTrips", d["capacity"]),
                     ("expectedUnmetTrips", unmet), ("contractCost", cc), ("emergencyCost", ec), ("totalCost", cc + ec), ("reactiveCost", rc + re)):
            total[k] += v
    curve = []
    s = 0.7
    while s <= 1.5001:
        cc = ec = fleet = 0.0
        for ds, ct in cache:
            _, c1, e1 = _cost(ds, ct * s, a)
            cc += c1; ec += e1; fleet += ct * s
        curve.append({"tankers": fleet / trips, "contractCost": cc, "emergencyCost": ec, "total": cc + ec})
        s += 0.02
    sweet_pt = min(curve, key=lambda p: p["total"])
    total["sweetSpotTankers"] = total.pop("sweetSpotTrips") / trips
    total["currentTankers"] = total["currentTrips"] / trips
    return {"horizonDays": horizon_days, "risk": risk, "criticalRatio": cr, "divisions": rows, "total": total,
            "savingsVsReactive": total["reactiveCost"] - total["totalCost"], "costCurve": curve, "sweetSpot": sweet_pt, "assumptions": a}
