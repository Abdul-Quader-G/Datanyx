"""Real rainfall: how much of the normal monsoon actually fell in 2026 (IMD), plus the 2024 Yearbook ratio."""
import pandas as pd

from pipeline import config as C


def monsoon_2026():
    """r = sum(actual) / sum(normal) over the IMD months (Aug–Nov 2026), overall and per district."""
    df = pd.read_csv(C.DATA / "imd_rainfall_region_monthly_2026.csv")
    per = []
    for dist, g in df.groupby("district"):
        per.append({
            "district": dist,
            "actual_mm": round(float(g.actual_mm.sum()), 1),
            "normal_mm": round(float(g.normal_mm.sum()), 1),
            "ratio": round(float(g.actual_mm.sum() / g.normal_mm.sum()), 3),
        })
    overall = float(df.actual_mm.sum() / df.normal_mm.sum())
    months = [
        {"district": r.district, "month": r.month, "days": int(r.days), "actual_mm": float(r.actual_mm), "normal_mm": float(r.normal_mm),
         "departure_pct": float(r.departure_pct), "partial_month": bool(r.partial_month)}
        for r in df.itertuples()
    ]
    return {"ratio": round(overall, 3), "per_district": per, "months": months,
            "covers": "2026-08-19 to 2026-11-27 (31 Oct missing)", "source": "IMD district rainfall"}


def yearbook_2024_ratio():
    """Jun–Oct 2024 actual / normal across the Yearbook districts (Table 3.1)."""
    y = pd.read_csv(C.DATA / "yearbook_rainfall_2024_monthly_region.csv")
    y = y[y.period.str[5:7].isin(["06", "07", "08", "09", "10"])]
    return round(float(y.actual_mm.sum() / y.normal_mm.sum()), 3)


def history_available():
    return (C.PIPE_DATA / "rainfall_history_region.csv").exists()


def water_year_ratios(r2026: float):
    """Monsoon ratio per water year (the monsoon that starts in June of that year).
    Known: 2024 (Yearbook), 2026 (IMD). Unknown years are taken as normal (1.0) and documented as such."""
    ratios = {2021: 1.0, 2022: 1.0, 2023: 1.0, 2024: yearbook_2024_ratio(), 2025: 1.0, 2026: r2026, 2027: 1.0}
    if history_available():
        h = pd.read_csv(C.PIPE_DATA / "rainfall_history_region.csv", parse_dates=["date"])
        h = h[h.date.dt.month.isin([6, 7, 8, 9, 10])]
        yearly = h.groupby(h.date.dt.year).precip_mm.mean()
        base = yearly[yearly.index <= 2025].mean()
        for yr, v in yearly.items():
            if yr in ratios and yr != 2026:
                ratios[int(yr)] = round(float(v / base), 3)
    return ratios


def ratio_for_month(mi: int, ratios: dict) -> float:
    """Ratio of the monsoon that most recently affected month `mi`: Jun–Dec use that year's, Jan–May the previous year's."""
    y, mo = mi // 12, mi % 12
    return ratios.get(y if mo >= 5 else y - 1, 1.0)
