#!/usr/bin/env python3
"""NGDT: reduce the raw Telangana files to the Hyderabad study region, clean and QC them.

Usage (from the repo root):
    pip install pandas numpy pdfplumber
    python src/reduce_data.py --raw data/raw --out data/processed

Inputs  (in --raw):
    gwl_manual_quarterly_cgwb_ts_2021_2025.csv     CGWB manual quarterly levels
    gwl_manual_quarterly_cgwb_ts_2026_2030.csv     (header only at time of writing; used if it has rows)
    gwl_tel_6_hourly_telangana_gw_ts_2021_2025.csv DWLR telemetry, 6-hourly (large, read in chunks)
    rainfall_districtwise_daily_imd.csv            IMD district daily rainfall
    *.pdf                                          CGWB Ground Water Year Book 2024-25 (Telangana)

Outputs (in --out): see README.md. Every number removed by QC is counted in qc_report.txt.
"""
import argparse
import json
import re
import subprocess
from math import cos, radians
from pathlib import Path

import numpy as np
import pandas as pd

# ----------------------------------------------------------------------------------------------
# Region definition
# ----------------------------------------------------------------------------------------------
# Analysis box = Hyderabad / GHMC plus a ~10 km buffer so interpolation near the edge has stations.
BBOX = dict(lat=(17.20, 17.65), lon=(78.20, 78.70))
# Footprint of the frontend H3 res-8 grid (centre 17.425, 78.44, 17 rings, about 14 km radius).
CORE = dict(lat=(17.29, 17.56), lon=(78.30, 78.58))
# IMD districts that cover the box (Hyderabad is surrounded by Rangareddy and Medchal-Malkajgiri).
IMD_DISTRICTS = ["HYDERABAD", "M. MALKAJGIRI", "RANGAREDDY", "SANGAREDDY", "MEDAK"]
YB_DISTRICTS = ["hyderabad", "medchal", "rangareddy", "sangareddy", "medak", "vikarabad"]

# QC thresholds
MANUAL_OUTLIER_MIN_OBS, MANUAL_OUTLIER_FLOOR_M = 4, 15.0
DWLR_MAX_DEPTH_M = 120.0
HAMPEL_WINDOW, HAMPEL_K, HAMPEL_FLOOR_M = 9, 5.0, 1.0
ROC_MAX_M_PER_STEP = 10.0
FLATLINE_MIN_RUN = 28            # 28 x 6 h = 7 days of identical readings
MONTH_MIN_DAYS = 10              # a DWLR month needs >= 10 valid days

MANUAL_VALUE = "Groundwater Level Quarterly Manual (meter)"
TEL_VALUE = "Groundwater Level Telemetry 6 Hourly (meter)"
LOG = []


def log(msg=""):
    print(msg)
    LOG.append(str(msg))


def in_box(df, box):
    return df["Latitude"].between(*box["lat"]) & df["Longitude"].between(*box["lon"])


def std_district(d):
    d = str(d).upper().strip()
    return {"RANGA REDDY": "RANGAREDDY", "SANGA REDDY": "SANGAREDDY", "MEDCHAL": "MEDCHAL-MALKAJGIRI",
            "MAHBUBNAGAR": "MAHABUBNAGAR"}.get(d, d)


