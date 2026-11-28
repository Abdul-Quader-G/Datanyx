import clsx from 'clsx'
import { RISK_FILL, RISK_TEXT, useOnce } from './useOnce'

export interface DepthWell { id: string; name: string; intake: number; total: number; risk: 'Low' | 'Medium' | 'High' }

/**
 * Borewell shafts side by side on one depth scale (ground at the top). The water table's likely range is a
 * translucent aqua band with the median as a line; each pump intake is a marker. Where the band reaches an
 * intake, that marker turns to its risk colour with its label, which is why Borewell 2 fails first.
 * Intakes deeper than the scale are drawn at the bottom with a "↓".
 */
export default function DepthGauge({ wells, p05, p50, p95, max = 80, bandLabel }: { wells: DepthWell[]; p05: number; p50: number; p95: number; max?: number; bandLabel: string }) {
  const { ref, on } = useOnce<HTMLDivElement>()
  const AX = 40, COL = 104, TOP = 30, H = 300
  const W = AX + wells.length * COL
  const y = (m: number) => TOP + (Math.min(m, max) / max) * H
  const reaches = (w: DepthWell) => p95 >= w.intake
  const label = `Depth to water by the monsoon: likely ${p05.toFixed(1)} to ${p95.toFixed(1)} m, median ${p50.toFixed(1)} m. ` +
    wells.map((w) => `${w.name} pump intake ${w.intake} m${reaches(w) ? `, inside the range, ${w.risk} risk` : ', below the range'}`).join('. ')

  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${TOP + H + 26}`} className="w-full" role="img" aria-label={label}>
        {/* Depth axis */}
        {Array.from({ length: max / 10 + 1 }, (_, i) => i * 10).map((m) => (
          <g key={m}>
            <line x1={AX - 6} x2={W} y1={y(m)} y2={y(m)} className="stroke-white/[0.05]" strokeWidth="1" />
            <text x={AX - 10} y={y(m) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10px]">{m}</text>
          </g>
        ))}
        <text x={AX - 10} y={TOP - 14} textAnchor="end" className="fill-muted font-mono text-[9px] uppercase tracking-[0.14em]">m</text>
        {/* Ground */}
        <line x1={AX - 6} x2={W} y1={y(0)} y2={y(0)} className="stroke-line-strong" strokeWidth="1.5" />

        {/* Water table: likely range (band) and median (line) */}
        <rect
          x={AX} y={y(p05)} width={W - AX} height={y(p95) - y(p05)}
          className={clsx('fill-aqua/[0.14] transition-opacity duration-700 ease-out-strong', on ? 'opacity-100' : 'opacity-0')}
        />
        <line x1={AX} x2={W} y1={y(p50)} y2={y(p50)} className="stroke-aqua" strokeWidth="1.5" strokeDasharray="5 4" />

        {wells.map((w, i) => {
          const cx = AX + i * COL + COL / 2
          const deep = w.intake > max
          const hit = reaches(w)
          const iy = deep ? y(max) : y(w.intake)
          return (
            <g key={w.id}>
              <text x={cx} y={TOP - 12} textAnchor="middle" className="fill-slate text-[11px] font-semibold">{w.name}</text>
              {/* Shaft */}
              <rect x={cx - 5} y={y(0)} width="10" height={y(Math.min(w.total, max)) - y(0)} rx="2" className="fill-white/[0.06] stroke-line-strong" strokeWidth="1" />
              {w.total > max && <path d={`M${cx - 5} ${y(max) + 6} l5 6 l5 -6`} className="fill-none stroke-muted" strokeWidth="1.5" />}
              {/* Pump intake marker: risk colour where the band reaches it */}
              <rect
                x={cx - 11} y={iy - 6} width="22" height="12" rx="3"
                className={clsx(hit ? RISK_FILL[w.risk] : 'fill-aqua', 'transition-opacity duration-500', on ? 'opacity-100' : 'opacity-0')}
              />
              <text x={cx} y={iy + 24} textAnchor="middle" className={clsx('num font-mono text-[10px]', hit ? RISK_TEXT[w.risk].replace('text-', 'fill-') : 'fill-slate-2')}>
                {deep ? `${w.intake} m ↓` : `${w.intake} m`}
              </text>
              {hit && <text x={cx} y={iy + 37} textAnchor="middle" className={clsx('text-[10px] font-semibold', RISK_TEXT[w.risk].replace('text-', 'fill-'))}>{w.risk} risk</text>}
            </g>
          )
        })}
      </svg>
      <p className="hud mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-5 rounded-sm bg-aqua/25" aria-hidden />{bandLabel} <span className="text-aqua">{p05.toFixed(1)}–{p95.toFixed(1)} m</span></span>
        <span className="inline-flex items-center gap-2"><span className="h-0 w-5 border-t border-dashed border-aqua" aria-hidden />median {p50.toFixed(1)} m</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-3.5 rounded-sm bg-white/30" aria-hidden />pump intake</span>
      </p>
    </div>
  )
}
