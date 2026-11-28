import type { Borewell, Bundle, ForecastPoint, Resilience } from './types'
import { clamp, round } from './rng'

// Green Meadows (GM-014), Kondapur: the spec's worked example (§12). Illustrative figures.
export const COMMUNITY = {
  id: 'GM-014',
  name: 'Green Meadows',
  locality: 'Kondapur',
  flats: 120,
  residents: 420,
  lpcd: 135,
  sump_kl: 150,
  overhead_kl: 30,
  municipal: '2 days a week, about 40 kL per supply day',
}

export const RESILIENCE: Resilience = {
  community_id: 'GM-014',
  dwc_days: { p10: 3.9, p50: 5.2, p90: 7.1 },
  p_empty: { d7: 0.41, d14: 0.78, d30: 0.97 },
  order_by: '2027-03-12',
  unserved_kl_14d: 96,
  confidence: 'Medium',
  storage_kl: 90,
  capacity_kl: 180,
  demand_kl_day: 59.5,
  borewell_kl_day: 31,
  municipal_kl_day: 11.4,
}

export const BOREWELLS: Borewell[] = [
  {
    id: 'BW2', name: 'Borewell 2', intake_m: 46, total_depth_m: 58, yield_lpm: 38, age_years: 14, status: 'ok',
    available_column_m: 3.5, peak_drawdown_m: 4.5, p30: 0.24, p60: 0.47, p90: 0.6, p_premonsoon: 0.62,
    win_p10: 21, win_p50: 41, win_p90: 74, intake_estimated: false,
    drivers: ['Pump sits only 0.5 m above the minimum submergence', 'Borewell 3 runs at the same time, 70 m away (adds most of the 4.5 m drawdown)', 'Area water table falling 1.2 m a month'],
  },
  {
    id: 'BW3', name: 'Borewell 3', intake_m: 60, total_depth_m: 85, yield_lpm: 52, age_years: 6, status: 'ok',
    available_column_m: 16.2, peak_drawdown_m: 5.8, p30: 0.03, p60: 0.07, p90: 0.14, p_premonsoon: 0.23,
    win_p10: 63, win_p50: 118, win_p90: null, intake_estimated: false,
    drivers: ['Healthy margin today, shrinking about 1.2 m a month', 'Interference from Borewell 2'],
  },
  {
    id: 'BW1', name: 'Borewell 1', intake_m: 120, total_depth_m: 150, yield_lpm: 44, age_years: 3, status: 'ok',
    available_column_m: 78.1, peak_drawdown_m: 3.9, p30: 0.01, p60: 0.02, p90: 0.04, p_premonsoon: 0.08,
    win_p10: null, win_p50: null, win_p90: null, intake_estimated: true,
    drivers: ['Deep intake, well below the forecast water table', 'Pump depth estimated from total depth (widens the range)'],
  },
]

export const BUNDLES: Bundle[] = [
  { id: 'A', title: 'Stagger pumps 2 and 3', detail: 'Run Borewell 2 at 06:00–09:00 and Borewell 3 at 17:00–20:00. Same daily volume, less drawdown.', cost_inr: 0, days_p10: 4, days_p50: 11, days_p90: 18, season: 'Immediate', confidence: 'Medium' },
  { id: 'B', title: 'Stagger + cut demand 20%', detail: 'Bundle A plus tap aerators and dual-flush retrofits across 120 flats.', cost_inr: 140000, days_p10: 9, days_p50: 19, days_p90: 28, season: 'Immediate', confidence: 'Medium' },
  { id: 'C', title: 'Three recharge pits', detail: 'Pits fed by 800 m² of roof. Adds water to the aquifer when it rains, not before.', cost_inr: 90000, days_p10: 0, days_p50: 0, days_p90: 0, season: 'Next monsoon', confidence: 'Low' },
]

// Local-date arithmetic. toISOString() would convert to UTC and shift dates back a day in IST.
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export { addDays }

