"""ML: KMeans clustering of aquifer behaviour. Each station is described by the shape of its 12-month seasonal profile,
its seasonal amplitude (log), trend and noise (log); k (3–5) is chosen by silhouette and each cluster is named from
its centroid (e.g. "Summer crash", "Steady decline", "Stable", "Fast monsoon recharge")."""
import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

from pipeline import config as C

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _name(c, all_c):
    """Name a centroid from what stands out about it relative to the other clusters."""
    amps = [x["amplitude"] for x in all_c]; slopes = [x["slope"] for x in all_c]; sigs = [x["sigma"] for x in all_c]
    if c["amplitude"] == max(amps) and c["amplitude"] > 2 * np.median(amps):
        return "Summer crash"            # very large dry-season drawdown (deep, heavily pumped fractured rock)
    if c["slope"] == max(slopes) and c["slope"] > 0.05:
        return "Steady decline"
    if c["slope"] == min(slopes) and c["slope"] < -0.05:
        return "Recovering"
    if c["sigma"] == max(sigs) and c["sigma"] > 1.5 * np.median(sigs):
        return "Highly variable"
    if c["amplitude"] == min(amps):
        return "Stable"
    return "Fast monsoon recharge"


def run(fits: dict, log=print):
    ids = list(fits)
    # Shape of the seasonal curve (scaled by its own amplitude) + log amplitude + trend + log noise.
    # Standardised and capped at ±3 so a few extreme wells cannot swamp everyone else.
    X = np.array([np.r_[fits[s]["profile"] / max(fits[s]["amplitude"], 0.5), np.log1p(fits[s]["amplitude"]), fits[s]["slope"], np.log(fits[s]["sigma"])] for s in ids])
    Z = np.clip(StandardScaler().fit_transform(X), -3, 3)
    best = None
    for k in (3, 4, 5):
        km = KMeans(n_clusters=k, n_init=20, random_state=C.SEED).fit(Z)
        s = silhouette_score(Z, km.labels_)
        log(f"[clusters] k={k} silhouette={s:.3f}")
        if best is None or s > best[1]:
            best = (k, s, km)
    k, sil, km = best
    cents = []
    for c in range(k):
        mem = [ids[i] for i in range(len(ids)) if km.labels_[i] == c]
        prof = np.mean([fits[s]["profile"] for s in mem], axis=0)
        cents.append({"id": c, "n": len(mem), "profile": prof, "slope": float(np.mean([fits[s]["slope"] for s in mem])),
                      "amplitude": float(np.mean([fits[s]["amplitude"] for s in mem])), "sigma": float(np.mean([fits[s]["sigma"] for s in mem]))})
    used = set()
    for c in cents:
        name = _name(c, cents)
        while name in used:
            name = name + " (2)"
        used.add(name)
        c["name"] = name
    labels = {ids[i]: int(km.labels_[i]) for i in range(len(ids))}
    return {
        "k": k, "silhouette": round(float(sil), 3),
        "clusters": [{"id": c["id"], "name": c["name"], "n_stations": c["n"],
                      "profile": [round(float(v), 2) for v in c["profile"]], "months": MONTHS,
                      "slope_m_per_month": round(c["slope"], 3), "amplitude_m": round(c["amplitude"], 2), "sigma_m": round(c["sigma"], 2)} for c in cents],
        "labels": labels,
    }
