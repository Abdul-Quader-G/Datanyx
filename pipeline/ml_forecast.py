"""ML MODEL: gradient-boosted quantile regression, pooled across stations.

One training table: a row per station-month. Features: depth 1/2/3/12 months earlier, month (sin/cos), the station's
mean and slope, lat/lon, months since its first reading, the monsoon ratio of the water year, and (added) the
station's own seasonal step into the target month (its profile's change from last month). Three
HistGradientBoostingRegressor(loss='quantile') models predict the 10th/50th/90th percentile of next month's depth
(internally the change from this month, which is added back). Forecasts run recursively one month at a time.
The full percentiles combine the ML interval with the shape and spread of the statistical ensemble.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.inspection import permutation_importance
from sklearn.model_selection import GroupKFold

from pipeline import config as C
from pipeline.rainfall import ratio_for_month

FEATURES = ["lag1", "lag2", "lag3", "lag12", "month_sin", "month_cos", "station_mean", "station_slope", "lat", "lon", "months_since_first", "monsoon_ratio", "seasonal_step"]
QUANTILES = (0.1, 0.5, 0.9)
GRID = [
    {"learning_rate": 0.05, "max_iter": 200, "max_leaf_nodes": 15, "min_samples_leaf": 20},
    {"learning_rate": 0.08, "max_iter": 150, "max_leaf_nodes": 31, "min_samples_leaf": 10},
    {"learning_rate": 0.04, "max_iter": 300, "max_depth": 3, "min_samples_leaf": 15},
]


def _features(sid, target_mi, hist: dict, fit: dict, meta, ratios):
    g = lambda k: hist.get(target_mi - k, np.nan)  # noqa: E731
    mo = target_mi % 12
    return [g(1), g(2), g(3), g(12), np.sin(2 * np.pi * mo / 12), np.cos(2 * np.pi * mo / 12), fit["mean"], fit["slope"],
            float(meta.loc[sid, "lat"]), float(meta.loc[sid, "lon"]), target_mi - fit["first_mi"], ratio_for_month(target_mi, ratios),
            float(fit["profile"][mo] - fit["profile"][(mo - 1) % 12])]


def training_table(fits: dict, meta, ratios, until_mi: int | None = None) -> pd.DataFrame:
    rows = []
    for sid, f in fits.items():
        hist = dict(zip(f["t_obs"].tolist(), f["y_obs"].tolist()))
        for t in f["t_obs"]:
            if until_mi is not None and t > until_mi:
                continue
            if (t - 1) not in hist:
                continue
            rows.append([sid, t, hist[t]] + _features(sid, t, hist, f, meta, ratios))
    df = pd.DataFrame(rows, columns=["station_id", "target_mi", "y"] + FEATURES)
    df["delta"] = df["y"] - df["lag1"]
    return df


def _model(q, params):
    return HistGradientBoostingRegressor(loss="quantile", quantile=q, random_state=C.SEED, **params)


def tune(df: pd.DataFrame):
    """Pick hyper-parameters by GroupKFold (grouped by station) on the median model's MAE."""
    X, y, groups = df[FEATURES].values, df["delta"].values, df["station_id"].values
    gkf = GroupKFold(n_splits=5)
    scores = []
    for params in GRID:
        maes = []
        for tr, te in gkf.split(X, y, groups):
            m = _model(0.5, params).fit(X[tr], y[tr])
            maes.append(np.mean(np.abs(m.predict(X[te]) - y[te])))
        scores.append(float(np.mean(maes)))
    best = int(np.argmin(scores))
    return GRID[best], scores


def fit(df: pd.DataFrame, params: dict):
    X, y = df[FEATURES].values, df["delta"].values
    return {q: _model(q, params).fit(X, y) for q in QUANTILES}


def importance(models, df: pd.DataFrame):
    """Permutation importance of the median model (MAE increase when a feature is shuffled)."""
    sub = df.sample(min(len(df), 1500), random_state=C.SEED)
    r = permutation_importance(models[0.5], sub[FEATURES].values, sub["delta"].values, scoring="neg_mean_absolute_error", n_repeats=8, random_state=C.SEED)
    imp = sorted(zip(FEATURES, r.importances_mean), key=lambda x: -x[1])
    return [{"feature": f, "importance": round(float(v), 4)} for f, v in imp]


def recursive_forecast(models, fits: dict, meta, ratios, start_after: dict, end_mi: int):
    """Median path + one-step 10–90% widths for each station, from start_after[sid]+1 to end_mi.
    All stations are predicted together, one month at a time (batched for speed)."""
    hist = {s: {int(t): float(y) for t, y in zip(f["t_obs"], f["y_obs"]) if t <= start_after[s]} for s, f in fits.items()}
    med = {s: [] for s in fits}
    width = {s: [] for s in fits}
    for t in range(min(start_after.values()) + 1, end_mi + 1):
        active = [s for s in fits if start_after[s] < t]
        if not active:
            continue
        for s in active:
            if (t - 1) not in hist[s]:   # gap between readings: carry the last known value so lags exist
                hist[s][t - 1] = hist[s][max(hist[s])]
        X = np.array([_features(s, t, hist[s], fits[s], meta, ratios) for s in active])
        q = np.sort(np.stack([models[k].predict(X) for k in QUANTILES]), axis=0)
        for i, s in enumerate(active):
            y = float(np.clip(hist[s][t - 1] + q[1, i], 0, 120))
            hist[s][t] = y
            med[s].append(y)
            width[s].append(max(0.05, float(q[2, i] - q[0, i])))
    return {s: (np.arange(start_after[s] + 1, end_mi + 1), np.array(med[s]), np.array(width[s])) for s in fits}


def members_from(stat_members: np.ndarray, center: np.ndarray, ml_width: np.ndarray, widen: float = 1.0) -> np.ndarray:
    """Members with the ML centre and a combined interval: the statistical ensemble supplies the shape, the width
    is the root-mean-square of the ensemble's 80% width and the ML 80% width accumulated over the horizon."""
    st_p50 = np.median(stat_members, axis=0)
    st_w = np.percentile(stat_members, 90, axis=0) - np.percentile(stat_members, 10, axis=0)
    ml_w = np.sqrt(np.cumsum(ml_width ** 2))
    w = np.sqrt((st_w ** 2 + ml_w ** 2) / 2) * widen
    scale = np.where(st_w > 1e-6, w / np.maximum(st_w, 1e-6), 1.0)
    return np.clip(center[None, :] + (stat_members - st_p50[None, :]) * scale[None, :], 0.1, 120)
