"""STATISTICAL MODEL: stochastic seasonal-trend ensemble (one set of N_MEMBERS paths per station).

depth(t) = mean + slope_member * (t - tc) + seasonal(t) + AR(1) noise
- seasonal(t) is the station's own 12-month profile. In the monsoon months (Jun–Dec) of a year with ratio r, the
  rise from the pre-monsoon (May) level is scaled by r. The recharge that did not happen, (1 - r) * (May - Dec),
  is carried into the following dry season (Jan–Jun), because there is no rain to make it up.
- r_member ~ N(r, 0.1) for measured years (2024 Yearbook, 2026 IMD) and N(1, 0.3) for years with no rainfall data,
  clipped to [0, 1.2].
- Each member also draws its own seasonal profile within the profile's standard error, and its own trend from
  the bootstrap samples.
- The noise starts from the residual at the last observation, so every path is anchored to the last real reading.
- An inter-annual offset (the spread of same-month year-on-year changes in the training data) ramps in over the
  first 6 months of lead, because wells never repeat last year exactly.
"""
import numpy as np

from pipeline import config as C
from pipeline.rainfall import ratio_for_month

PCTS = [5, 10, 25, 50, 75, 90, 95]
MAY, DEC = 4, 11


def seasonal_paths(prof: np.ndarray, months: np.ndarray, r_members: dict) -> np.ndarray:
    """[N, T] seasonal component for the forecast months, with monsoon scaling per member."""
    n = len(next(iter(r_members.values())))
    out = np.zeros((n, len(months)))
    s_pre = prof[MAY]
    for k, mi in enumerate(months):
        y, mo = mi // 12, mi % 12
        if mo >= 5:  # Jun–Dec: this year's monsoon
            r = r_members[y]
            out[:, k] = s_pre + r * (prof[mo] - s_pre)
        else:        # Jan–May: last year's monsoon deficit carries over
            r = r_members[y - 1]
            out[:, k] = prof[mo] + (1 - r) * (s_pre - prof[DEC])
    # June of the next year (2027): the rise has barely started; keep last year's deficit too
    return out


KNOWN_RATIO_YEARS = {2024, 2026}  # measured: Yearbook 2024, IMD 2026


def member_ratios(ratios: dict, years, rng: np.random.Generator, n: int):
    """Per-member monsoon ratio: ±0.1 for measured years, ±0.3 for years with no rainfall data (taken as normal)."""
    return {y: np.clip(rng.normal(ratios.get(y, 1.0), 0.1 if y in KNOWN_RATIO_YEARS else 0.3, n), 0.0, 1.2) for y in years}


def forecast_station(fit: dict, months: np.ndarray, ratios: dict, rng: np.random.Generator, n: int = C.N_MEMBERS, ia_sd: float = 0.0) -> np.ndarray:
    """[n, len(months)] depth paths starting after the station's last observation."""
    years = sorted({int(m // 12) for m in months} | {int(m // 12) - 1 for m in months})
    r_m = member_ratios(ratios, years, rng, n)
    # each member draws its own seasonal profile within the profile's uncertainty
    prof_m = fit["profile"][None, :] + rng.standard_normal((n, 12)) * fit["profile_se"][None, :]
    seas = np.stack([seasonal_paths(prof_m[j], months, {y: r_m[y][j:j + 1] for y in r_m})[0] for j in range(n)])
    slopes = rng.choice(fit["slope_samples"], size=n, replace=True)
    trend = fit["mean"] + slopes[:, None] * (months[None, :] - fit["tc"])
    rho, sig = fit["rho"], fit["sigma"]
    e = np.empty((n, len(months)))
    prev = np.full(n, fit["last_resid"])
    gap = months[0] - fit["last_mi"]
    for k in range(len(months)):
        steps = gap if k == 0 else 1
        for _ in range(int(steps)):
            prev = rho * prev + sig * np.sqrt(1 - rho ** 2) * rng.standard_normal(n)
        e[:, k] = prev
    # Inter-annual offset: wells do not repeat last year exactly. Ramps in over the first 6 months of lead.
    lead = months - fit["last_mi"]
    ia = ia_sd * rng.standard_normal(n)[:, None] * np.sqrt(np.minimum(lead, 6) / 6)[None, :]
    return np.clip(trend + seas + e + ia, 0.1, 120.0)  # 0.1 m floor: water at the surface


def percentiles(members: np.ndarray) -> dict:
    q = np.percentile(members, PCTS, axis=0)
    return {f"p{p:02d}": q[i] for i, p in enumerate(PCTS)}


def run(fits: dict, start_after: int | None, end_mi: int, ratios: dict, seed: int = C.SEED, ia_sd: float = 0.0):
    """Members for every station from (its last month + 1) or from start_after+1 to end_mi. Returns {sid: (months, members)}."""
    rng = np.random.default_rng(seed + 1)
    out = {}
    for sid, f in fits.items():
        first = (start_after if start_after is not None else f["last_mi"]) + 1
        months = np.arange(first, end_mi + 1)
        out[sid] = (months, forecast_station(f, months, ratios, rng, ia_sd=ia_sd))
    return out


__all__ = ["run", "percentiles", "PCTS", "ratio_for_month"]
