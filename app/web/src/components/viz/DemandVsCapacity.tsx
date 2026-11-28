import clsx from 'clsx'
import { useId } from 'react'
import { useOnce } from './useOnce'

export interface DemandDay { date: string; p10: number; p50: number; p90: number }

const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')
const dow = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })

/**
 * Next 7 days of bookings vs delivery capacity (graphic + exact numbers): P10–P90 band in aqua with the P50
 * line, capacity as a flat dashed line, and the part of the band above capacity shaded ember (the gap).
 */
export default function DemandVsCapacity({ days, capacity }: { days: DemandDay[]; capacity: number }) {
  const { ref, on } = useOnce<HTMLDivElement>()
  const clip = useId().replace(/:/g, '')
  const W = 640, H = 220, L = 8, R = 92, T = 16, B = 30
  const lo = Math.min(capacity, ...days.map((d) => d.p10)) * 0.97
  const hi = Math.max(capacity, ...days.map((d) => d.p90)) * 1.02
  const x = (i: number) => L + (i / (days.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const band = [...days.map((d, i) => `${x(i)},${y(d.p90)}`), ...days.map((d, i) => `${x(i)},${y(d.p10)}`).reverse()].join(' ')
  const p50 = days.map((d, i) => `${x(i)},${y(d.p50)}`).join(' ')
  const over = days.filter((d) => d.p90 > capacity).length
  const last = days[days.length - 1]
  const label = `Bookings per day for the next ${days.length} days: median ${n0(days[0].p50)} rising to ${n0(last.p50)}, likely ${n0(days[0].p10)}–${n0(days[0].p90)} today. ` +
    `Delivery capacity ${n0(capacity)} a day. The upper end of the range is above capacity on ${over} of ${days.length} days.`
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
        <defs><clipPath id={clip}><rect x="0" y="0" width={W} height={y(capacity)} /></clipPath></defs>
        <g className={clsx('transition-opacity duration-700 ease-out-strong', on ? 'opacity-100' : 'opacity-0')}>
          <polygon points={band} className="fill-aqua/15" />
          {/* Gap: the part of the range above capacity */}
          <polygon points={band} clipPath={`url(#${clip})`} className="fill-ember/40" />
          <polyline points={p50} fill="none" className="stroke-aqua" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        </g>
        <line x1={L} x2={W - R} y1={y(capacity)} y2={y(capacity)} className="stroke-slate-2" strokeWidth="1.5" strokeDasharray="6 5" />
        {/* End labels */}
        <text x={W - R + 8} y={y(capacity) + 4} className="fill-slate-2 font-mono text-[11px] uppercase tracking-[0.1em]">Capacity</text>
        <text x={W - R + 8} y={y(capacity) + 18} className="num fill-slate-2 font-mono text-[11px]">{n0(capacity)}</text>
        <text x={W - R + 8} y={y(last.p50) + (Math.abs(y(last.p50) - y(capacity)) < 30 ? -16 : 4)} className="num fill-aqua font-mono text-[11px]">{n0(last.p50)}</text>
        {days.map((d, i) => (
          <text key={d.date} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'} className="fill-muted font-mono text-[10px] uppercase tracking-[0.08em]">{dow(d.date)}</text>
        ))}
      </svg>
      <p className="hud mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted" aria-hidden>
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-4 bg-aqua" />Bookings (median)</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-4 rounded-sm bg-aqua/20" />Likely range P10–P90</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-4 rounded-sm bg-ember/50" />Above capacity</span>
      </p>
    </div>
  )
}