# ----------------------------------------------------------------------------------------------
# 1. CGWB manual quarterly levels
# ----------------------------------------------------------------------------------------------
def load_manual(raw):
    frames = []
    for name in ["gwl_manual_quarterly_cgwb_ts_2021_2025.csv", "gwl_manual_quarterly_cgwb_ts_2026_2030.csv"]:
        df = pd.read_csv(raw / name, low_memory=False)
        log(f"[manual] {name}: {len(df):,} rows" + ("  (EMPTY: header only)" if df.empty else ""))
        if not df.empty:
            frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    n0 = len(df)
    df = df[in_box(df, BBOX)].copy()
    log(f"[manual] inside region box: {len(df):,} of {n0:,} rows, "
        f"{df.groupby(['Station', 'Latitude', 'Longitude']).ngroups} station sites")
    df = df.rename(columns={"Station": "station", "District": "district_cgwb", "Tehsil": "tehsil",
                            "Latitude": "lat", "Longitude": "lon", MANUAL_VALUE: "depth_bgl_m_raw"})
    df["district_std"] = df["district_cgwb"].map(std_district)
    df["time"] = pd.to_datetime(df["Data Acquisition Time"], format="%d-%m-%Y %H:%M", errors="coerce")
    n_dup = df.duplicated(["station", "lat", "lon", "time"]).sum()
    df = df.drop_duplicates(["station", "lat", "lon", "time"]).copy()
    log(f"[manual] duplicate readings dropped: {n_dup}")
    keys = df[["station", "lat", "lon"]].drop_duplicates().sort_values(["station", "lat", "lon"]).reset_index(drop=True)
    keys["station_id"] = [f"CGWB_M{i + 1:03d}" for i in range(len(keys))]
    df = df.merge(keys, on=["station", "lat", "lon"], how="left")

    flag = pd.Series("", index=df.index)
    v = df["depth_bgl_m_raw"]
    flag[v.isna()] = "missing_value"
    flag[(flag == "") & (v < 0)] = "above_ground"
    # station-relative outlier (needs a few readings at the station)
    med = df.groupby("station_id")["depth_bgl_m_raw"].transform("median")
    mad = df.groupby("station_id")["depth_bgl_m_raw"].transform(lambda s: (s - s.median()).abs().median()) * 1.4826
    cnt = df.groupby("station_id")["depth_bgl_m_raw"].transform("count")
    out = (cnt >= MANUAL_OUTLIER_MIN_OBS) & ((v - med).abs() > np.maximum(8 * mad, MANUAL_OUTLIER_FLOOR_M))
    flag[(flag == "") & out] = "station_outlier"
    df["qc_flag"] = flag
    df["valid"] = flag == ""
    log("[manual] QC flags: " + json.dumps(flag[flag != ""].value_counts().to_dict()))
    for _, r in df[df.qc_flag == "station_outlier"].iterrows():
        log(f"         outlier kept out: {r.station} {r.time:%Y-%m-%d} {r.depth_bgl_m_raw} m (station median "
            f"{med[_]:.1f} m)")
    df["depth_bgl_m"] = np.where(df["valid"], v, np.nan)
    df["source"] = "CGWB_manual"
    return df


