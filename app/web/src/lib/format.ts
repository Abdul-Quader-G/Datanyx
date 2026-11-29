import { MODEL_RUN } from '../data/city'

/** Exact whole-number percentage. Only for validation metrics (backtest coverage, skill) and assumptions. */
export const pct = (p: number) => `${Math.round(p * 100)}%`

/** Probabilities (0..1) for people: words at the extremes, whole numbers otherwise. */
export function formatProb(p: number) {
  if (p >= 0.95) return 'Almost certain'
  if (p <= 0.05) return 'Very unlikely'
  return `${Math.round(p * 100)}%`
}

/** Shares that are not probabilities (e.g. of stations or areas): words at the extremes, whole numbers otherwise. */
export function formatShare(p: number) {
  if (p >= 0.95) return 'Nearly all'
  if (p <= 0.05) return 'Very few'
  return `${Math.round(p * 100)}%`
}

/** For sentences: "82% chance" or "Almost certain" / "Very unlikely" (… the tank runs dry). */
export function chanceOf(p: number) {
  const f = formatProb(p)
  return f.endsWith('%') ? `${f} chance` : f
}

/** For sentences: "28% of stations", "Nearly all stations", "Very few stations". */
export function shareOf(p: number, noun: string) {
  const f = formatShare(p)
  return f.endsWith('%') ? `${f} of ${noun}` : `${f} ${noun}`
}

/** Rewrites percentages baked into model-written text (e.g. alert titles) for display only. */
export function proseProbabilities(t: string) {
  return t
    .replace(/\b(\d{1,3})% chance of failing/g, (m: string, n: string) => { const f = formatProb(+n / 100); return f.endsWith('%') ? m : f === 'Almost certain' ? 'almost certain to fail' : 'very unlikely to fail' })
    .replace(/\b(\d{1,3})% chance (\S)/g, (_, n: string, next: string) => { const f = formatProb(+n / 100); return f.endsWith('%') ? `${f} chance ${next}` : `${f}: ${next}` })
    .replace(/\((\d{1,3})%\)/g, (_, n: string) => { const f = formatProb(+n / 100); return `(${f.endsWith('%') ? f : f.toLowerCase()})` })
}

export function inr(n: number) {
  if (n === 0) return '₹0'
  if (n >= 100000) return `₹${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)} lakh`
  return `₹${n.toLocaleString('en-IN')}`
}

export function shortDate(iso: string) {
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function dayDate(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function timeAgo(iso: string, now = new Date(new Date(MODEL_RUN).getTime() + 30 * 60000)) {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} days ago`
}

export function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
}

export const windowText = (p10: number | null, p90: number | null) =>
  p10 == null ? 'beyond 6 months' : p90 == null ? `in ${p10}+ days` : `in ${p10}–${p90} days`
