# NGDT Hyderabad: website

Front end for the Neighbourhood Groundwater Digital Twin. It runs on mock data shaped exactly like the pipeline's contract files, so it works before the models are ready.

## Run it

```bash
cd app/web
npm install      # first time only
npm run dev      # opens http://localhost:5173
```

`npm run build` makes a production build in `dist/` (deploy to Vercel or Netlify as a static site).

## Pages

| Role | Path | What it shows |
|---|---|---|
| Sign in | `/` | Crisis numbers and the five role cards |
| How it works | `/how` | Pipeline, terms on screen, who it serves (good for the pitch) |
| Residents / RWA | `/rwa` | Days of water left, order-by date, borewell risk, actions, fan chart, alerts |
| | `/rwa/what-if` | Scenario sliders: stagger pumps, cut demand, recharge pits, tankers |
| | `/rwa/log` | Three-click borewell report, plan, pump hours |
| Water Board | `/board` | City hex map (priority, depth, decline, confidence), ranked list, weights |
| | `/board/tankers` | Division demand vs capacity, fleet move suggestion |
| | `/board/alerts` | Open alerts, publish an advisory |
| Tanker operator | `/tanker` | Division demand forecast, price bands |
| Researcher | `/research`, `/research/model`, `/research/data` | Value-of-information map, backtest and model card, data sources |
| Admin | `/admin` | Jobs, filter health, system alerts |

## Where the data comes from

`src/data/` holds the mock generators:

- `city.ts`: about 900 H3 res-8 hexes across GHMC with depth to water, decline, Confidence Index and Action Priority Index (Kondapur hex pinned to the spec §12 values: PRI 71, rank 6, likely 3rd–11th).
- `community.ts`: Green Meadows GM-014 (spec §12), its borewells, bundles A/B/C, the fan chart, the storage simulation and the what-if model.
- `operations.ts`: tanker forecasts by division, alerts, backtest scores, data sources, jobs.

To connect the real pipeline, replace these with `fetch('/api/v1/...')` calls that return the same shapes (see `src/data/types.ts`).

## Stack

React 18 + TypeScript (Vite), Tailwind CSS, MapLibre GL (OpenFreeMap tiles, plain background if offline), h3-js, ECharts, lucide icons.
