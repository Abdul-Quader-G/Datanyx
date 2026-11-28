import { addDays, buildFanChart } from '../data/community'
import type { View, WellInput, WellStatus } from './aquifer'

/*
 * The Green Meadows scenario, shared by the 3D Simulation page and the landing page's scroll story,
 * so the story and the product show the same numbers (DESIGN.md §7 S2).
 */

export const START_DATE = '2027-03-08'
export const ONSET = 92 // median monsoon onset, days after 8 Mar (≈ 8 June)
export const HORIZON = 182
export const FAN = buildFanChart().forecast

// Positions in scene units (1 unit = 10 m). BW2 and BW3 are 70 m apart (spec §12.1).
export const WELLS = [
  { id: 'BW2', name: 'Borewell 2', x: 4, z: -4, intake: 46, depth: 58 },
  { id: 'BW3', name: 'Borewell 3', x: 11, z: -4, intake: 60, depth: 85 },
  { id: 'BW1', name: 'Borewell 1', x: -15, z: -5, intake: 120, depth: 150 },
]

/** Status follows the model's failure windows (spec §6.6, §12.2) so the scene matches the rest of the app. */
export function statusOf(id: string, day: number, stagger: boolean, dtw: number): WellStatus {
  if (id === 'BW1') return 'Running'
  const [risk, fail] = id === 'BW2' ? [21, stagger ? 52 : 41] : [63, stagger ? 124 : 118]
  if (day < risk) return 'Running'
  if (day < fail) return 'At risk'
  if (day > ONSET + 20 && dtw < (id === 'BW2' ? 39 : 52)) return 'Recovered'
  return 'Dry'
}

export function rainy(day: number) {
  if (day === 70 || day === 71) return true // isolated pre-monsoon storm
  if (day < ONSET) return false
  const x = Math.sin(day * 12.9898) * 43758.5453
  return x - Math.floor(x) < 0.62
}

export type StoryWell = WellInput & { h: number; peak: number }

/** Borewells on a given forecast day, with drawdown and the water column left above each pump. */
export function wellsAt(day: number, stagger: boolean, dtw: number): StoryWell[] {
  const st = WELLS.map((w) => statusOf(w.id, day, stagger, dtw))
  const bw2On = st[0] !== 'Dry', bw3On = st[1] !== 'Dry'
  return WELLS.map((w, i) => {
    // Peak drawdown at the well (spec §12.2): 4.5 m when BW2 and BW3 pump together, 2.1 m when staggered or alone.
    const together = !stagger && bw2On && bw3On
    const peak = w.id === 'BW1' ? 1.8 : st[i] === 'Dry' ? 0 : together ? 4.5 : 2.1
    const s0 = w.id === 'BW1' ? 1.8 : together ? 3.9 : 2.1
    return { ...w, status: st[i], s0, peak, h: Math.max(0, +(w.intake - (dtw + peak)).toFixed(1)) }
  })
}

/* ---------- the scroll story ---------- */

/**
 * Last day the story reaches (DESIGN.md §7: day 60 -> 120). Note the median monsoon starts on day 92,
 * so from there to 120 the water table recovers by about 3 m. Set to 90 for a story that only falls.
 */
export const STORY_END_DAY = 120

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
 *   0.00–0.33  camera overview -> section, day 0
 *   0.33–0.66  camera holds on the section, day 0 -> 60 (water falling, Borewell 2 at risk then dry)
 *   0.66–1.00  camera section -> Borewell 2, day 60 -> 120 (Borewell 3 at risk)
 * Pure function of progress, so scrolling back rewinds exactly.
 */
export function storyFrame(progress: number): StoryFrame {
  const p = clamp01(progress)
  let stage: StoryFrame['stage'], day: number, cameraFrom: View, cameraTo: View, cameraT: number
  if (p < 1 / 3) {
    stage = 0; day = 0
    cameraFrom = 'overview'; cameraTo = 'section'; cameraT = settle(p * 3)
  } else if (p < 2 / 3) {
    stage = 1; day = (p * 3 - 1) * 60
    cameraFrom = 'section'; cameraTo = 'section'; cameraT = 0
  } else {
    const t = clamp01(p * 3 - 2)
    stage = 2; day = lerp(60, STORY_END_DAY, t)
    cameraFrom = 'section'; cameraTo = 'well'; cameraT = settle(t)
  }
  const whole = Math.floor(day)
  const f = fanAt(day)
  // Story-only status: the landing stops before Borewell 3's median failure (day 118), so it reads
  // "Borewell 2 dry, Borewell 3 at risk" at the end. statusOf would call BW3 dry from day 118.
  const wells = wellsAt(whole, false, f.p50).map((w) => (w.id === 'BW3' && w.status === 'Dry' ? { ...w, status: 'At risk' as const } : w))
  return {
    stage, day: whole, date: addDays(START_DATE, whole),
    dtw: +f.p50.toFixed(2), p05: +f.p05.toFixed(2), p95: +f.p95.toFixed(2),
    wells, cameraFrom, cameraTo, cameraT,
  }
}
