# JalRakShak

**Groundwater early warning for Hyderabad: know when your borewell will run dry, before the tank is empty.**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.4%2B-F7931E?logo=scikitlearn&logoColor=white)

**Live:** https://jalrakshak2026dx.netlify.app

---

## Screenshots

| Landing | Residents & RWAs |
| --- | --- |
| ![Landing](docs/screenshots/landing.png) | ![Residents & RWAs](docs/screenshots/residents.png) |
| **Water Board** | **Urban Planners** |
| ![Water Board](docs/screenshots/water-board.png) | ![Urban Planners](docs/screenshots/urban-planners.png) |

## The problem

DATANYX'26 problem statement **1705 (UrbanTech)**: track groundwater and borewell health at neighbourhood level, predict which borewells will fail, recommend actions, show uncertainty clearly, and show authorities where to act first.

The 2026 monsoon failed: rainfall across the city's districts was 0.42 of normal (58% below). The water table recovers less, demand for tankers climbs, and most communities find out only when the borewell stops and the tank is empty. JalRakShak gives them the warning weeks earlier.

## What it does

Three workspaces, one question each:

| Workspace | The question it answers | Key features |
| --- | --- | --- |
| **Residents & RWAs** (`/rwa`) | "How many days of water do we have, and what do we do now?" | Days of water and the 14-day water runway, the order-by date for tankers, each borewell's chance of failing before the monsoon and its likely window, ranked actions (stagger pumps, cut demand, recharge pits), and **Ask JalRakShak**, an assistant that answers questions and runs what-ifs. |
| **Water Board** (`/board`) | "Which neighbourhoods need action first?" | **Command**: the money saved this month by planning instead of hiring reactively, demand vs capacity and this week's moves. **Procurement**: "Contract ~X tankers a day" from the newsvendor sweet spot, with a cost curve and editable assumptions. A map that shows the priority heat and the tanker rebalancing between divisions. |
| **Urban Planners** (`/research`) | "Where should the city invest to protect groundwater?" | **Insights**: the rainfall headline, ML aquifer clusters on a station map, act now vs measure first (priority × confidence), and where a new monitoring well adds most. **Model & data** (`/research/model`): the backtest, the final model and why, the sources and their limits. |

The landing page is a 3D story called **"Descend"**: scrolling takes you underground through soil and rock to the water table, which falls as the borewells of Green Meadows fail one by one. The **3D twin** (`/simulation`) lets you replay any community's aquifer, tank and borewells day by day.

Shared pages: the map (`/map`), alerts (`/alerts`) and how it works (`/how`).

## Data

### Real data (Observed)

| Dataset | Coverage | QC / use |
| --- | --- | --- |
| **DWLR telemetry** (CGWB, 6-hourly) | 129 sites in the region; 110 stations with ≥ 12 valid months (86 in the core grid); monthly medians 2021-01 to 2025-12, mostly 2024–25 | Missing, sentinel `1.0`, non-negative, > 120 m, Hampel spike, rate-of-change and flatline filters. 239,753 of 253,540 region readings pass (94.6%). Main modelling input. |
| **CGWB manual wells** (quarterly) | 100 sites, 2021 to Aug 2023 | Missing, above-ground and station-relative outlier checks. Context and cross-check only: sites within 500 m of a DWLR station differ by a median of 8.5 m, so the sources are not mixed. |
| **IMD district rainfall 2026** | 5 districts (Hyderabad, M. Malkajgiri, Rangareddy, Sangareddy, Medak), 19 Aug to 27 Nov 2026; 31 Oct missing | Actual vs normal per district and month; partial months are flagged. |
| **Groundwater Year Book 2024–25** | Table 3.1: 2024 monthly rainfall vs normal; Annexures V–VIII: district depth to water for May 2024, Aug 2024, Nov 2024 and Jan 2025 | Gives 2024's rainfall ratio (1.19) and a district-level sanity check. |

The analysis box is lat 17.20–17.65, lon 78.20–78.70 (Hyderabad plus a ~10 km buffer). Stations are selected by coordinates, not district name. Details: [data/datasets/README.md](data/datasets/README.md).

### Simulated data

| What | Why |
| --- | --- |
| **10 communities** (Green Meadows, Kondapur is the main example), their borewells and tanks | No public community-level records of borewells, pump depths or tank sizes. |
| **Tanker bookings by division** (10 divisions, scaled to 5,000–8,000 a day citywide, rising where the water table falls) | No public HMWSSB booking data. |
| **Population by hex** | Needed to weight priority; no hex-level census. |

All simulated data is generated with seed 42 and sits on top of the real forecast.

### Three labels

Every figure in the app carries one of three labels:

- **Observed**: measured (telemetry, manual wells, rainfall, Year Book).
- **Model estimate**: computed from observed data (forecasts, ranges, probabilities, confidence, priority, clusters).
- **Simulated**: generated assets (communities, borewells, bookings, population).

## Models

