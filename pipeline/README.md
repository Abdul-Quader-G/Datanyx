# JalRakShak modelling pipeline

One command turns the real datasets in `data/datasets/` into everything the app and the API show:

```bash
pip install -r pipeline/requirements.txt
python pipeline/run.py          # ~1 minute; seed 42, so the same inputs give the same outputs
```

Outputs:

| File | What it holds |
| --- | --- |
| `app/web/src/generated/meta.json` | dates, run settings, sources (Observed / Model estimate / Simulated), limits, ML details |
| `cells.json` | one row per H3 hex (res 8): forecast depth P5–P95, decline, confidence, priority, value of information |
| `stations.json` | every station (DWLR and manual), with year-on-year change, trend and cluster |
| `clusters.json` | aquifer behaviour clusters and their typical year |
| `rainfall.json` | IMD 2026 rain vs normal, per district and month |
| `coverage.json`, `crosscheck.json` | stations reporting per month; manual vs telemetry comparison |
| `backtest.json` | scores of every model on held-out months, the final choice and why |
| `communities.json`, `borewells.json`, `divisions.json`, `alerts.json` | the simulated communities, their borewells, tanker demand per division, alerts |
| `pipeline/RESULTS.md` | the plain-language results report |
| `pipeline/artifacts/community_members.npz` | ensemble members for the API's what-if engine |

Settings live in `config.py`: data as of **28 Nov 2026**, forecast to **30 Jun 2027**, 200 ensemble members, H3 resolution 8, the core-city box from `region_definition.json`.

## What is real and what is simulated

* **Observed (real):** CGWB DWLR telemetry (monthly, 2021–2025, mostly 2024–25), CGWB manual wells (2021–Aug 2023), IMD district rainfall (19 Aug–27 Nov 2026), Groundwater Year Book 2024–25.
* **Model estimate:** every forecast, range, probability, confidence, priority and cluster. They are computed from the observed data.
* **Simulated:** the 10 communities (including Green Meadows, Kondapur), their borewells and tanks, tanker bookings by division, and hex population. They are generated with seed 42 and labelled *Simulated* everywhere in the app.

Manual wells are **not mixed** into the model. Where a manual well and a telemetry station are within 500 m, their readings differ by a median of about 8.5 m (different wells and depths), so manual wells are kept for context and the cross-check only.

## Methods, in plain words

### 1. Stations (`stations.py`)
A station is used if it has at least 12 months of telemetry. For each one we estimate:
* its **average depth**;
* its **typical year**: how much deeper or shallower than average it is in each calendar month. Months without data borrow the median pattern of all stations;
* its **trend**: the Theil–Sen slope (the median of the slopes between every pair of months), which ignores outliers. It is clipped to ±0.4 m/month, and resampling the months 200 times gives a range for it;
* its **noise**: how far readings scatter around the pattern (sigma), and how much one month's surprise carries into the next (AR(1) rho).

### 2. Rainfall (`rainfall.py`)
From IMD: the share of normal rain that fell, overall (**r = 0.42** in 2026) and per district. The months with only some days reported are flagged as partial. The Year Book gives 2024's ratio (1.19). Other years are treated as normal, with wider uncertainty because we do not know their rain.

### 3. Statistical forecast (`stat_forecast.py`)
For each station, 200 possible futures. Each one is the station's typical year, plus its trend (a value drawn from its range), plus correlated noise. The monsoon's recharge is scaled by the rainfall ratio, so a failed monsoon means the water table recovers less and starts the dry season deeper. Each future also gets a year-to-year offset, sized from how differently stations behaved from one year to the next (about 3.5–3.7 m) and growing over the first six months. Depth never goes below 0.1 m.

