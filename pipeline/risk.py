"""MODEL on SIMULATED assets: borewell failure, days of water and what-if actions.

- A borewell fails on the first day its pumping water level reaches the pump: hex depth + drawdown >= intake - 1 m.
  Drawdown = the well's own drawdown (scaled down by any demand cut) + interference from wells pumping at the same
  time (35% of each neighbour's drawdown). Staggering pump hours removes the interference.
- Days of water: a daily tank balance per ensemble member: municipal supply (on supply days, 85% reliable)
  + yield of the wells still running - demand (±6%). Days until the tank is empty -> p10 / p50 / p90.
- What-if: the same members with the action applied, so every gain is a paired difference (no luck of the draw).
"""
import numpy as np
import pandas as pd

from pipeline import config as C

INTERFERENCE = 0.35
RELIABILITY = 0.85
TANKER_KL = 20.0          # 2 x 10 kL per booking
TANKER_EVERY = 3          # days between deliveries once booked
TANKER_LEAD = 3           # days until the first delivery
COST_PER_FLAT_FULL_CUT = 5833.0  # ₹ per flat per 100% demand cut (₹1.4 lakh for 20% across 120 flats)
PIT_COST = 30000.0
TANKER_COST = 2400.0
PIT_ROOF_M2 = 270.0
RUNOFF = 0.8
CUTS = [round(0.05 * i, 2) for i in range(9)]  # 0 .. 0.40


def horizon_days():
    return int((C.HORIZON_END - C.AS_OF).days)


def cutoff_day():
    return int((C.PREMONSOON_CUTOFF - C.AS_OF).days)


def effective_drawdown(wells, stagger: bool, cut: float):
    s0 = np.array([w["s0"] for w in wells]) * (1 - cut)
    if stagger or len(wells) == 1:
        return s0
    total = s0.sum()
    return s0 + INTERFERENCE * (total - s0)


def failure_days(depth_daily: np.ndarray, wells, stagger=False, cut=0.0) -> np.ndarray:
    """[n_wells, N] first day (0-based, from AS_OF) each well fails; np.inf if not within the horizon."""
    s_eff = effective_drawdown(wells, stagger, cut)
    out = np.full((len(wells), depth_daily.shape[0]), np.inf)
    for i, w in enumerate(wells):
        hit = depth_daily + s_eff[i] >= w["intake_m"] - 1.0      # [N, D]
        any_ = hit.any(axis=1)
        out[i, any_] = hit[any_].argmax(axis=1)
    return out


def well_summary(fd: np.ndarray, H: int, cut_day: int):
    """Probabilities and windows for one well from its member failure days."""
    fin = np.where(np.isfinite(fd), fd, H + 1)
    pct = lambda p: (None if np.percentile(fin, p) > H else int(round(np.percentile(fin, p))))  # noqa: E731
    p_pre = float(np.mean(fd <= cut_day))
    p_now = float(np.mean(fd <= 0))
    status = "Dry" if p_now > 0.5 else "At risk" if p_pre >= 0.5 else "Running"
    return {
        "p30": round(float(np.mean(fd <= 30)), 2), "p60": round(float(np.mean(fd <= 60)), 2), "p90": round(float(np.mean(fd <= 90)), 2),
        "p_premonsoon": round(p_pre, 2),
        "win_p10": pct(10), "win_p25": pct(25), "win_p50": pct(50), "win_p75": pct(75), "win_p90": pct(90),
        "model_status": status,
    }


def tank_balance(com: dict, fd: np.ndarray, rng: np.random.Generator, cut=0.0, tanker=False, days=60):
    """[N, days+1] storage (kL) per member; fd = [n_wells, N] failure days."""
    n = fd.shape[1]
    demand = com["residents"] * com["lpcd"] / 1000 * (1 - cut) * rng.normal(1, 0.06, n)
    every = 7 / com["supply_days_per_week"]
    supply_days = {int(round(k * every)) for k in range(int(days / every) + 2)}
    delivered = rng.random((n, days)) < RELIABILITY
    yields = np.array([w["yield_kl_day"] for w in com["borewells"]])[:, None] * rng.normal(1, 0.08, (len(com["borewells"]), n))
    s = np.zeros((n, days + 1))
    s[:, 0] = com["storage_kl"]
    for d in range(days):
        sup = com["supply_kl_per_day_delivered"] * (delivered[:, d] if d in supply_days else 0)
        yl = (yields * (fd > d)).sum(axis=0)
        tk = TANKER_KL if (tanker and d >= TANKER_LEAD and (d - TANKER_LEAD) % TANKER_EVERY == 0) else 0.0
        s[:, d + 1] = np.clip(s[:, d] + sup + yl + tk - demand, 0, com["capacity_kl"])
    return s, demand