/** Depth-to-water history (analysis) and 182-day forecast for the community's hex. Depth in m below ground. */
export function buildFanChart(narrowed = false): { history: { date: string; obs: number | null; p50: number }[]; forecast: ForecastPoint[] } {
  const start = '2026-12-08'
  const history: { date: string; obs: number | null; p50: number }[] = []
  for (let i = 0; i <= 90; i++) {
    const t = i - 90 // days relative to today
    const p50 = 38 + (1.15 * t) / 30 + 0.15 * Math.sin(i / 6)
    const obs = i % 7 === 3 ? round(p50 + 0.35 * Math.sin(i * 1.7), 2) : null
    history.push({ date: addDays(start, i), obs, p50: round(p50, 2) })
  }
  const forecast: ForecastPoint[] = []
  const onset = 92 // median monsoon onset ≈ 8 June
  const z = { p05: -1.645, p25: -0.674, p75: 0.674, p95: 1.645 }
  const shrink = narrowed ? 0.78 : 1
  for (let d = 0; d <= 182; d++) {
    let p50: number
    if (d <= onset) p50 = 38 + (1.2 * d) / 30
    else {
      const peak = 38 + (1.2 * onset) / 30
      const k = d - onset
      p50 = peak - 0.004 * k * k * (k < 45 ? 1 : 0) - (k >= 45 ? 0.004 * 45 * 45 + 0.12 * (k - 45) : 0)
    }
    const base = (0.5 + 0.42 * Math.sqrt(d / 7)) * shrink
    const monsoonSpread = d > 75 ? Math.min(3.2, (d - 75) * 0.05) : 0
    const sd = base + monsoonSpread
    const q = (zz: number) => round(p50 + zz * sd * (zz < 0 && d > onset ? 1.25 : 1), 2)
    forecast.push({ date: addDays('2027-03-08', d), p05: q(z.p05), p25: q(z.p25), p50: round(p50, 2), p75: q(z.p75), p95: q(z.p95) })
  }
  return { history, forecast }
}

/** Storage over the next 14 days (kL), with and without booking tankers by the order-by date. */
export function buildStorage(netDraw = 17.1, withTankers = false) {
  const rows: { date: string; p10: number; p50: number; p90: number }[] = []
  for (let d = 0; d <= 14; d++) {
    let p50 = 90 - netDraw * d
    let p10 = 90 - netDraw * 1.32 * d
    let p90 = 90 - netDraw * 0.74 * d
    if (withTankers && d >= 4) {
      // 2 × 10 kL tankers ordered on 12 Mar (day 4), P90 lead time 3.5 days; repeat order every 2 days
      const deliveries = 1 + Math.floor((d - 4) / 2)
      p50 += 20 * deliveries
      p10 += 20 * Math.max(0, deliveries - 1)
      p90 += 20 * deliveries
    }
    rows.push({ date: addDays('2027-03-08', d), p10: clamp(round(p10), 0, 180), p50: clamp(round(p50), 0, 180), p90: clamp(round(p90), 0, 180) })
  }
  return rows
}

export interface WhatIfInput { stagger: boolean; demandCut: number; pits: number; tankers: boolean }
export interface WhatIfResult {
  days_p10: number; days_p50: number; days_p90: number
  bw2_win_p50: number; bw2_premonsoon: number
  dwc_p50: number; net_draw: number
  cost_inr: number; recharge_kl_next_monsoon: number; p_gain_14: number
}

/** Fast approximation of the scenario engine (§6.9) for the sliders, calibrated to bundles A and B in §12.3. */
export function runWhatIf(x: WhatIfInput): WhatIfResult {
  const stagger = x.stagger ? 11 : 0
  const demand = x.demandCut * (x.stagger ? 40 : 34)
  const gain = stagger + demand
  const net = Math.max(RESILIENCE.demand_kl_day * (1 - x.demandCut) - RESILIENCE.borewell_kl_day * (x.stagger ? 1.04 : 1) - RESILIENCE.municipal_kl_day, 1)
  const storage = RESILIENCE.storage_kl + (x.tankers ? 20 : 0)
  return {
    days_p10: Math.round((x.stagger ? 4 : 0) + demand * 0.62),
    days_p50: Math.round(gain),
    days_p90: Math.round((x.stagger ? 18 : 0) + demand * 1.25),
    bw2_win_p50: 41 + Math.round(gain),
    bw2_premonsoon: clamp(round(0.62 - gain * 0.0165, 2), 0.05, 0.62),
    dwc_p50: round(storage / net, 1),
    net_draw: round(net, 1),
    cost_inr: Math.round(x.demandCut * 700000 + x.pits * 30000 + (x.tankers ? 2400 : 0)),
    recharge_kl_next_monsoon: Math.round(x.pits * 155),
    p_gain_14: clamp(round(1 / (1 + Math.exp(-(gain - 14) / 4)), 2), 0, 0.99),
  }
}
