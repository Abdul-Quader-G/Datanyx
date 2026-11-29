// Shapes mirror the pipeline's exports in src/generated/*.json (written by `python pipeline/run.py`).
export type CiBand = 'High' | 'Medium' | 'Low'
export type Role = 'rwa' | 'board' | 'research'

export interface RunMeta {
  run_id: string
  data_as_of: Record<string, string> // source -> ISO time
}

export interface Cell {
  h3: string
  locality: string
  division: string
  lat: number
  lng: number
  pilot: boolean
  pop: number
  dtw_p50: number // m below ground
  dtw_p05: number
  dtw_p10: number
  dtw_p90: number
  dtw_p95: number
  decline_p50: number // m per month (positive = falling water table)
  decline_p10: number
  decline_p90: number
  annual_change: number // m deeper than a year ago
  ci: number // 0..1
  ci_band: CiBand
  pri: number // 0..100
  rank_p10: number
  rank_p50: number
  rank_p90: number
  voi: number // PRI x (1 - CI), 0..100
  components: { H: number; E: number; U: number; V: number; A: number }
  nearest_obs_km: number
}

export interface ForecastPoint {
  date: string
  p05: number
  p25: number
  p50: number
  p75: number
  p95: number
}

export interface Borewell {
  id: string
  name: string
  intake_m: number
  total_depth_m: number
  yield_lpm: number
  age_years: number
  status: 'ok' | 'low' | 'dry'
  available_column_m: number
  peak_drawdown_m: number
  p30: number
  p60: number
  p90: number
  p_premonsoon: number
  win_p10: number | null // days; null = beyond 182
  win_p50: number | null
  win_p90: number | null
  drivers: string[]
  intake_estimated: boolean
}

export interface Resilience {
  community_id: string
  dwc_days: { p10: number; p50: number; p90: number }
  p_empty: { d7: number; d14: number; d30: number }
  order_by: string
  unserved_kl_14d: number
  confidence: CiBand
  storage_kl: number
  capacity_kl: number
  demand_kl_day: number
  borewell_kl_day: number
  municipal_kl_day: number
}

export interface Bundle {
  id: string
  title: string
  detail: string
  cost_inr: number
  days_p10: number
  days_p50: number
  days_p90: number
  season: 'Immediate' | 'Next rain event' | 'Next monsoon'
  confidence: CiBand
}

export interface Alert {
  id: string
  level: 'Act' | 'Warning' | 'Watch' | 'System'
  rule: string
  scope: string
  title: string
  body: string
  confidence?: CiBand
  opened_at: string
  audience: Role[]
  /** Resident alerts belong to one community */
  community_id?: string
}

export interface DivisionForecast {
  division: string
  share_west: boolean
  capacity: number
  history: { date: string; bookings: number }[]
  forecast: { date: string; p10: number; p50: number; p90: number }[]
  anomaly: boolean
  gap_72h: number
  p_gap: number
  price_band: { kl5: [number, number]; kl10: [number, number] }
}

/* ---------- Pipeline exports (src/generated) ---------- */
export type DataKindName = 'Observed' | 'Model estimate' | 'Simulated'

export interface Meta {
  as_of: string
  model_run: string
  horizon_end: string
  monsoon_onset: string
  premonsoon_cutoff: string
  generated_at: string
  seed: number
  n_members: number
  final_model: { key: string; name: string; reason: string }
  n_stations: number
  n_stations_core: number
  dwlr_months: [string, string]
  qc: { valid: number; total: number; pass_pct: number }
  interannual_sd_m: number
  monsoon_ratio_2026: number
  runtime_s?: number
  ml: { params: Record<string, number>; importance: { feature: string; importance: number }[]; features: string[] }
  sources: { name: string; period: string; kind: DataKindName; file: string; note?: string }[]
  limits: string[]
}

export interface Station {
  id: string
  name: string
  source: string
  kind: 'DWLR' | 'Periodic'
  lat: number
  lng: number
  in_core_grid: boolean
  median_depth_m: number
  first_time: string
  last_time: string
  n_valid: number
  modelled: boolean
  yoy_change_m?: number
  yoy_pairs?: number
  latest_depth_m?: number
  latest_month?: string
  nowcast?: { p10: number; p50: number; p90: number }
  slope_m_per_month?: number
  cluster?: number
}

export interface WhatIfCell {
  days_p10: number; days_p50: number; days_p90: number
  bw2_win_p50: number; bw2_premonsoon: number
  dwc_p50: number; net_draw: number; p_gain_14: number
  series: { p10: number[]; p50: number[]; p90: number[] }
}

export interface GeneratedCommunity {
  id: string
  name: string
  locality: string
  lat: number
  lng: number
  hex: string
  residents: number
  flats: number
  lpcd: number
  sump_kl: number
  overhead_kl: number
  capacity_kl: number
  storage_kl: number
  supply_days_per_week: number
  supply_kl_per_day_delivered: number
  municipal: string
  normal_monsoon_m: number
  hero: boolean
  resilience: Resilience
  bundles: Bundle[]
  whatif: Record<string, WhatIfCell>
  storage_base: { p10: number[]; p50: number[]; p90: number[] }
  net_draw: number
  fan: {
    history: { start: string; p50: number[]; obs: (number | null)[] }
    forecast: { start: string; p05: number[]; p25: number[]; p50: number[]; p75: number[]; p95: number[] }
  }
  hex_ci: number
  hex_decline: number
  hex_dtw: number
  seed: number
}

export interface GeneratedBorewell extends Borewell {
  community_id: string
  s0: number
  yield_kl_day: number
  win_p25: number | null
  win_p75: number | null
  model_status: 'Running' | 'At risk' | 'Dry'
}
