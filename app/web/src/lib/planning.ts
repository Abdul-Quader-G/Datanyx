import clustersJson from '../generated/clusters.json'
import rainfallJson from '../generated/rainfall.json'
import { CELLS, STATIONS } from '../data/city'
import type { Cell, Station } from '../data/types'

/*
 * Urban Planners: plain functions over the pipeline's exports.
 * - Rainfall headline: the worst month across IMD districts and the spread of departures (Observed).
 * - Station spread: each DWLR station's median same-month change, 2025 minus 2024 (positive = deeper) (Observed).
 * - Quadrants: priority (PRI) against confidence (CI) for every model hex, split at PRI 60 and CI 0.5 (Model estimate).
 * - Next wells: the hexes where a new monitoring well is worth most (value of information), with the distance to the
 *   nearest real station (great-circle distance).
 * Nothing here is hard-coded: every sentence is built from the numbers. No regional (e.g. west vs east) claim is made.
 */

export interface RainMonth { district: string; month: string; days: number; actual_mm: number; normal_mm: number; departure_pct: number; partial_month: boolean }
export interface Rainfall { ratio: number; per_district: { district: string; actual_mm: number; normal_mm: number; ratio: number }[]; months: RainMonth[]; covers: string; yearbook_2024_ratio: number }
export const RAINFALL = rainfallJson as unknown as Rainfall

export interface Cluster { id: number; name: string; n_stations: number; profile: number[]; months: string[]; slope_m_per_month: number; amplitude_m: number; sigma_m: number }
export const CLUSTERS = clustersJson as unknown as { k: number; silhouette: number; clusters: Cluster[]; labels: Record<string, number> }

const monthName = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'long' })
const title = (s: string) => s.toLowerCase().replace(/(^|[\s.])\w/g, (c) => c.toUpperCase())

/** The driest month (lowest median departure across districts) and its range of departures. */
export function rainfallHeadline(r: Rainfall = RAINFALL) {
  const byMonth = new Map<string, RainMonth[]>()
  r.months.forEach((m) => byMonth.set(m.month, [...(byMonth.get(m.month) ?? []), m]))
  const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
  const [worstMonth, rows] = [...byMonth.entries()].sort((a, b) => median(a[1].map((x) => x.departure_pct)) - median(b[1].map((x) => x.departure_pct)))[0]
  const deps = rows.map((x) => -x.departure_pct)
  const lo = Math.round(Math.min(...deps)), hi = Math.round(Math.max(...deps))
  const below = Math.round((1 - r.ratio) * 100)
  const failed = r.ratio < 0.6
  const ratios = r.per_district.map((d) => d.ratio)
  return {
    title: failed ? 'The monsoon failed' : r.ratio < 0.9 ? 'A weak monsoon' : 'A normal monsoon',
    sentence: `${lo >= 95 ? `${monthName(worstMonth)} was almost completely dry in all ${rows.length} districts.` : `${monthName(worstMonth)} rainfall was ${lo}–${hi}% below normal in all ${rows.length} districts.`} Across ${monthName(r.months[0].month)}–${monthName(r.months[r.months.length - 1].month)} 2026 only ${Math.round(r.ratio * 100)}% of the normal rain fell (${Math.round(Math.min(...ratios) * 100)}–${Math.round(Math.max(...ratios) * 100)}% by district), ${below}% below normal.`,
    worstMonth, lo, hi, ratio: r.ratio, partial: [...new Set(r.months.filter((m) => m.partial_month).map((m) => m.month))],
    districts: r.per_district.map((d) => ({ ...d, name: title(d.district) })),
  }
}

const quantile = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * q; const lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo) }

/** Year-on-year change across DWLR stations (median of same-calendar-month changes, 2025 minus 2024). */
export function stationSpread(stations: Station[] = STATIONS) {
  const s = stations.filter((x) => x.yoy_change_m != null)
  const ch = s.map((x) => x.yoy_change_m!)
  const deeper = s.filter((x) => x.yoy_change_m! > 0)
  const sorted = [...s].sort((a, b) => b.yoy_change_m! - a.yoy_change_m!)
  return {
    n: s.length,
    p10: quantile(ch, 0.1), p50: quantile(ch, 0.5), p90: quantile(ch, 0.9),
    shareDeeper: deeper.length / s.length,
    deepening: sorted.slice(0, 5),
    recovering: sorted.slice(-5).reverse(),
    stations: s,
  }
}

export type Quadrant = 'Act now' | 'Measure first' | 'Watch' | 'Low concern'
export const PRI_CUT = 60
export const CI_CUT = 0.5
export const quadrantOf = (c: Cell): Quadrant => (c.pri >= PRI_CUT ? (c.ci >= CI_CUT ? 'Act now' : 'Measure first') : (c.ci >= CI_CUT ? 'Low concern' : 'Watch'))

export function quadrants(cells: Cell[] = CELLS) {
  const out: Record<Quadrant, { hexes: number; people: number }> = { 'Act now': { hexes: 0, people: 0 }, 'Measure first': { hexes: 0, people: 0 }, Watch: { hexes: 0, people: 0 }, 'Low concern': { hexes: 0, people: 0 } }
  cells.forEach((c) => { const q = out[quadrantOf(c)]; q.hexes++; q.people += c.pop })
  return out
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

/** Where a new monitoring well is worth most: top hexes by value of information, with the nearest real station. */
export function nextWells(n = 5, cells: Cell[] = CELLS, stations: Station[] = STATIONS) {
  return [...cells].sort((a, b) => b.voi - a.voi).slice(0, n).map((c) => {
    let best = stations[0], bd = Infinity
    for (const s of stations) { const d = haversineKm(c.lat, c.lng, s.lat, s.lng); if (d < bd) { bd = d; best = s } }
    return { cell: c, nearest: best, km: bd }
  })
}
