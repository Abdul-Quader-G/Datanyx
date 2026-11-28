# NGDT Hyderabad: website

Front end for the Neighbourhood Groundwater Digital Twin. It runs on mock data shaped exactly like the pipeline's contract files, so it works before the models are ready. Every synthetic or illustrative figure is labelled on screen.

## Run it

```bash
cd app/web
npm install      # first time only
npm run dev      # http://localhost:5173
```

`npm run build` makes a production build in `dist/` (deploy to Vercel or Netlify as a static site).

## Pages

Shared by every role: **Overview** (`/overview`), **3D Aquifer Simulation** (`/simulation`, Three.js; residents, board and researchers), **Groundwater Intelligence** map (`/map`, `?h3=<cell>` opens a hex), **Alerts & Notifications** (`/alerts`), **Settings** (`/settings`), **How it works** (`/how`).

| Role | Path | What it shows |
|---|---|---|
| Residents / RWA | `/rwa` | Community Resilience: days of water cover, tank-empty probability, order-by date, borewell summary, recommended bundles, forecast fan chart, alerts |
| | `/rwa/borewells` | Borewell Monitoring: BW1–BW3 cards, failure chart, 3-step Log Status, reports, plan, pump hours |
| | `/rwa/what-if` | Scenario Simulator: stagger pumps, cut demand, recharge pits, tankers |
| Water Board | `/board` | Action Priorities: KPIs, priority map + hex panel, filterable ranked table with recommended action, weights, CSV export |
| | `/board/tankers` | Tanker Intelligence: division demand vs capacity, fleet moves |
| Tanker operator | `/tanker` | Tanker Intelligence: P10/P50/P90 demand, next-week table, price bands |
| Researcher | `/research`, `/research/model`, `/research/data` | Evidence-gap map and confidence diagnostics, backtest and model card, data provenance |
| Admin | `/admin`, `/admin/users` | System health, pipeline jobs, activity; users and role permissions |

Opening a role path directly (for example `/rwa`) signs in as that role, which is handy during a demo.

## Design system

- Tokens live in `tailwind.config.js` (colours, type scale, radius, shadows, motion) and `src/index.css`.
- Reusable components are in `src/components/ui.tsx` (Button, Card, PageHeader, Badge, ConfidenceBadge, RiskBadge, DataKind, Fresh, Kpi, RangeBar, Segmented, Switch, Modal, Toast, Skeleton, EmptyState, Details, table classes).
- Charts (ECharts) are in `src/components/charts.tsx`. The map (MapLibre GL + h3-js) is in `src/components/HexMap.tsx`, and the hex detail panel is in `HexPanel.tsx`.
- Confidence is always shown as a meter plus a word, and on the map as solid (High), hatched (Medium) or faded (Low), never colour alone.

## Where the data comes from

`src/data/` holds the mock generators:

- `city.ts`: about 900 H3 res-8 hexes across GHMC, with depth (P5–P95), decline, Confidence Index and Action Priority Index. The Kondapur hex is pinned to the spec §12 values (PRI 71, rank 6, likely 3rd–11th).
- `community.ts`: Green Meadows GM-014 (spec §12), its borewells, bundles A/B/C, the fan chart, storage simulation and what-if model.
- `operations.ts`: tanker forecasts by division, alerts, backtest scores, data sources, jobs.

To connect the real pipeline, replace these with `fetch('/api/v1/...')` calls that return the same shapes (see `src/data/types.ts`).

## Stack

React 18 + TypeScript (Vite), Tailwind CSS, Three.js (3D simulation), MapLibre GL (OpenFreeMap tiles, plain background if offline), h3-js, ECharts, lucide icons, Inter.