### 4. Machine-learning forecast (`ml_forecast.py`)
A gradient-boosted model (scikit-learn `HistGradientBoostingRegressor` with quantile loss) predicts **next month's change** at the 10th, 50th and 90th percentile. Its inputs are the last three levels and the level a year ago, the time of year, the station's mean and trend, its location, how long it has been recording, the rainfall ratio and the station's typical change for that month. Settings are chosen with 5-fold **GroupKFold by station**, so a station is never in both training and validation. It forecasts one month at a time and feeds each answer back in. **Permutation importance** shows which inputs matter: the error grows most when the typical seasonal change is shuffled.

### 5. Backtest (`backtest.py`)
Every model is trained only on data up to **June 2025** and asked to forecast **July–December 2025**, which it has not seen. We compare:
* *persistence*: the last reading stays the same;
* *seasonal naive*: the same month last year;
* the statistical ensemble, the ML model, and a blend of the two.

The scores are MAE and RMSE (in metres), skill (1 − RMSE ÷ persistence RMSE) and 90% coverage (the share of actual values inside the model's stated 90% range). **The final model is the one with the lowest MAE whose coverage is between 80% and 95%.** Seasonal naive has a lower point error, but it gives no range, so it cannot be the final model. We report that openly. Borewell failure is **not scored**, because there are no recorded failures to check it against.

### 6. Clusters (`clusters.py`)
KMeans on each station's typical-year shape (scaled by its swing), the size of the swing, its trend and its noise, after standardising and capping outliers. k is tried from 3 to 5 and the best silhouette score wins. Each cluster is named from its features (e.g. "Highly variable", "Recovering", "Stable").

### 7. Hexes (`hexes.py`, `hex_build.py`)
The core city is covered with H3 resolution-8 hexes (~0.74 km² each). Each hex's future depth, member by member, is an inverse-distance-weighted average (power 2) of the 4 nearest stations within 5 km. From those 200 futures:
* **depth P5–P95** and the **monthly decline** to April;
* **confidence (CI)**: high when stations are close and agree, `exp(−distance/3 km) ÷ (1 + spread/10)`, scaled 0–1. Bands: High ≥ 0.6, Medium ≥ 0.35, otherwise Low;
* **priority (PRI, 0–100)**: how deep the water gets and how fast it falls, how many people live there (simulated), and the chance it deepens by ≥ 2 m by April;
* **value of information**: PRI × (1 − CI), the best places to add a monitoring well.

### 8. Borewell risk (`risk.py`)
A borewell **fails when the depth to water plus its pumping drawdown comes within 1 m of the pump intake**. Each running neighbour adds 35% of its own drawdown unless pumps are staggered. Applied to each of the 200 futures of the community's hex, this gives:
* the **chance of failing before 15 Jun 2027** (just before the monsoon);
* the **failure window** (25th–75th percentile of the failure day);
* **days of water** left in the tank (85% supply reliability);
* the **order-by date** for tankers: two days before the 10th-percentile day the tank runs dry.

What-ifs (staggering pumps, cutting demand 0–40%, recharge pits, tankers) are precomputed on a grid and served by the API.

### 9. Simulated communities and tankers (`simulated.py`, `procurement.py`)
Ten communities, with Green Meadows (Kondapur) as the main example: three borewells, and Borewell 2 is the shallowest. Tanker bookings per division are generated and scaled to 5,000–8,000 a day citywide, rising when the division's water table falls. Procurement uses the newsvendor rule, which orders enough capacity to meet demand at the chosen risk level when shortage costs more than idle tankers. It is the same formula as `app/web/src/lib/procurement.ts`.

## Checks run at the end
Every depth is between 0 and 120 m. Percentiles are in order (P5 ≤ P50 ≤ P95). Every probability is in [0, 1]. Every failure date is inside the forecast horizon. No value is NaN. If any check fails, the run stops with an error.

## Limits
* Telemetry ends in Dec 2025, so all of 2026 is forecast, not measured.
* Rainfall is known only from 19 Aug to 27 Nov 2026.
* Some telemetry wells plateau when the water falls below the sensor. Those readings are a lower bound on depth.
* Failure probabilities come from physics and assumed pump depths, not from observed failures.
* Communities, borewells, bookings and population are simulated.