# ----------------------------------------------------------------------------------------------
# 2. DWLR telemetry (6-hourly)
# ----------------------------------------------------------------------------------------------
def load_dwlr(raw):
    path = raw / "gwl_tel_6_hourly_telangana_gw_ts_2021_2025.csv"
    cols = ["Station", "District", "Tehsil", "Latitude", "Longitude", "Data Acquisition Time", TEL_VALUE]
    parts, total = [], 0
    for ch in pd.read_csv(path, usecols=cols, chunksize=500_000):
        total += len(ch)
        parts.append(ch[in_box(ch, BBOX)])
    df = pd.concat(parts, ignore_index=True)
    log(f"[dwlr] {path.name}: {total:,} rows read; inside region box: {len(df):,}")
    df = df.rename(columns={"Station": "station", "District": "district_cgwb", "Tehsil": "tehsil",
                            "Latitude": "lat", "Longitude": "lon", TEL_VALUE: "raw_value"})
    df["district_std"] = df["district_cgwb"].map(std_district)
    df["time"] = pd.to_datetime(df["Data Acquisition Time"], format="%d-%m-%Y %H:%M", errors="coerce")
    bad_time = df["time"].isna().sum()
    df = df.dropna(subset=["time"])
    n_dup = df.duplicated(["station", "lat", "lon", "time"]).sum()
    df = df.drop_duplicates(["station", "lat", "lon", "time"])
    log(f"[dwlr] unparseable timestamps dropped: {bad_time}; duplicate readings dropped: {n_dup}")
    keys = df[["station", "lat", "lon"]].drop_duplicates().sort_values(["station", "lat", "lon"]).reset_index(drop=True)
    keys["station_id"] = [f"DWLR_T{i + 1:03d}" for i in range(len(keys))]
    df = df.merge(keys, on=["station", "lat", "lon"], how="left")
    df = df.sort_values(["station_id", "time"]).reset_index(drop=True)
    log(f"[dwlr] stations in region: {df.station_id.nunique()}")

    # Convention: telemetry stores level as a negative number = metres below ground.
    # Positive values (about 5%) and the exact value 1.0 (a placeholder) are not real depths.
    raw_v = df["raw_value"].to_numpy()
    flag = np.full(len(df), "", dtype=object)

    def setflag(mask, name):
        m = mask & (flag == "")
        flag[m] = name
        return int(m.sum())

    counts = {}
    counts["missing"] = setflag(np.isnan(raw_v), "missing_value")
    counts["sentinel_1.0"] = setflag(raw_v == 1.0, "sentinel_1.0")
    counts["non_negative"] = setflag(raw_v >= 0, "non_negative")
    depth = -raw_v
    counts["range_gt_120m"] = setflag(depth > DWLR_MAX_DEPTH_M, "range")

    sid = df["station_id"].to_numpy()
    starts = np.r_[0, np.flatnonzero(sid[1:] != sid[:-1]) + 1, len(sid)]
    n_h = n_r = n_f = 0
    for a, b in zip(starts[:-1], starts[1:]):
        # Hampel spike filter on still-valid points
        idx = a + np.flatnonzero(flag[a:b] == "")
        if len(idx) >= 5:
            s = pd.Series(depth[idx])
            med = s.rolling(HAMPEL_WINDOW, center=True, min_periods=5).median()
            dev = (s - med).abs()
            sig = dev.rolling(HAMPEL_WINDOW, center=True, min_periods=5).median() * 1.4826
            bad = (dev > np.maximum(HAMPEL_K * sig, HAMPEL_FLOOR_M)).to_numpy()
            flag[idx[bad]] = "hampel_spike"
            n_h += int(bad.sum())
        # rate of change between consecutive valid readings
        idx = a + np.flatnonzero(flag[a:b] == "")
        if len(idx) >= 2:
            d = np.abs(np.diff(depth[idx], prepend=depth[idx][0]))
            bad = d > ROC_MAX_M_PER_STEP
            flag[idx[bad]] = "rate_of_change"
            n_r += int(bad.sum())
        # flatline: identical readings for >= 7 days
        idx = a + np.flatnonzero(flag[a:b] == "")
        if len(idx) >= FLATLINE_MIN_RUN:
            vals = depth[idx]
            run_id = np.r_[0, np.cumsum(vals[1:] != vals[:-1])]
            run_len = np.bincount(run_id)[run_id]
            bad = run_len >= FLATLINE_MIN_RUN
            flag[idx[bad]] = "flatline"
            n_f += int(bad.sum())
    counts.update({"hampel_spike": n_h, "rate_of_change": n_r, "flatline": n_f})
    df["qc_flag"] = flag
    df["valid"] = flag == ""
    df["depth_bgl_m"] = np.where(df["valid"], depth, np.nan)
    log("[dwlr] QC removals (applied in this order): " + json.dumps(counts))
    log(f"[dwlr] valid readings: {int(df.valid.sum()):,} of {len(df):,} ({df.valid.mean():.1%})")
    v = df.loc[df.valid, "depth_bgl_m"]
    log(f"[dwlr] valid depth (m bgl): min {v.min():.2f}, median {v.median():.2f}, p95 {v.quantile(.95):.2f}, "
        f"max {v.max():.2f}")
    df["source"] = "DWLR_telemetry"
    return df


