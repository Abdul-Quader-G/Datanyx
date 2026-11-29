/**
 * Story palette for places Tailwind classes can't reach (ECharts options, SVG attributes).
 * Mirrors tailwind.config.js (DESIGN.md §5); change both together.
 */
export const STORY = {
  night: '#05090B',
  night2: '#0A1417',
  glassLine: 'rgba(255,255,255,0.09)',
  ink: '#EAF2F0',
  ink2: '#A9BAB6',
  ink3: '#6E807C',
  amber: '#F5A524',
  ember: '#E8692E',
  aqua: '#3FD6CB',
  aquaDeep: '#147C86',
  critDark: '#FF4D3D',
  sky: '#3B82F6',
} as const

/** cubic-bezier(0.23, 1, 0.32, 1): entrances and UI feedback. */
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
