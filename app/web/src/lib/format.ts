import { MODEL_RUN } from '../data/city'

export const pct = (p: number) => `${Math.round(p * 100)}%`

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