def dwlr_daily_monthly(d):
    v = d[d.valid].copy()
    v["date"] = v["time"].dt.normalize()
    daily = (v.groupby(["station_id", "date"])["depth_bgl_m"]
             .agg(depth_bgl_m="median", depth_min_m="min", depth_max_m="max", n_readings="size").reset_index())
    daily["month"] = daily["date"].dt.to_period("M").dt.to_timestamp()
    m = (daily.groupby(["station_id", "month"])["depth_bgl_m"]
         .agg(depth_bgl_m="median", n_days="size").reset_index())
    n_before = len(m)
    m = m[m["n_days"] >= MONTH_MIN_DAYS].copy()
    log(f"[dwlr] daily rows: {len(daily):,}; station-months: {n_before:,} -> {len(m):,} "
        f"after requiring >= {MONTH_MIN_DAYS} valid days")
    return daily.drop(columns="month"), m


# ----------------------------------------------------------------------------------------------
# 3. Station table, unified monthly levels, coverage, cross-check
# ----------------------------------------------------------------------------------------------
def build_tables(man, dwlr, daily, dmonth):
    st_man = (man.groupby(["station_id", "station", "lat", "lon"], as_index=False)
              .agg(district_cgwb=("district_cgwb", "first"), district_std=("district_std", "first"),
                   tehsil=("tehsil", "first"), first_time=("time", "min"), last_time=("time", "max"),
                   n_readings=("time", "size"), n_valid=("valid", "sum")))
    st_man["source"] = "CGWB_manual"
    st_dw = (dwlr.groupby(["station_id", "station", "lat", "lon"], as_index=False)
             .agg(district_cgwb=("district_cgwb", "first"), district_std=("district_std", "first"),
                  tehsil=("tehsil", "first"), first_time=("time", "min"), last_time=("time", "max"),
                  n_readings=("time", "size"), n_valid=("valid", "sum")))
    st_dw["source"] = "DWLR_telemetry"
    med = pd.concat([man[man.valid][["station_id", "depth_bgl_m"]], dwlr[dwlr.valid][["station_id", "depth_bgl_m"]]])
    med = med.groupby("station_id")["depth_bgl_m"].median().rename("median_depth_m")
    st = pd.concat([st_man, st_dw], ignore_index=True).merge(med, on="station_id", how="left")
    st["in_core_grid"] = st["lat"].between(*CORE["lat"]) & st["lon"].between(*CORE["lon"])
    st["usable"] = st["n_valid"] > 0
    st = st[["station_id", "source", "station", "district_cgwb", "district_std", "tehsil", "lat", "lon", "in_core_grid",
             "first_time", "last_time", "n_readings", "n_valid", "median_depth_m", "usable"]]
    log(f"[stations] manual {len(st_man)}, DWLR {len(st_dw)}; with no valid data: "
        f"{int((~st.usable).sum())} ({', '.join(st.loc[~st.usable, 'station'].head(12))})")

    mm = man[man.valid].copy()
    mm["month"] = mm["time"].dt.to_period("M").dt.to_timestamp()
    mm = (mm.groupby(["station_id", "month"])["depth_bgl_m"].agg(depth_bgl_m="median", n_obs="size").reset_index())
    mm["source"] = "CGWB_manual"
    dm = dmonth.rename(columns={"n_days": "n_obs"}).copy()
    dm["source"] = "DWLR_telemetry"
    uni = pd.concat([mm, dm], ignore_index=True)
    uni = uni.merge(st[["station_id", "station", "district_cgwb", "lat", "lon", "in_core_grid"]], on="station_id")
    uni["cgwb_round_month"] = uni["month"].dt.month.isin([1, 5, 8, 11])
    uni = uni.sort_values(["month", "station_id"])[["station_id", "source", "station", "district_cgwb", "lat", "lon",
                                                    "in_core_grid", "month", "depth_bgl_m", "n_obs",
                                                    "cgwb_round_month"]]
    uni["depth_bgl_m"] = uni["depth_bgl_m"].round(3)
    uni["month"] = uni["month"].dt.strftime("%Y-%m")
    log(f"[unified] station-month rows: {len(uni):,} "
        f"(manual {int((uni.source == 'CGWB_manual').sum())}, DWLR {int((uni.source == 'DWLR_telemetry').sum())})")

    cov = (uni.pivot_table(index="month", columns="source", values="station_id", aggfunc="nunique")
           .fillna(0).astype(int).reset_index())
    cov["total_stations"] = cov.drop(columns="month").sum(axis=1)
    core = (uni[uni.in_core_grid].groupby("month")["station_id"].nunique().rename("stations_in_core_grid"))
    cov = cov.merge(core, on="month", how="left").fillna(0)

    # Cross-check: manual site vs a DWLR site within 500 m (different periods, so levels compared roughly)
    rows = []
    mlast = man[man.valid].sort_values("time").groupby("station_id").tail(1).set_index("station_id")
    dfirst = dmonth.sort_values("month").groupby("station_id").head(1).set_index("station_id")
    for sid, a in mlast.iterrows():
        for did, b in dfirst.iterrows():
            drow = st_dw[st_dw.station_id == did].iloc[0]
            dist = np.hypot((a.lat - drow.lat) * 111.3, (a.lon - drow.lon) * 111.3 * cos(radians(17.4))) * 1000
            if dist < 500:
                rows.append(dict(manual_station=a.station, dwlr_station=drow.station, distance_m=round(dist),
                                 manual_last_date=a.time.date(), manual_depth_m=a.depth_bgl_m,
                                 dwlr_first_month=b.month.strftime("%Y-%m"), dwlr_depth_m=round(b.depth_bgl_m, 2)))
    cross = pd.DataFrame(rows)
    if len(cross):
        cross["difference_m"] = (cross["dwlr_depth_m"] - cross["manual_depth_m"]).round(2)
        log(f"[cross-check] {len(cross)} manual/DWLR site pairs within 500 m; "
            f"median |difference| {cross.difference_m.abs().median():.1f} m")
    return st, uni, cov, cross


