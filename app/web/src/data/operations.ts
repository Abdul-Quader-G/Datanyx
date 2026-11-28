import type { Alert, DivisionForecast } from './types'
import { DIVISIONS } from './city'
import { addDays } from './community'
import { hashString, mulberry32, normal, round } from './rng'

const BASE: Record<string, number> = {
  'Serilingampally': 1650, 'Gachibowli–Madhapur': 1500, 'Kukatpally': 1250, 'Jubilee Hills': 1050,
  'Banjara Hills': 210, 'Secunderabad': 190, 'Uppal': 170, 'LB Nagar': 160, 'Charminar': 120, 'Mehdipatnam': 200,
}

function buildDivision(name: string, west: boolean): DivisionForecast {
  const r = mulberry32(hashString(name))
  const base = BASE[name]
  const growth = west ? 0.0055 : 0.0025
  const weekday = (i: number) => (i % 7 === 6 ? 0.88 : i % 7 === 5 ? 0.95 : 1.02)
  const history: { date: string; bookings: number }[] = []
  for (let i = -56; i < 0; i++) {
    const v = base * Math.exp(growth * i) * weekday(i + 700) * (1 + 0.05 * normal(r))
    history.push({ date: addDays('2027-03-08', i), bookings: Math.round(v) })
  }
  // Recent surge in Kukatpally: drives the anomaly flag (§6.8)
  if (name === 'Kukatpally') for (let i = 51; i < 56; i++) history[i].bookings = Math.round(history[i].bookings * 1.22)
  const sortedHist = history.map((h) => h.bookings).sort((a, b) => a - b)
  const capacity = Math.round(sortedHist[Math.floor(sortedHist.length * 0.9)] * (west ? 1.0 : 1.18))
  const forecast: { date: string; p10: number; p50: number; p90: number }[] = []
  for (let d = 0; d < 28; d++) {
    const p50 = base * Math.exp(growth * d) * weekday(d + 700) * (name === 'Kukatpally' ? 1.12 : 1)
    const w = 0.06 + 0.012 * Math.sqrt(d + 1) * 3
    forecast.push({ date: addDays('2027-03-08', d), p10: Math.round(p50 * (1 - w)), p50: Math.round(p50), p90: Math.round(p50 * (1 + w)) })
  }
  const gap = forecast.slice(0, 3).reduce((s, f) => s + (f.p50 - capacity), 0)
  return {
    division: name,
    share_west: west,
    capacity,
    history,
    forecast,
    anomaly: name === 'Kukatpally',
    gap_72h: Math.round(gap),
    p_gap: gap > 0 ? round(Math.min(0.9, 0.55 + gap / (capacity * 3)), 2) : round(Math.max(0.05, 0.3 + gap / (capacity * 2)), 2),
    price_band: west ? { kl5: [500, 850], kl10: [1000, 1600] } : { kl5: [500, 700], kl10: [1000, 1300] },
  }
}

export const DIVISION_FORECASTS: DivisionForecast[] = DIVISIONS.map((d) => buildDivision(d.name, d.west))
const SLP = DIVISION_FORECASTS.find((d) => d.division === 'Serilingampally')!

export const ALERTS: Alert[] = [
  { id: 'a1', level: 'Act', rule: 'Order tankers now', scope: 'Green Meadows · GM-014', title: 'Order a tanker by Thu 12 Mar', body: 'Tank likely empty in 4–6 days. Suggested: book 2 × 10 kL now; stagger borewell pumps 2 and 3.', confidence: 'Medium', opened_at: '2027-03-08T07:05:00+05:30', audience: ['rwa'] },
  { id: 'a2', level: 'Act', rule: 'Tank may run empty', scope: 'Green Meadows · GM-014', title: '41% chance the tank runs dry within 7 days', body: 'Borewells and municipal supply cover about 42 kL of the 59.5 kL used each day.', confidence: 'Medium', opened_at: '2027-03-08T07:05:00+05:30', audience: ['rwa'] },
  { id: 'a3', level: 'Warning', rule: 'Borewell failure risk', scope: 'Borewell 2 · GM-014', title: 'Borewell 2 may fail before the monsoon (62%)', body: 'Most likely in 21–74 days. Staggering pumps 2 and 3 adds a median 11 days.', confidence: 'Medium', opened_at: '2027-03-06T07:04:00+05:30', audience: ['rwa'] },
  { id: 'a4', level: 'Warning', rule: 'Tanker capacity gap', scope: 'Serilingampally division', title: 'Bookings may exceed delivery capacity in the next 72 hours', body: `Forecast shortfall of about ${SLP.gap_72h} bookings over 3 days (probability ${SLP.p_gap}). Consider moving fleet from Banjara Hills and Secunderabad.`, opened_at: '2027-03-08T07:06:00+05:30', audience: ['board', 'tanker'] },
  { id: 'a5', level: 'Warning', rule: 'Rapid decline', scope: '6 hexes in Golconda–Tolichowki', title: 'Water table falling faster than 1 m a month', body: '30-day decline P50 1.4 m/month (P10 0.9). Check commercial extraction and filling points nearby.', confidence: 'Low', opened_at: '2027-03-07T07:05:00+05:30', audience: ['board'] },
  { id: 'a6', level: 'Watch', rule: 'Tanker demand anomaly', scope: 'Kukatpally division', title: 'Bookings unusually high for 3 of the last 5 days', body: 'Robust z-score above 2. Often an early sign of borewells failing in the division.', opened_at: '2027-03-07T07:06:00+05:30', audience: ['board', 'tanker'] },
  { id: 'a7', level: 'Watch', rule: 'New priority hotspot', scope: 'Kondapur hex', title: 'Kondapur hex entered the city top 10', body: 'Rank 6 (likely 3rd–11th), PRI 71. Flagged for tanker pre-positioning in April.', confidence: 'Medium', opened_at: '2027-03-08T07:07:00+05:30', audience: ['board'] },
  { id: 'a8', level: 'System', rule: 'Data gap', scope: 'DWLR-JBH', title: 'Jubilee Hills recorder silent for 52 hours', body: 'Confidence in 9 nearby hexes dropped from High to Medium until data resumes.', opened_at: '2027-03-08T06:00:00+05:30', audience: ['admin'] },
]

