"""Real DWLR telemetry: load, select and describe each station (mean, seasonal profile, trend, noise)."""
import numpy as np
import pandas as pd

from pipeline import config as C


def load_levels():
    """Monthly DWLR medians + station metadata, restricted to stations with >= MIN_MONTHS valid months."""
    m = pd.read_csv(C.DATA / "dwlr_monthly_region.csv")
    st = pd.read_csv(C.DATA / "stations_region.csv")
    m["mi"] = C.to_mi(m["month"]).values
    m["mo"] = m["mi"] % 12  # 0 = Jan
    counts = m.groupby("station_id").size()
    keep = counts[counts >= C.MIN_MONTHS].index
    meta = st.set_index("station_id")
    m = m[m.station_id.isin(keep)].sort_values(["station_id", "mi"]).reset_index(drop=True)
    return m, meta, counts


def regional_profile(m: pd.DataFrame) -> np.ndarray:
    """Median anomaly (depth minus the station's own mean) per calendar month, across stations."""
    a = m.depth_bgl_m - m.groupby("station_id").depth_bgl_m.transform("mean")
    prof = a.groupby(m.mo).median().reindex(range(12)).interpolate().bfill().ffill().values
    return prof - prof.mean()


def theil_sen(t: np.ndarray, y: np.ndarray) -> float:
    """Median of all pairwise slopes (robust to outliers)."""
    i, j = np.triu_indices(len(t), 1)
    dt = t[j] - t[i]
    ok = dt != 0
    if not ok.any():
        return 0.0
    return float(np.median((y[j] - y[i])[ok] / dt[ok]))


def fit_station(t: np.ndarray, y: np.ndarray, regional: np.ndarray, rng: np.random.Generator, n_boot: int):
    """Mean, 12-month seasonal profile, Theil–Sen slope (+ bootstrap samples), residual sigma and AR(1) rho."""
    mo = (t % 12).astype(int)
    tc = float(t.mean())
    prof = regional.copy()
    slope = 0.0
    for _ in range(2):
        slope = theil_sen(t, y - prof[mo])
        detr = y - slope * (t - tc)
        mean = float(detr.mean())
        own = pd.Series(detr - mean).groupby(mo).mean()
        prof = regional.copy()
        prof[own.index.values] = own.values
        prof = prof - prof.mean()
    slope = float(np.clip(slope, -C.SLOPE_CLIP, C.SLOPE_CLIP))
    detr = y - slope * (t - tc)
    mean = float((detr - prof[mo]).mean())
    resid = y - (mean + slope * (t - tc) + prof[mo])
    sigma = float(max(0.2, np.std(resid, ddof=1)))
    # AR(1) on residuals of consecutive months
    consec = np.diff(t) == 1
    if consec.sum() >= 4:
        a, b = resid[:-1][consec], resid[1:][consec]
        rho = float(np.corrcoef(a, b)[0, 1]) if a.std() > 0 and b.std() > 0 else 0.5
    else:
        rho = 0.5
    rho = float(np.clip(np.nan_to_num(rho, nan=0.5), 0.0, 0.9))
    # Bootstrap the trend: resample months with replacement
    yd = y - prof[mo]
    idx = rng.integers(0, len(t), size=(n_boot, len(t)))
    boots = np.array([theil_sen(t[k], yd[k]) for k in idx])
    boots = np.clip(boots, -C.SLOPE_CLIP, C.SLOPE_CLIP)
    # Uncertainty of each month's profile value: standard error of that month's mean, or 1 m where the month had
    # no own data and was filled from the regional profile.
    n_mo = pd.Series(mo).value_counts().reindex(range(12)).fillna(0).values
    prof_se = np.where(n_mo > 0, sigma / np.sqrt(np.maximum(n_mo, 1)), 1.0)
    return {
        "mean": mean, "tc": tc, "profile": prof, "profile_se": prof_se, "slope": slope, "slope_samples": boots,
        "sigma": sigma, "rho": rho, "last_mi": int(t[-1]), "last_obs": float(y[-1]), "last_resid": float(resid[-1]),
        "first_mi": int(t[0]), "n": int(len(t)),
        "amplitude": float(prof.max() - prof.min()),
    }


def fit_all(m: pd.DataFrame, until_mi: int | None = None, seed: int = C.SEED):
    """Fit every station on data up to `until_mi` (inclusive). Stations with too few months are dropped."""
    rng = np.random.default_rng(seed)
    d = m if until_mi is None else m[m.mi <= until_mi]
    cnt = d.groupby("station_id").size()
    d = d[d.station_id.isin(cnt[cnt >= C.MIN_MONTHS].index)]
    regional = regional_profile(d)
    fits = {}
    for sid, g in d.groupby("station_id"):
        fits[sid] = fit_station(g.mi.values.astype(float), g.depth_bgl_m.values.astype(float), regional, rng, C.N_MEMBERS)
        fits[sid]["t_obs"] = g.mi.values.astype(int)
        fits[sid]["y_obs"] = g.depth_bgl_m.values.astype(float)
    return fits, regional


def interannual_sd(m: pd.DataFrame, until_mi: int | None = None) -> float:
    """How differently a well behaves from one year to the next: the 5–95% range of same-calendar-month changes
    (this year minus last year) across stations, expressed as a standard deviation. Heavy-tailed, so the
    percentile range is used rather than the raw SD."""
    d = m if until_mi is None else m[m.mi <= until_mi]
    piv = d.pivot_table(index="station_id", columns="mi", values="depth_bgl_m")
    diffs = []
    for c in piv.columns:
        if c - 12 in piv.columns:
            diffs.extend((piv[c] - piv[c - 12]).dropna().tolist())
    if len(diffs) < 30:
        return 2.0
    lo, hi = np.percentile(diffs, [5, 95])
    return float((hi - lo) / (2 * 1.645))