# ----------------------------------------------------------------------------------------------
# 4. IMD rainfall
# ----------------------------------------------------------------------------------------------
def load_rain(raw):
    df = pd.read_csv(raw / "rainfall_districtwise_daily_imd.csv")
    df.columns = [re.sub(r"\s+", " ", c).strip() for c in df.columns]
    df = df[df["District"].isin(IMD_DISTRICTS)].copy()
    log(f"[rain] IMD rows for {IMD_DISTRICTS}: {len(df):,}; dates {df.Date.min()} to {df.Date.max()}")
    pct = lambda s: pd.to_numeric(s.astype(str).str.replace("%", "", regex=False), errors="coerce")
    out = pd.DataFrame({
        "date": pd.to_datetime(df["Date"]), "district": df["District"],
        "daily_actual_mm": df["Daily Actual"], "daily_normal_mm": df["Daily Normal"],
        "daily_departure_pct": pct(df["Daily Departure Per"]), "daily_category": df["Daily Category"],
        "imd_cum_start": df["Cumulative Date"], "imd_cum_actual_mm": df["Cumulative Actual"],
        "imd_cum_normal_mm": df["Cumulative Normal"], "imd_cum_departure_pct": pct(df["Cumulative Departue Per"]),
    }).sort_values(["district", "date"])
    full = pd.date_range(out.date.min(), out.date.max())
    missing = sorted(set(full) - set(out.date))
    log(f"[rain] missing calendar days in file: {[d.strftime('%Y-%m-%d') for d in missing]}")
    h = out[out.district == "HYDERABAD"]
    dec = (h.imd_cum_actual_mm.diff() < -0.05).sum()
    log(f"[rain] IMD cumulative column decreases on {dec} of {len(h)} days for Hyderabad "
        f"(it is not reliably monotone, treat as indicative only)")
    out["month"] = out["date"].dt.strftime("%Y-%m")
    mon = (out.groupby(["district", "month"])
           .agg(days=("date", "nunique"), actual_mm=("daily_actual_mm", "sum"), normal_mm=("daily_normal_mm", "sum"))
           .reset_index())
    mon["partial_month"] = mon["days"] < pd.to_datetime(mon["month"] + "-01").dt.days_in_month
    mon["departure_pct"] = ((mon.actual_mm / mon.normal_mm - 1) * 100).round(1)
    region = (out.groupby("date").agg(region_mean_actual_mm=("daily_actual_mm", "mean"),
                                      region_mean_normal_mm=("daily_normal_mm", "mean")).round(2).reset_index())
    out = out.drop(columns="month")
    out["date"] = out["date"].dt.strftime("%Y-%m-%d")
    region["date"] = region["date"].dt.strftime("%Y-%m-%d")
    return out, mon.round(2), region