export const DATA_AS_OF: Record<string, string> = {
  'DWLR telemetry': '2027-03-08T06:00:00+05:30',
  'Community logs': '2027-03-07T19:40:00+05:30',
  'Rainfall (CHIRPS / IMD)': '2027-03-07T05:30:00+05:30',
  'Weather forecast (Open-Meteo)': '2027-03-08T05:45:00+05:30',
  'Tanker bookings (HMWSSB)': '2027-03-08T06:00:00+05:30',
  'Periodic wells (CGWB)': '2027-01-31T00:00:00+05:30',
}

export const BACKTEST = [
  { metric: 'Depth-to-water skill vs persistence (4-week lead)', value: '0.27', target: '≥ 0.20', pass: true },
  { metric: '90% prediction-interval coverage', value: '88%', target: '85–95%', pass: true },
  { metric: 'Failure Brier skill score', value: '0.18', target: '> 0.15', pass: true },
  { metric: 'Failure expected calibration error', value: '0.04', target: '≤ 0.05', pass: true },
  { metric: 'Failure AUROC (hex held out)', value: 'Not scored', target: '≥ 0.75', pass: false, note: '38 positive labels (< 200): physics-only model in use, failure outputs capped at Low confidence' },
  { metric: 'Daily city cycle runtime', value: '1 min 48 s', target: '< 3 min', pass: true },
]

export const SOURCES = [
  { name: 'Rainfall history 1990–2026', source: 'CHIRPS, IMD gridded (imdlib)', kind: 'Real' },
  { name: '10-day rainfall forecast', source: 'Open-Meteo (ECMWF / GFS)', kind: 'Real' },
  { name: 'Elevation, land cover, population', source: 'Copernicus DEM, ESA WorldCover, WorldPop', kind: 'Real' },
  { name: 'Regional well panel', source: 'CGWB / India-WRIS (Kaggle copy for convenience)', kind: 'Real' },
  { name: 'DWLR and sensor-kit levels in the pilot', source: 'Generated from the spec priors', kind: 'Synthetic' },
  { name: 'Borewell registry (≈ 600 wells)', source: 'Generated from the spec priors', kind: 'Synthetic' },
  { name: 'Communities and tank sizes', source: 'Generated; Green Meadows from spec §12', kind: 'Synthetic' },
  { name: 'Tanker bookings by division', source: 'Generated, scaled to 6,000–7,000 a day (Oct 2026)', kind: 'Synthetic' },
]

export const JOBS = [
  { job: 'ingest_rain', schedule: 'Daily 05:30', last: '05:31', status: 'ok' },
  { job: 'ingest_forecast', schedule: 'Daily 05:45', last: '05:46', status: 'ok' },
  { job: 'ingest_gw', schedule: 'Every 6 h', last: '06:02', status: 'warn', note: 'DWLR-JBH silent 52 h' },
  { job: 'ingest_tanker', schedule: 'Daily 06:00', last: '06:01', status: 'ok' },
  { job: 'twin_cycle', schedule: 'Daily 07:00', last: '07:01 (1 min 48 s)', status: 'ok' },
  { job: 'failure_cwrs', schedule: 'After twin_cycle', last: '07:03', status: 'ok' },
  { job: 'indices', schedule: 'After failure_cwrs', last: '07:04', status: 'ok' },
  { job: 'alerts', schedule: 'Hourly', last: '07:05', status: 'ok' },
  { job: 'scenario_library', schedule: 'Daily 02:00', last: '02:14', status: 'ok' },
]
