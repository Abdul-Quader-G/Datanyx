"""Run settings shared by every pipeline step (and by the API)."""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "datasets"
PIPE_DATA = ROOT / "pipeline" / "data"          # optional extras (e.g. rainfall_history_region.csv)
OUT_WEB = ROOT / "app" / "web" / "src" / "generated"
RESULTS_MD = ROOT / "pipeline" / "RESULTS.md"

SEED = 42
N_MEMBERS = 200
H3_RES = 8

# "Today": the IMD rainfall file ends on 27 Nov 2026, so the run is dated the day after.
AS_OF = pd.Timestamp("2026-11-28")
MODEL_RUN = "2026-11-28T07:00:00+05:30"
HORIZON_END = pd.Timestamp("2027-06-30")
PREMONSOON_CUTOFF = pd.Timestamp("2027-06-15")   # "fails before the monsoon" means before this date
MONSOON_ONSET = pd.Timestamp("2027-06-08")       # median onset over Hyderabad (IMD normal onset ~8–10 June)

# Stations: DWLR telemetry only, with at least this many valid months
MIN_MONTHS = 12
SLOPE_CLIP = 0.4          # m/month
BACKTEST_TRAIN_END = "2025-06"
BACKTEST_TEST = ("2025-07", "2025-12")

# Hexes
IDW_K = 4
IDW_RADIUS_KM = 5.0
IDW_POWER = 2
CI_DIST_KM = 3.0
CI_STD_M = 10.0

_region = json.loads((DATA / "region_definition.json").read_text())
CORE_LAT = tuple(_region["core_grid_footprint"]["lat"])
CORE_LON = tuple(_region["core_grid_footprint"]["lon"])
IMD_DISTRICTS = _region["imd_districts"]


def to_mi(month) -> "pd.Series | int":
    """'YYYY-MM' (or a Timestamp) -> absolute month index (year*12 + month-1)."""
    if isinstance(month, (pd.Series, pd.Index)):
        s = pd.Series(month).astype(str)
        return s.str[:4].astype(int) * 12 + s.str[5:7].astype(int) - 1
    if isinstance(month, pd.Timestamp):
        return month.year * 12 + month.month - 1
    s = str(month)
    return int(s[:4]) * 12 + int(s[5:7]) - 1


def mi_to_str(mi: int) -> str:
    return f"{mi // 12}-{mi % 12 + 1:02d}"


def mi_mid(mi: int) -> pd.Timestamp:
    """The 15th of the month: monthly values are treated as mid-month."""
    return pd.Timestamp(year=mi // 12, month=mi % 12 + 1, day=15)


AS_OF_MI = to_mi(AS_OF)
HORIZON_MI = to_mi(HORIZON_END)
