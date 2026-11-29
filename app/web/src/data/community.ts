import borewellsJson from '../generated/borewells.json'
import communitiesJson from '../generated/communities.json'
import { AS_OF, META } from './city'
import type { Borewell, Bundle, ForecastPoint, GeneratedBorewell, GeneratedCommunity, Resilience } from './types'

/*
 * Communities (SIMULATED) on the REAL hex forecast, from the pipeline. Every community-specific export takes an
 * optional community id; the plain constants (COMMUNITY, RESILIENCE, BOREWELLS, BUNDLES) are Green Meadows, the
 * worked example. The what-if grid was computed by the same model the API runs (pipeline/risk.py).
 */

export const COMMUNITIES = communitiesJson as unknown as GeneratedCommunity[]
const ALL_WELLS = borewellsJson as unknown as GeneratedBorewell[]
export const HERO_ID = COMMUNITIES.find((c) => c.hero)!.id
const byId = new Map(COMMUNITIES.map((c) => [c.id, c]))
export const getCommunity = (id: string = HERO_ID) => byId.get(id) ?? byId.get(HERO_ID)!

export const communityInfo = (id?: string) => {
  const c = getCommunity(id)
  return { id: c.id, name: c.name, locality: c.locality, flats: c.flats, residents: c.residents, lpcd: c.lpcd, sump_kl: c.sump_kl, overhead_kl: c.overhead_kl, municipal: c.municipal, hex: c.hex }
}
export const resilienceOf = (id?: string): Resilience => getCommunity(id).resilience
export const borewellsOf = (id?: string): Borewell[] => ALL_WELLS.filter((w) => w.community_id === getCommunity(id).id)
export const bundlesOf = (id?: string): Bundle[] => getCommunity(id).bundles
/** The community whose hex this is, if any (for the map panel). */
export const communityAtHex = (h3: string) => COMMUNITIES.find((c) => c.hex === h3)

export const COMMUNITY = communityInfo()
export const RESILIENCE: Resilience = resilienceOf()
export const BOREWELLS: Borewell[] = borewellsOf()
export const BUNDLES: Bundle[] = bundlesOf()

// Local-date arithmetic. toISOString() would convert to UTC and shift dates back a day in IST.
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export { addDays }
const daysBetween = (a: string, b: string) => Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000)

/** Days from today to the median monsoon onset and to the end of the forecast. */
export const ONSET_DAY = daysBetween(AS_OF, META.monsoon_onset)
export const HORIZON_DAY = daysBetween(AS_OF, META.horizon_end)
export const PREMONSOON_DAY = daysBetween(AS_OF, META.premonsoon_cutoff)

/** Depth-to-water history and daily forecast for a community's hex. Depth in m below ground.
 * History: observed (inverse-distance blend of nearby DWLR readings) where readings exist, else the model. */
export function buildFanChart(narrowed = false, id?: string): { history: { date: string; obs: number | null; p50: number }[]; forecast: ForecastPoint[] } {
  const f = getCommunity(id).fan
  const history = f.history.p50.map((p50, i) => ({ date: addDays(f.history.start, i), obs: f.history.obs[i], p50 }))
  // A new borewell report narrows the range a little (it adds an observation near the community).
  const s = narrowed ? 0.85 : 1
  const shrink = (v: number, m: number) => Math.round((m + (v - m) * s) * 100) / 100
  const forecast = f.forecast.p50.map((p50, i) => ({
    date: addDays(f.forecast.start, i),
    p05: shrink(f.forecast.p05[i], p50), p25: shrink(f.forecast.p25[i], p50), p50, p75: shrink(f.forecast.p75[i], p50), p95: shrink(f.forecast.p95[i], p50),
  }))
  return { history, forecast }
}

/* ---------- what-if (grid lookup; the API computes the same thing live) ---------- */
export interface WhatIfInput { stagger: boolean; demandCut: number; pits: number; tankers: boolean }
export interface WhatIfResult {
  days_p10: number; days_p50: number; days_p90: number
  bw2_win_p50: number; bw2_premonsoon: number
  dwc_p50: number; net_draw: number
  cost_inr: number; recharge_kl_next_monsoon: number; p_gain_14: number
  /** 14-day tank series (kL) with the change applied */
  series?: { p10: number[]; p50: number[]; p90: number[] }
  /** The borewell the "extra days" refer to (the first to fail without action) */
  first_failing_well?: string
}

// Same constants as pipeline/risk.py
const COST_PER_FLAT_FULL_CUT = 5833
const PIT_COST = 30000
const TANKER_COST = 2400
const PIT_ROOF_M2 = 270
const RUNOFF = 0.8

/** Name of the borewell that fails first without action (what "extra days" are measured on). */
export const firstFailingWell = (id?: string) => {
  const wells = borewellsOf(id)
  const fin = (w: Borewell) => w.win_p50 ?? Infinity
  return [...wells].sort((a, b) => fin(a) - fin(b))[0]?.name ?? 'the first borewell'
}

export function runWhatIf(x: WhatIfInput, id?: string): WhatIfResult {
  const c = getCommunity(id)
  const cut = Math.min(0.4, Math.max(0, Math.round(x.demandCut / 0.05) * 0.05))
  const g = c.whatif[`${x.stagger ? 1 : 0}|${cut.toFixed(2)}|${x.tankers ? 1 : 0}`]
  return {
    days_p10: g.days_p10, days_p50: g.days_p50, days_p90: g.days_p90,
    bw2_win_p50: g.bw2_win_p50, bw2_premonsoon: g.bw2_premonsoon,
    dwc_p50: g.dwc_p50, net_draw: g.net_draw, p_gain_14: g.p_gain_14,
    cost_inr: Math.round(cut * c.flats * COST_PER_FLAT_FULL_CUT + x.pits * PIT_COST + (x.tankers ? TANKER_COST : 0)),
    recharge_kl_next_monsoon: Math.round(x.pits * PIT_ROOF_M2 * c.normal_monsoon_m * RUNOFF),
    series: g.series,
    first_failing_well: firstFailingWell(c.id),
  }
}

/** Storage over the next 14 days (kL). Without arguments: today's plan. With a net draw (from a what-if), the
 * matching model series; with tankers, the series with 2 × 10 kL deliveries. */
export function buildStorage(netDraw?: number, withTankers = false, id?: string) {
  const c = getCommunity(id)
  let s = c.storage_base
  if (netDraw !== undefined || withTankers) {
    const target = netDraw ?? c.net_draw
    const cands = Object.entries(c.whatif).filter(([k]) => k.endsWith(withTankers ? '|1' : '|0'))
    s = cands.reduce((best, [, v]) => (Math.abs(v.net_draw - target) < Math.abs(best.net_draw - target) ? v : best), cands[0][1]).series
  }
  return s.p50.map((p50, d) => ({ date: addDays(AS_OF, d), p10: s.p10[d], p50, p90: s.p90[d] }))
}
