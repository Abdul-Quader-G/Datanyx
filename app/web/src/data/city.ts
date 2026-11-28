import { cellToBoundary, cellToLatLng, greatCircleDistance, gridDisk, latLngToCell } from 'h3-js'
import type { Cell, CiBand } from './types'
import { clamp, hashString, mulberry32, normal, round } from './rng'

// Demo scenario: the spec's worked example date (§12).
export const DEMO_RUN_ID = '2027-03-08T07:00:00+05:30'
export const DEMO_DATE = '2027-03-08'

const CITY_CENTRE: [number, number] = [17.425, 78.44]
export const KONDAPUR: [number, number] = [17.47, 78.357]
export const GM_HEX = latLngToCell(KONDAPUR[0], KONDAPUR[1], 8)

const LOCALITIES: [string, number, number][] = [
  ['Kondapur', 17.47, 78.357], ['Gachibowli', 17.4401, 78.3489], ['Madhapur', 17.4483, 78.3915],
  ['Nanakramguda', 17.4126, 78.346], ['Hitech City', 17.4435, 78.3772], ['Kukatpally', 17.4948, 78.3996],
  ['Miyapur', 17.4968, 78.3614], ['Serilingampally', 17.4875, 78.3205], ['Jubilee Hills', 17.4326, 78.4071],
  ['Banjara Hills', 17.4156, 78.4347], ['Golconda', 17.3833, 78.4011], ['Tolichowki', 17.399, 78.415],
  ['Manikonda', 17.404, 78.387], ['Mehdipatnam', 17.395, 78.44], ['Attapur', 17.37, 78.43],
  ['Rajendranagar', 17.32, 78.4], ['Ameerpet', 17.4375, 78.4483], ['Begumpet', 17.4447, 78.4664],
  ['Moosapet', 17.47, 78.425], ['Secunderabad', 17.4399, 78.4983], ['Himayatnagar', 17.401, 78.487],
  ['Nallakunta', 17.396, 78.499], ['Charminar', 17.3616, 78.4747], ['Malkajgiri', 17.45, 78.53],
  ['Tarnaka', 17.427, 78.54], ['Uppal', 17.4058, 78.5591], ['Dilsukhnagar', 17.3688, 78.5247],
  ['LB Nagar', 17.3457, 78.5522], ['Saroornagar', 17.355, 78.53], ['Alwal', 17.505, 78.505],
  ['Kompally', 17.54, 78.486],
]

export const DIVISIONS: { name: string; lat: number; lng: number; west: boolean }[] = [
  { name: 'Serilingampally', lat: 17.475, lng: 78.33, west: true },
  { name: 'Gachibowli–Madhapur', lat: 17.44, lng: 78.375, west: true },
  { name: 'Kukatpally', lat: 17.495, lng: 78.395, west: true },
  { name: 'Jubilee Hills', lat: 17.425, lng: 78.415, west: true },
  { name: 'Banjara Hills', lat: 17.405, lng: 78.445, west: false },
  { name: 'Secunderabad', lat: 17.455, lng: 78.5, west: false },
  { name: 'Uppal', lat: 17.41, lng: 78.555, west: false },
  { name: 'LB Nagar', lat: 17.35, lng: 78.54, west: false },
  { name: 'Charminar', lat: 17.36, lng: 78.47, west: false },
  { name: 'Mehdipatnam', lat: 17.38, lng: 78.425, west: false },
]

// Monitoring wells with live data (DWLR or sensor kits): drive the Confidence Index.
export const OBS_WELLS: { id: string; lat: number; lng: number; kind: 'DWLR' | 'Sensor kit' | 'Periodic' }[] = [
  { id: 'DWLR-GCB', lat: 17.452, lng: 78.345, kind: 'DWLR' },
  { id: 'KIT-MDP', lat: 17.448, lng: 78.392, kind: 'Sensor kit' },
  { id: 'KIT-NKG', lat: 17.413, lng: 78.35, kind: 'Sensor kit' },
  { id: 'KIT-KKP', lat: 17.493, lng: 78.398, kind: 'Sensor kit' },
  { id: 'DWLR-JBH', lat: 17.43, lng: 78.41, kind: 'DWLR' },
  { id: 'PW-SEC', lat: 17.44, lng: 78.5, kind: 'Periodic' },
  { id: 'PW-CHM', lat: 17.36, lng: 78.475, kind: 'Periodic' },
  { id: 'PW-UPL', lat: 17.405, lng: 78.56, kind: 'Periodic' },
]

