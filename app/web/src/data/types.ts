// Shapes mirror the contract files in runs/latest/ (see NGDT_Team_Split.docx).
export type CiBand = 'High' | 'Medium' | 'Low'
export type Role = 'rwa' | 'board' | 'tanker' | 'research' | 'admin'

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