| Task | Method | Why |
| --- | --- | --- |
| Depth forecast | **Stochastic seasonal-trend ensemble**: each station's typical year + Theil–Sen trend + AR(1) noise, 200 futures | Gives a calibrated range, not just a point; robust to outliers. |
| Depth forecast (ML) | **Gradient-boosted quantile regression** (`HistGradientBoostingRegressor`, P10/P50/P90 of next month's change, GroupKFold by station) | Learns from lags, season, location and rainfall; a check on the statistical model. |
| Model selection | **Backtest**: train ≤ Jun 2025, forecast Jul–Dec 2025, score on real readings | The final model is the lowest MAE whose 90% interval covers 80–95% of actuals. |
| Monsoon recharge | **Rainfall-scaled recharge**: the monsoon rise is scaled by actual ÷ normal rain | A failed monsoon means less recovery and a deeper start to the dry season. |
| Aquifer behaviour | **KMeans clustering** on typical-year shape, swing, trend and noise; k chosen by silhouette | Groups stations that behave alike, so planners can read the city at a glance. |
| Spatial picture | **IDW on H3** (res 8, 4 nearest stations within 5 km, power 2) + a **confidence index** from distance and spread | Turns 110 stations into a city map and says where the map is unsure. |
| Borewell failure | **Physics-based**: fails when depth + drawdown comes within 1 m of the pump intake; neighbours add 35% unless staggered | No failure records exist to train on; the physics is explainable. |
| Days of water | **Tank water balance** (85% supply reliability) + precomputed **what-ifs** (stagger, demand cut 0–40%, recharge pits, tankers) | Answers "how long do we have" and "what if we act". |
| Tanker demand | Division bookings driven by each division's water-table trend | Links groundwater to the Water Board's fleet. |
| Procurement | **Newsvendor**: contract up to the critical ratio | Balances idle contracted tankers against emergency hire. |
| Where to measure | **Value of information** = priority × (1 − confidence) | Finds where a new monitoring well helps most. |

Full method notes: [pipeline/README.md](pipeline/README.md).

### Results

Run of 2026-11-28 (seed 42, 200 ensemble members). From [pipeline/RESULTS.md](pipeline/RESULTS.md).

**Backtest** (train ≤ 2025-06, forecast 2025-07 to 2025-12, scored on real readings):

| Model | MAE (m) | RMSE (m) | Skill vs persistence | 90% coverage | Stations | Points |
|---|---|---|---|---|---|---|
| Persistence (last reading) | 5.75 | 9.46 | 0.00 | – | 54 | 292 |
| Seasonal naive (same month last year) | 2.43 | 4.29 | 0.58 | – | 54 | 292 |
| Stochastic seasonal-trend ensemble | 2.94 | 4.99 | 0.49 | 87% | 54 | 292 |
| Gradient-boosted quantile regression | 3.88 | 6.46 | 0.33 | 80% | 54 | 292 |
| Blend (mean of ensemble + ML medians) | 3.34 | 5.45 | 0.42 | 90% | 54 | 292 |

**Final model: Stochastic seasonal-trend ensemble.** Lowest MAE (2.94 m) among the models whose 90% interval covered 80–95% of actuals (87%). Seasonal naive has a lower point error (2.43 m) but gives no range; the final model's value is a calibrated range around a comparable median.

**Top features** of the ML model (permutation importance, MAE increase when shuffled): `seasonal_step` (1.797 m), `lag1` (0.314 m), `lag2` (0.138 m), `station_slope` (0.119 m), `months_since_first` (0.113 m).

**Aquifer clusters** (KMeans, k = 3, silhouette 0.18):

| Cluster | Stations | Seasonal amplitude | Trend |
| --- | --- | --- | --- |
| Highly variable | 12 | 14.34 m | -0.009 m/month |
| Recovering | 57 | 11.45 m | -0.051 m/month |
| Stable | 41 | 6.21 m | -0.016 m/month |

**Borewell failure is not scored**: there are no observed failure records to check it against, so failure probabilities are physics-based and not validated.

## Business value

The Water Board pays for a contracted tanker every day, used or not; bookings above the contracted fleet are hired at emergency rates. The cheapest fleet contracts up to where the chance of running short equals the **critical ratio**, (emergency − contract) ÷ emergency. With the default assumptions (₹400 per contracted trip, ₹1,000 per emergency trip, 6 trips per tanker a day) that is 0.6. The chosen risk level (P50/P75/P90) sets a floor above it, and the **sweet spot** is the fleet with the lowest total expected cost.

At P50 over 30 days the recommended contracted fleet is **1,210 tankers** (today 1,190), an expected cost of ₹9.8 crore and **₹9.2 lakh cheaper than reactive hiring**. This is an **estimate** on simulated bookings, and every assumption is editable on the Procurement page. Rebalancing tankers between divisions is **not included** in that figure.

The same maths runs in [app/web/src/lib/procurement.ts](app/web/src/lib/procurement.ts) and the pipeline's `procurement.py`.

## Architecture

```mermaid
flowchart LR
  REAL["Real data<br/>DWLR, manual wells,<br/>IMD rainfall, Year Book"] --> PIPE
  SIM["Simulated assets<br/>communities, borewells,<br/>bookings, population"] --> PIPE
  subgraph PIPE ["pipeline/run.py"]
    direction TB
    FC["Forecast<br/>stations, ensemble, ML, backtest"]
    SPA["Spatial<br/>H3 hexes, IDW, confidence, clusters"]
    RISK["Risk<br/>borewells, tanks, what-ifs, procurement"]
    FC --> SPA --> RISK
  end
  PIPE --> GEN["Generated JSON<br/>app/web/src/generated<br/>+ pipeline/artifacts"]
  GEN --> API["FastAPI<br/>api/main.py"]
  GEN --> WEB["React app<br/>app/web"]
  API -->|live model| WEB
  GEN -.->|bundled JSON, offline fallback| WEB
```

The app calls the API first (what-ifs, procurement, the assistant). If the API is unreachable it falls back to the bundled JSON and the same maths in the browser, and shows "Offline" instead of "Live model".

**Tech stack**

- **Web:** React 18, TypeScript 5.6, Vite 5, Tailwind CSS 3, React Router 6, motion, Lenis, NumberFlow
- **Maps and 3D:** MapLibre GL 4.7, h3-js 4.1, three.js 0.169
- **Charts:** ECharts 5.5
- **API:** FastAPI, Uvicorn
- **Pipeline:** Python, pandas, NumPy, scikit-learn, h3
- **Tests:** pytest, httpx

## Repo structure

```
pipeline/              Modelling pipeline: run.py builds every output; RESULTS.md is the results report
api/                   FastAPI backend (main.py) and its tests (test_api.py)
app/web/src/
  pages/               One folder per workspace: rwa/, board/, research/, plus shared pages
  components/          UI, maps (map/), charts and visualisations (viz/)
  lib/                 Formatting, procurement maths, API client, assistant, alerts
  data/                Typed access to the generated data (city, community, operations, facts)
  generated/           Pipeline outputs (JSON) bundled into the app
  sim/                 The 3D aquifer scene and its story timeline
data/datasets/         Cleaned real datasets, QC report and region definition
```

## Run locally

**Prerequisites:** Python 3.10+, Node 18+.

From the repo root:

```bash
pip install -r pipeline/requirements.txt
python pipeline/run.py                          # rebuilds app/web/src/generated/*.json and pipeline/RESULTS.md
uvicorn api.main:app --reload --port 8000       # API; docs at http://localhost:8000/docs
```

In another terminal:

```bash
cd app/web && npm install && npm run dev        # http://localhost:5173
```

In development Vite proxies `/api` to `localhost:8000`. To point a build at another API, set `VITE_API_URL` (for example `VITE_API_URL=https://your-api.example.com npm run build`).

Tests:

```bash
pytest api
```

## Deploy

1. `cd app/web && npm run build` (output in `app/web/dist/`).
2. [app/web/public/_redirects](app/web/public/_redirects) is copied into `dist/` and sends every route to `index.html`, so deep links like `/board/procurement` work.
3. Drag the `dist/` folder onto Netlify (Netlify Drop).

The live site runs without the API: it uses the bundled model outputs and the in-browser maths, so it shows "Offline".

## Limitations and next steps

**Limitations**

- DWLR telemetry ends 31 Dec 2025, so 2026 is a nowcast and forecast, not a measurement.
- There are no borewell failure labels, so failure probabilities are physics-based and not validated.
- Communities, borewells, tanker bookings and population are simulated.
- IMD 2026 rainfall covers only 19 Aug to 27 Nov (31 Oct missing); June–July are assumed to have behaved like Aug–Nov.
- The backtest covers one 6-month window (Jul–Dec 2025) on 54 stations.

**Next steps**

- Collect borewell logs from RWAs (the app's Log status) to validate the failure model.
- Use real HMWSSB tanker booking data.
- Add a longer rainfall history ([data/datasets/fetch_rainfall_history.py](data/datasets/fetch_rainfall_history.py)) so past monsoon ratios are measured, not assumed.
- Train an ML failure classifier once failure labels exist.

## Team

| Name | Role | GitHub |
| --- | --- | --- |
| Abdul Quader | TBD | [Abdul-Quader-G](https://github.com/Abdul-Quader-G) |
| TBD | TBD | TBD |
| TBD | TBD | TBD |
| TBD | TBD | TBD |

## Acknowledgements

Built for **DATANYX'26** at MJCET, organised by the AWS Student Builder Group MJCET and IEEE SMC MJCET.

Data from the Central Ground Water Board (CGWB) and the Telangana Groundwater Department, the India Meteorological Department (IMD), and the Groundwater Year Book.

## License

[MIT](LICENSE)
