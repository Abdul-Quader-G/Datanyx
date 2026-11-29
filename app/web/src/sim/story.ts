import { AS_OF } from '../data/city'
import { HERO_ID, HORIZON_DAY, ONSET_DAY, addDays, borewellsOf, buildFanChart, runWhatIf } from '../data/community'
import type { GeneratedBorewell } from '../data/types'
import type { View, WellInput, WellStatus } from './aquifer'

/*
 * The Green Meadows scenario, shared by the 3D Simulation page and the landing page's scroll story, so the story
 * and the product show the same numbers (DESIGN.md §7 S2). Everything comes from the pipeline: the hex forecast
 * (real DWLR data, Model estimate) and the community's borewells (Simulated, with modelled failure windows).
 */

export const START_DATE = AS_OF
export const ONSET = ONSET_DAY          // days from today to the median monsoon onset
export const HORIZON = HORIZON_DAY      // days from today to the end of the forecast
export const FAN = buildFanChart().forecast

const MODEL = borewellsOf(HERO_ID) as GeneratedBorewell[]
// Positions in scene units (1 unit = 10 m): the shallow pair sit 70 m apart; Borewell 1 stands apart.
const POS: Record<string, [number, number]> = { BW2: [4, -4], BW3: [11, -4], BW1: [-15, -5] }
export const WELLS = MODEL.map((w, i) => ({
  id: w.id, name: w.name, x: (POS[w.id] ?? [-15 + i * 9, -5])[0], z: (POS[w.id] ?? [0, -5])[1], intake: w.intake_m, depth: w.total_depth_m,
}))
const byId = new Map(MODEL.map((w) => [w.id, w]))
const INTERFERENCE = 0.35
// The well the what-if's "extra days" refer to, and how much staggering delays it (median)
const staggerGain = runWhatIf({ stagger: true, demandCut: 0, pits: 0, tankers: false }, HERO_ID).days_p50
const firstId = [...MODEL].sort((a, b) => (a.win_p50 ?? 1e9) - (b.win_p50 ?? 1e9))[0]?.id

/** Status follows each well's modelled failure window: at risk from its P10 day, dry from its median day. */
export function statusOf(id: string, day: number, stagger: boolean, dtw: number): WellStatus {
  const w = byId.get(id)
  if (!w || w.win_p50 == null) return w && w.win_p10 != null && day >= w.win_p10 ? 'At risk' : 'Running'
  const shift = stagger && id === firstId ? staggerGain : 0
  const risk = (w.win_p10 ?? w.win_p50) + shift
  const fail = w.win_p50 + shift
  if (day < Math.min(risk, fail)) return 'Running'
  if (day < fail) return 'At risk'
  if (day > ONSET + 20 && dtw + w.s0 < w.intake_m - 1) return 'Recovered'
  return 'Dry'
}

/** Rain only once the monsoon has started (no invented storms). */
export function rainy(day: number) {
  if (day < ONSET) return false
  const x = Math.sin(day * 12.9898) * 43758.5453
  return x - Math.floor(x) < 0.62
}

export type StoryWell = WellInput & { h: number; peak: number }

/** Borewells on a given forecast day, with drawdown and the water column left above each pump. */
export function wellsAt(day: number, stagger: boolean, dtw: number): StoryWell[] {
  const st = WELLS.map((w) => statusOf(w.id, day, stagger, dtw))
  const on = st.map((s) => s !== 'Dry')
  return WELLS.map((w, i) => {
    const m = byId.get(w.id)!
    // Own drawdown plus 35% of every other running well's, unless pumps are staggered (pipeline/risk.py)
    const others = stagger ? 0 : WELLS.reduce((s, x, j) => s + (j !== i && on[j] ? byId.get(x.id)!.s0 : 0), 0)
    const s0 = m.s0 + INTERFERENCE * others
    const peak = st[i] === 'Dry' ? 0 : s0
    return { ...w, status: st[i], s0, peak: +peak.toFixed(1), h: Math.max(0, +(w.intake - (dtw + peak)).toFixed(1)) }
  })
}

/* ---------- the scroll story ---------- */

const failDays = MODEL.map((w) => w.win_p50).filter((d): d is number => d != null).sort((a, b) => a - b)
/** The story ends just before the second borewell's median failure, so the first (shallowest) is seen failing. */
export const STORY_END_DAY = Math.round(Math.min(HORIZON - 1, Math.max((failDays[0] ?? 60) + 15, (failDays[1] ?? 120) - 5)))
const STAGE2_END = Math.round(STORY_END_DAY / 2)

export interface StoryFrame {
  stage: 0 | 1 | 2
  day: number
  date: string
  dtw: number
  p05: number
  p95: number
  wells: StoryWell[]
  cameraFrom: View
  cameraTo: View
  cameraT: number
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
// Smoothstep on the camera path only, so it settles on each view instead of stopping dead.
// The scroll link itself stays 1:1; Lenis does the smoothing.
const settle = (x: number) => x * x * (3 - 2 * x)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Forecast at a fractional day, interpolated between daily points so the water moves smoothly. */
function fanAt(day: number) {
  const i = Math.min(HORIZON - 1, Math.floor(day))
  const k = Math.min(1, day - i)
  const a = FAN[i], b = FAN[i + 1]
  return { p05: lerp(a.p05, b.p05, k), p50: lerp(a.p50, b.p50, k), p95: lerp(a.p95, b.p95, k) }
}

/**
 * Scroll progress (0..1) through the Descend section -> everything the scene and HUD show.
 *   0.00–0.33  camera overview -> section, today
 *   0.33–0.66  camera holds on the section, today -> STAGE2_END (water falling)
 *   0.66–1.00  camera section -> the first borewell, STAGE2_END -> STORY_END_DAY (it fails)
 * Pure function of progress, so scrolling back rewinds exactly.
 */
export function storyFrame(progress: number): StoryFrame {
  const p = clamp01(progress)
  let stage: StoryFrame['stage'], day: number, cameraFrom: View, cameraTo: View, cameraT: number
  if (p < 1 / 3) {
    stage = 0; day = 0
    cameraFrom = 'overview'; cameraTo = 'section'; cameraT = settle(p * 3)
  } else if (p < 2 / 3) {
    stage = 1; day = (p * 3 - 1) * STAGE2_END
    cameraFrom = 'section'; cameraTo = 'section'; cameraT = 0
  } else {
    const t = clamp01(p * 3 - 2)
    stage = 2; day = lerp(STAGE2_END, STORY_END_DAY, t)
    cameraFrom = 'section'; cameraTo = 'well'; cameraT = settle(t)
  }
  const whole = Math.floor(day)
  const f = fanAt(day)
  return {
    stage, day: whole, date: addDays(START_DATE, whole),
    dtw: +f.p50.toFixed(2), p05: +f.p05.toFixed(2), p95: +f.p95.toFixed(2),
    wells: wellsAt(whole, false, f.p50), cameraFrom, cameraTo, cameraT,
  }
}
