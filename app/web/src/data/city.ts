import { cellToBoundary } from 'h3-js'
import cellsJson from '../generated/cells.json'
import communitiesJson from '../generated/communities.json'
import metaJson from '../generated/meta.json'
import stationsJson from '../generated/stations.json'
import type { Cell, Meta, Station } from './types'

/*
 * The city layer, from the pipeline (`python pipeline/run.py` -> src/generated/*.json).
 * Depth, decline, confidence and priority are Model estimates built from REAL DWLR telemetry; population is Simulated.
 */

export const META = metaJson as unknown as Meta
/** "Today" for every screen: the data as-of date (IMD rainfall ends 27 Nov 2026). */
export const AS_OF = META.as_of
export const MODEL_RUN = META.model_run
// Kept as aliases so existing imports keep working.
export const DEMO_RUN_ID = MODEL_RUN
export const DEMO_DATE = AS_OF

const hero = (communitiesJson as unknown as { hero: boolean; lat: number; lng: number; hex: string }[]).find((c) => c.hero)!
export const KONDAPUR: [number, number] = [hero.lat, hero.lng]
export const GM_HEX = hero.hex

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

/** Every usable monitoring site in the region (REAL): DWLR telemetry and CGWB manual wells. */
export const STATIONS = stationsJson as unknown as Station[]

/** Monitoring wells for the map: the real stations (DWLR = telemetry, Periodic = CGWB manual). */
export const OBS_WELLS: { id: string; lat: number; lng: number; kind: 'DWLR' | 'Sensor kit' | 'Periodic'; name?: string }[] =
  STATIONS.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, kind: s.kind }))

export const CELLS: Cell[] = cellsJson as unknown as Cell[]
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
