import { STORY } from '../../lib/tokens'

/*
 * Every map colour, defined once (DESIGN.md §5: no raw hex in components). Three visual languages:
 * - Residents: the original hex ramps, unchanged.
 * - Water Board: an operations heat ramp (night-blue -> sky -> amber -> ember) on a continuous hex field.
 * - Urban Planners: proportional circles, categorical by aquifer cluster or diverging by year-on-year change.
 */

export type HexMetric = 'pri' | 'dtw' | 'decline' | 'ci' | 'voi'

/** Residents' (and previews') hex ramps: value -> colour stops. Unchanged from the original map. */
export const RESIDENT_RAMPS: Record<HexMetric, [number, string][]> = {
  pri: [[0, '#EEF2EA'], [35, '#D8DFB9'], [55, '#E6C27E'], [70, '#D88B5A'], [85, '#B24F3B']],
  dtw: [[4, '#EAF3F1'], [12, '#B5D7D0'], [20, '#6DABA4'], [30, '#347A61'], [40, '#174D3A']],
  decline: [[0, '#EEF2EA'], [0.4, '#E3DBA6'], [0.8, '#DDA163'], [1.3, '#B85A40']],
  ci: [[0, '#F2F4F0'], [0.3, '#CFDCD1'], [0.6, '#84B3A0'], [0.9, '#174D3A']],
  voi: [[0, '#F2F0F5'], [20, '#D3CAE2'], [40, '#9887BF'], [60, '#5E4B92']],
}

/** Water Board operations ramp, low -> high. */
export const OPS_COLORS = ['#1E3A5F', STORY.sky, STORY.amber, STORY.ember] as const
/** Ops ramp spread evenly over [min, max]. */
export const opsStops = (min: number, max: number): [number, string][] => OPS_COLORS.map((c, i) => [min + ((max - min) * i) / (OPS_COLORS.length - 1), c])
/** Priority mode: 5 quantile classes along the ops ramp (class 1 sits halfway between night-blue and sky). */
export const OPS_CLASS_COLORS = ['#1E3A5F', '#2C5EAA', STORY.sky, STORY.amber, STORY.ember] as const
/** The two lowest classes almost vanish and the middle one recedes, so hotspots read; the top class is the most solid. */
export const OPS_CLASS_OPACITY = [0.12, 0.12, 0.4, 0.55, 0.8] as const
export const OPS_HEX_OUTLINE = 'rgba(255,255,255,0.04)'
export const OPS_DIVISION_LINE = 'rgba(255,255,255,0.15)'
export const MOVE_COLOR = STORY.sky

/** Urban Planners: aquifer clusters (categorical), year-on-year change (diverging), latest depth (sequential). */
export const CLUSTER_COLORS = [STORY.aqua, '#6366F1', STORY.amber, STORY.ember, STORY.ink2] as const
export const YOY_COLORS = { recovered: STORY.aqua, stable: STORY.ink3, deeper: STORY.ember } as const
export const DEPTH_COLORS = [STORY.aqua, STORY.amber, STORY.ember] as const

/** Shared chrome colours used in paint expressions. */
export const MAP_INK = STORY.ink
export const MAP_INK2 = STORY.ink2
export const MAP_LABEL = STORY.ink3
export const MAP_NIGHT = STORY.night

/** Soft edge vignette: the map melts into the page. */
export const VIGNETTE = 'radial-gradient(130% 100% at 50% 45%, rgba(5,9,11,0) 58%, rgba(5,9,11,0.5) 84%, rgba(5,9,11,0.9) 100%)'

/** CSS gradient for a legend bar from colour stops. */
export const gradientCss = (colors: readonly string[]) => `linear-gradient(90deg, ${colors.join(', ')})`