def days_to_empty(s: np.ndarray):
    """First day storage hits 0 (fractional, linear within the day); inf if never within the window."""
    out = np.full(s.shape[0], np.inf)
    for j in range(s.shape[0]):
        z = np.where(s[j] <= 0)[0]
        if len(z):
            d = z[0]
            prev = s[j, d - 1] if d > 0 else 0
            drop = prev - s[j, d] + 1e-9
            out[j] = d - 1 + prev / drop if d > 0 else 0
    return out


def resilience(com: dict, depth_daily: np.ndarray, seed: int, cut=0.0, tanker=False, stagger=False):
    rng = np.random.default_rng(seed)
    fd = failure_days(depth_daily, com["borewells"], stagger, cut)
    s, demand = tank_balance(com, fd, rng, cut, tanker)
    dte = days_to_empty(s)
    fin = np.where(np.isfinite(dte), dte, s.shape[1])
    supply_avg = com["supply_kl_per_day_delivered"] * com["supply_days_per_week"] / 7 * RELIABILITY
    running = np.median(np.where(np.isfinite(fd), fd, 1e9), axis=1) > 0
    yield_now = sum(w["yield_kl_day"] for w, ok in zip(com["borewells"], running) if ok)
    # unserved over 14 days: demand not met once the tank is empty
    empty14 = np.clip(14 - np.minimum(fin, 14), 0, 14)
    unmet14 = float(np.mean(empty14 * (demand - supply_avg - yield_now).clip(min=0)))
    series = np.percentile(s[:, :15], [10, 50, 90], axis=0)
    return {
        "dwc_days": {"p10": round(float(np.percentile(fin, 10)), 1), "p50": round(float(np.percentile(fin, 50)), 1), "p90": round(float(np.percentile(fin, 90)), 1)},
        "p_empty": {"d7": round(float(np.mean(dte <= 7)), 2), "d14": round(float(np.mean(dte <= 14)), 2), "d30": round(float(np.mean(dte <= 30)), 2)},
        "unserved_kl_14d": round(unmet14, 1),
        "net_draw": round(float(np.mean(demand) - supply_avg - yield_now), 1),
        "series": {"p10": [round(float(x), 1) for x in series[0]], "p50": [round(float(x), 1) for x in series[1]], "p90": [round(float(x), 1) for x in series[2]]},
        "fail_days": fd,
    }


def first_failing(fd: np.ndarray) -> int:
    fin = np.where(np.isfinite(fd), fd, 1e9)
    return int(np.argmin(np.median(fin, axis=1)))


def whatif(com: dict, depth_daily: np.ndarray, seed: int, stagger=False, cut=0.0, pits=0, tanker=False, base=None):
    """Paired what-if for one community. Days gained = later failure of the first-failing borewell."""
    H, cut_day = horizon_days(), cutoff_day()
    base = base or resilience(com, depth_daily, seed)
    act = resilience(com, depth_daily, seed, cut=cut, tanker=tanker, stagger=stagger)
    k = first_failing(base["fail_days"])
    f0 = np.minimum(base["fail_days"][k], H)
    f1 = np.minimum(act["fail_days"][k], H)
    gain = f1 - f0
    fd1 = act["fail_days"][k]
    roof_rain_m = com.get("normal_monsoon_m", 0.6)
    return {
        "days_p10": int(round(np.percentile(gain, 10))), "days_p50": int(round(np.percentile(gain, 50))), "days_p90": int(round(np.percentile(gain, 90))),
        "bw2_win_p50": int(round(np.percentile(np.where(np.isfinite(fd1), fd1, H), 50))),
        "bw2_premonsoon": round(float(np.mean(fd1 <= cut_day)), 2),
        "dwc_p50": act["dwc_days"]["p50"], "net_draw": act["net_draw"],
        "cost_inr": int(round(cut * com["flats"] * COST_PER_FLAT_FULL_CUT + pits * PIT_COST + (TANKER_COST if tanker else 0))),
        "recharge_kl_next_monsoon": int(round(pits * PIT_ROOF_M2 * roof_rain_m * RUNOFF)),
        "p_gain_14": round(float(np.mean(gain >= 14)), 2),
        "series": act["series"],
        "first_failing_well": com["borewells"][k]["name"],
    }


def whatif_grid(com: dict, depth_daily: np.ndarray, seed: int):
    """Every combination the UI can ask for (pits only change cost and next-monsoon recharge)."""
    base = resilience(com, depth_daily, seed)
    grid = {}
    for stagger in (False, True):
        for cut in CUTS:
            for tanker in (False, True):
                r = whatif(com, depth_daily, seed, stagger, cut, 0, tanker, base)
                grid[f"{int(stagger)}|{cut:.2f}|{int(tanker)}"] = {k: v for k, v in r.items() if k not in ("cost_inr", "recharge_kl_next_monsoon", "first_failing_well")}
    return grid


def order_by(dwc_p10: float) -> str:
    d = max(0, int(np.floor(dwc_p10)) - 2)
    return (C.AS_OF + pd.Timedelta(days=d)).strftime("%Y-%m-%d")
