# NGDT region datasets (Hyderabad)

Built by `reduce_data.py` from the five raw files. Re-run with
`python src/reduce_data.py --raw data/raw --out data/processed`.

## Region
- **Analysis box:** lat 17.20 to 17.65, lon 78.20 to 78.70 (Hyderabad/GHMC plus a ~10 km buffer, so interpolation at the edge has stations).
- **Core grid footprint** (`in_core_grid = True`): lat 17.29 to 17.56, lon 78.30 to 78.58, the area of the frontend's H3 res-8 grid.
- Stations are selected by **coordinates, not district name**. CGWB district labels are inconsistent (for example Moulali and Serilingampally sit under old district names).
- Rainfall districts (IMD): Hyderabad, M. Malkajgiri, Rangareddy, Sangareddy, Medak.

## Files
| File | What it is |
|---|---|
| `levels_monthly_unified.csv` | **Main modelling input.** One row per station and month: `depth_bgl_m`, source, coordinates, `in_core_grid`. |
| `stations_region.csv` | 229 station sites (100 CGWB manual, 129 DWLR) with coordinates, period, counts, median depth. |
| `dwlr_daily_region.csv` | Daily median/min/max depth per DWLR station (QC-passed readings only). |
| `dwlr_monthly_region.csv` | Monthly median per DWLR station (needs >= 10 valid days). |
| `dwlr_6hourly_region_qc.csv.gz` | All region 6-hourly readings with `qc_flag` and `valid` (nothing deleted, so QC is auditable). |
| `cgwb_manual_region_clean.csv` | Manual quarterly readings with `qc_flag` and `valid`. |
| `coverage_by_month.csv` | Stations reporting per month, by source and inside the core grid. |
| `cross_check_manual_vs_dwlr.csv` | 10 manual/DWLR site pairs within 500 m, for a sanity check. |
| `imd_rainfall_region_daily_2026.csv` | IMD daily rainfall for the 5 districts, 19 Aug to 27 Nov 2026, with daily normals. |
| `imd_rainfall_region_monthly_2026.csv` | Monthly sums vs normal per district (`partial_month` marks incomplete months). |
| `imd_rainfall_region_mean_daily_2026.csv` | Mean across the 5 districts per day. |
| `yearbook_rainfall_2024_monthly_region.csv` | Year Book Table 3.1: 2024 monthly and annual rainfall vs normal, 6 districts. |
| `yearbook_dtw_district_2024_25.csv` | Year Book Annexures V-VIII: district min/max depth to water and well-count bins for May 2024, Aug 2024, Nov 2024, Jan 2025. |
| `qc_report.txt`, `region_definition.json` | Counts removed at every step; region and thresholds used. |

## Conventions
- `depth_bgl_m` is **metres below ground level, positive = deeper**.
- Telemetry stores levels as negative numbers (metres below ground), so depth = -value. Positive values and the exact value `1.0` are not depths and are flagged.
- Station IDs: `CGWB_M###` for manual sites, `DWLR_T###` for telemetry sites, keyed on (name, lat, lon). Some names appear at two coordinates (for example `Gachibowli_1`); they are kept as separate sites.

## QC applied
- **Manual:** missing value, above ground (negative), station-relative outlier (more than 15 m and 8 robust sigma from the station's own median; needs >= 4 readings).
- **DWLR, in order:** missing, sentinel `1.0`, non-negative, depth > 120 m, Hampel spike filter (window 9, 5 sigma, 1 m floor), rate of change > 10 m per step, flatline >= 7 days. 94.6% of region readings pass.
- No imputation. Pump-state separation was not possible (no pump data).

## Known limits
- **Manual data ends in Aug 2023** (the file is named 2021-2025). **The 2026-2030 file is empty.**
- **DWLR is the real 2024-25 dataset.** The network grows from about 18 sites in Jan 2024 to about 100 in 2025.
- **Manual and DWLR sites do not agree.** Within 500 m, paired sites differ by a median of 8.5 m (different wells and years), so avoid mixing sources in one interpolation without checking.
- **IMD rainfall covers only 19 Aug to 27 Nov 2026**, not 2021-25. 31 Oct 2026 is missing. The IMD cumulative columns are not monotone in the source and are kept only as indicative (`imd_cum_*`).
- DWLR data ends 31 Dec 2025, so there is no DWLR data for 2026.