# ----------------------------------------------------------------------------------------------
# 5. Ground Water Year Book 2024-25 (PDF)
# ----------------------------------------------------------------------------------------------
def pdf_page_text(pdf, page):
    try:
        return subprocess.run(["pdftotext", "-layout", "-f", str(page), "-l", str(page), str(pdf), "-"],
                              capture_output=True, text=True, check=True).stdout
    except (FileNotFoundError, subprocess.CalledProcessError):
        import pdfplumber
        with pdfplumber.open(pdf) as p:
            return p.pages[page - 1].extract_text(layout=True) or ""


def _nums(s):
    return [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", s.replace("%", " "))]


def yearbook(pdf):
    rain_rows, dtw_rows = [], []
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    seen = {}
    for page, offset, n_expected in [(18, 0, 12), (19, 6, 15)]:
        for line in pdf_page_text(pdf, page).split("\n"):
            m = re.match(r"^\s*([A-Za-z][A-Za-z .\-]*?)\s{2,}(-?[\d.].*)$", line)
            if not m or not any(k in m.group(1).lower() for k in YB_DISTRICTS):
                continue
            nums = _nums(m.group(2))
            if len(nums) != n_expected:
                log(f"[yearbook] skipped rainfall row with {len(nums)} numbers: {line.strip()[:80]}")
                continue
            seen[(m.group(1).strip(), page)] = nums
    for (name, page), nums in seen.items():
        if page == 18:
            for i in range(6):
                rain_rows.append(dict(district=name, period=f"2024-{months.index(months[i]) + 1:02d}",
                                      actual_mm=nums[2 * i], normal_mm=nums[2 * i + 1]))
        else:
            for i in range(6):
                rain_rows.append(dict(district=name, period=f"2024-{i + 7:02d}",
                                      actual_mm=nums[2 * i], normal_mm=nums[2 * i + 1]))
            rain_rows.append(dict(district=name, period="2024-annual", actual_mm=nums[12], normal_mm=nums[13]))
    rain = pd.DataFrame(rain_rows)
    if len(rain):
        rain["departure_pct"] = ((rain.actual_mm / rain.normal_mm - 1) * 100).round(1)
    log(f"[yearbook] Table 3.1 rainfall rows for region districts: {len(rain)}")

    labels = {87: "2024-05", 88: "2024-08", 89: "2024-11", 90: "2025-01"}
    bins = ["0-2", "2-5", "5-10", "10-20", "20-40", ">40"]
    seen = set()
    for page, lab in labels.items():
        for line in pdf_page_text(pdf, page).split("\n"):
            m = re.match(r"^\s*(\d+)\s+([A-Za-z][A-Za-z .\-]*?)\s+(\d+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(.*)$", line)
            if not m or not any(k in m.group(2).lower().replace(" ", "") for k in YB_DISTRICTS):
                continue
            if (page, m.group(2).strip()) in seen:
                continue
            seen.add((page, m.group(2).strip()))
            rest = _nums(m.group(6))
            if len(rest) != 12:
                log(f"[yearbook] skipped DTW row ({len(rest)} numbers): {line.strip()[:80]}")
                continue
            row = dict(period=lab, district=m.group(2).strip(), wells_analysed=int(m.group(3)),
                       dtw_min_m=float(m.group(4)), dtw_max_m=float(m.group(5)))
            for i, b in enumerate(bins):
                row[f"wells_{b}m"] = int(rest[2 * i])
                row[f"pct_{b}m"] = int(rest[2 * i + 1])
            dtw_rows.append(row)
    dtw = pd.DataFrame(dtw_rows)
    log(f"[yearbook] Annexures V-VIII depth-to-water rows for region districts: {len(dtw)}")
    return rain, dtw


# ----------------------------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="data/raw")
    ap.add_argument("--out", default="data/processed")
    a = ap.parse_args()
    raw, out = Path(a.raw), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    log(f"Region box (analysis): lat {BBOX['lat']}, lon {BBOX['lon']}; core grid footprint: lat {CORE['lat']}, "
        f"lon {CORE['lon']}\n")
    man = load_manual(raw)
    log()
    dwlr = load_dwlr(raw)
    daily, dmonth = dwlr_daily_monthly(dwlr)
    log()
    st, uni, cov, cross = build_tables(man, dwlr, daily, dmonth)
    log()
    rain, rain_mon, rain_reg = load_rain(raw)
    log()
    pdfs = sorted(raw.glob("*.pdf"))
    yb_rain = yb_dtw = pd.DataFrame()
    if pdfs:
        yb_rain, yb_dtw = yearbook(pdfs[0])
    else:
        log("[yearbook] no PDF found in raw folder; skipped")

    man_out = man[["station_id", "station", "district_cgwb", "district_std", "tehsil", "lat", "lon", "time",
                   "depth_bgl_m_raw", "depth_bgl_m", "qc_flag", "valid"]].sort_values(["station_id", "time"])
    dw_out = dwlr[["station_id", "time", "raw_value", "depth_bgl_m", "qc_flag", "valid"]].copy()
    dw_out["raw_value"] = dw_out["raw_value"].round(3)
    dw_out["depth_bgl_m"] = dw_out["depth_bgl_m"].round(3)
    daily_out = daily.copy()
    for c in ["depth_bgl_m", "depth_min_m", "depth_max_m"]:
        daily_out[c] = daily_out[c].round(3)
    dmonth_out = dmonth.copy()
    dmonth_out["month"] = dmonth_out["month"].dt.strftime("%Y-%m")
    dmonth_out["depth_bgl_m"] = dmonth_out["depth_bgl_m"].round(3)

    st.to_csv(out / "stations_region.csv", index=False)
    man_out.to_csv(out / "cgwb_manual_region_clean.csv", index=False)
    dw_out.to_csv(out / "dwlr_6hourly_region_qc.csv.gz", index=False, compression="gzip")
    daily_out.to_csv(out / "dwlr_daily_region.csv", index=False)
    dmonth_out.to_csv(out / "dwlr_monthly_region.csv", index=False)
    uni.to_csv(out / "levels_monthly_unified.csv", index=False)
    cov.to_csv(out / "coverage_by_month.csv", index=False)
    if len(cross):
        cross.to_csv(out / "cross_check_manual_vs_dwlr.csv", index=False)
    rain.to_csv(out / "imd_rainfall_region_daily_2026.csv", index=False)
    rain_mon.to_csv(out / "imd_rainfall_region_monthly_2026.csv", index=False)
    rain_reg.to_csv(out / "imd_rainfall_region_mean_daily_2026.csv", index=False)
    if len(yb_rain):
        yb_rain.to_csv(out / "yearbook_rainfall_2024_monthly_region.csv", index=False)
    if len(yb_dtw):
        yb_dtw.to_csv(out / "yearbook_dtw_district_2024_25.csv", index=False)
    (out / "region_definition.json").write_text(json.dumps(dict(
        analysis_box=BBOX, core_grid_footprint=CORE, imd_districts=IMD_DISTRICTS,
        thresholds=dict(dwlr_max_depth_m=DWLR_MAX_DEPTH_M, hampel_window=HAMPEL_WINDOW, hampel_k=HAMPEL_K,
                        hampel_floor_m=HAMPEL_FLOOR_M, rate_of_change_m_per_step=ROC_MAX_M_PER_STEP,
                        flatline_min_run=FLATLINE_MIN_RUN, month_min_days=MONTH_MIN_DAYS,
                        manual_outlier_floor_m=MANUAL_OUTLIER_FLOOR_M)), indent=2))
    (out / "qc_report.txt").write_text("\n".join(LOG) + "\n")
    log(f"\nWrote outputs to {out}")


if __name__ == "__main__":
    main()