function nearest<T extends { lat: number; lng: number }>(lat: number, lng: number, items: T[]) {
  let best = items[0]
  let bd = Infinity
  for (const it of items) {
    const d = greatCircleDistance([lat, lng], [it.lat, it.lng], 'km')
    if (d < bd) { bd = d; best = it }
  }
  return { item: best, km: bd }
}

function band(ci: number): CiBand {
  return ci >= 0.6 ? 'High' : ci >= 0.3 ? 'Medium' : 'Low'
}

function buildCells(): Cell[] {
  const centre = latLngToCell(CITY_CENTRE[0], CITY_CENTRE[1], 8)
  const ids = gridDisk(centre, 17) // ≈ 919 cells, close to GHMC's ≈ 900
  const pilot = new Set(gridDisk(GM_HEX, 4))
  const raw = ids.map((h3) => {
    const [lat, lng] = cellToLatLng(h3)
    const r = mulberry32(hashString(h3))
    const loc = nearest(lat, lng, LOCALITIES.map(([name, la, ln]) => ({ name, lat: la, lng: ln })))
    const div = nearest(lat, lng, DIVISIONS)
    const obs = nearest(lat, lng, OBS_WELLS)
    // Stress peaks in the west IT corridor and Kukatpally, with a hotspot near Golconda (25 m fall this year).
    const g = (la: number, ln: number, s: number) => Math.exp(-(greatCircleDistance([lat, lng], [la, ln], 'km') ** 2) / (2 * s * s))
    const west = clamp(Math.max(1.05 * g(17.452, 78.372, 5.5), 0.85 * g(17.49, 78.395, 3.2)) + 0.12 * normal(r), -0.2, 1.2)
    const golconda = g(17.3833, 78.4011, 2.2)
    const lake = Math.exp(-(greatCircleDistance([lat, lng], [17.4239, 78.4738], 'km') ** 2) / 3) // Hussain Sagar
    const noise = normal(r)
    const dtw = clamp(10 + 20 * Math.max(west, 0) + 12 * golconda - 5 * lake + 3 * noise, 3, 58)
    const decline = clamp(0.35 + 0.75 * Math.max(west, 0) + 0.7 * golconda - 0.2 * lake + 0.18 * normal(r), 0.05, 1.9)
    const ciRaw = 0.12 + 0.78 * Math.exp(-obs.km / 2.2) + 0.06 * normal(r)
    const ci = clamp(obs.km > 3 ? Math.min(ciRaw, 0.28) : ciRaw, 0.05, 0.95)
    const pop = Math.round(clamp(9000 + 14000 * r() + 9000 * Math.max(west, 0) - 6000 * lake, 1500, 38000))
    // PRI components (§8.2), each 0..1
    const H = clamp(0.15 + 0.55 * Math.max(west, 0) + 0.4 * golconda + 0.1 * normal(r), 0, 1)
    const E = clamp(Math.log(1 + pop * (0.4 + 0.4 * Math.max(west, 0))) / Math.log(1 + 30000), 0, 1)
    const U = clamp(0.2 + 0.5 * Math.max(west, 0) + 0.3 * golconda + 0.1 * normal(r), 0, 1)
    const V = clamp(0.15 + 0.5 * Math.max(west, 0) + 0.1 * normal(r), 0, 1)
    const A = clamp(0.3 + 0.4 * r(), 0, 1)
    const score = 0.35 * H + 0.25 * E + 0.15 * U + 0.15 * V + 0.1 * A
    return { h3, lat, lng, r, loc: loc.item.name, div: div.item.name, obsKm: obs.km, dtw, decline, ci, pop, H, E, U, V, A, score, pilot: pilot.has(h3), golconda }
  })

  // Pin the worked-example hex (§12): DTW 38 m, falling 1.2 m/month, Medium confidence, rank 6.
  const gm = raw.find((c) => c.h3 === GM_HEX)!
  Object.assign(gm, { dtw: 38, decline: 1.2, ci: 0.46, obsKm: 1.8, loc: 'Kondapur', div: 'Gachibowli–Madhapur' })
  const others = raw.filter((c) => c !== gm).map((c) => c.score).sort((a, b) => b - a)
  gm.score = (others[4] + others[5]) / 2
  const top = others[0]
  const k = (92 - 71) / (top - gm.score)
  const sorted = [...raw].sort((a, b) => b.score - a.score)
  const rankOf = new Map(sorted.map((c, i) => [c.h3, i + 1]))

  return raw.map((c) => {
    const pri = clamp(71 + (c.score - gm.score) * k, 4, 96)
    const rank = rankOf.get(c.h3)!
    const spread = Math.max(1, Math.round((1 - c.ci) * (2 + rank * 0.18)))
    const isGm = c.h3 === GM_HEX
    const sd = 0.8 + (1 - c.ci) * 4.5
    return {
      h3: c.h3,
      locality: c.loc,
      division: c.div,
      lat: c.lat,
      lng: c.lng,
      pilot: c.pilot,
      pop: c.pop,
      dtw_p50: round(c.dtw),
      dtw_p05: round(Math.max(0.5, c.dtw - 1.645 * sd)),
      dtw_p10: round(Math.max(0.5, c.dtw - 1.28 * sd)),
      dtw_p90: round(c.dtw + 1.28 * sd),
      dtw_p95: round(c.dtw + 1.645 * sd),
      decline_p50: round(c.decline, 2),
      decline_p10: isGm ? 0.8 : round(Math.max(0, c.decline - 0.25 - (1 - c.ci) * 0.35), 2),
      decline_p90: isGm ? 1.6 : round(c.decline + 0.25 + (1 - c.ci) * 0.35, 2),
      annual_change: round(clamp(c.decline * 9 + 12 * c.golconda + normal(c.r), 0.5, 25.4)),
      ci: round(c.ci, 2),
      ci_band: band(c.ci),
      pri: Math.round(pri),
      rank_p10: isGm ? 3 : Math.max(1, rank - spread),
      rank_p50: rank,
      rank_p90: isGm ? 11 : rank + spread * 2,
      voi: Math.round(pri * (1 - c.ci)),
      components: { H: round(c.H, 2), E: round(c.E, 2), U: round(c.U, 2), V: round(c.V, 2), A: round(c.A, 2) },
      nearest_obs_km: round(c.obsKm),
    }
  })
}

export const CELLS: Cell[] = buildCells()
export const CELL_BY_ID = new Map(CELLS.map((c) => [c.h3, c]))

export function cellsGeoJSON(cells: Cell[]) {
  return {
    type: 'FeatureCollection' as const,
    features: cells.map((c) => ({
      type: 'Feature' as const,
      id: parseInt(c.h3.slice(-7), 16),
      properties: {
        h3: c.h3, pri: c.pri, dtw: c.dtw_p50, decline: c.decline_p50, ci: c.ci, voi: c.voi,
        band: c.ci_band, pilot: c.pilot ? 1 : 0,
      },
      geometry: { type: 'Polygon' as const, coordinates: [cellToBoundary(c.h3, true)] },
    })),
  }
}

export function pilotOutline() {
  return {
    type: 'FeatureCollection' as const,
    features: CELLS.filter((c) => c.pilot).map((c) => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'Polygon' as const, coordinates: [cellToBoundary(c.h3, true)] },
    })),
  }
}
