import clsx from 'clsx'
import { useOnce } from './useOnce'

export interface BeforeAfterRow {
  id: string
  label: string
  reactive: number
  planned: number
  /** Formats a value for display, e.g. rupees or "12,976 / month" */
  format: (v: number) => string
}

/**
 * Before / after, one row per measure: a pair of horizontal bars on the row's own scale, reactive hiring today
 * (ember) against planning with JalRakShak (sky), each with its exact value, plus the % change.
 * Bars grow once when the graphic first comes into view (600ms strong ease-out, transform only, a short
 * stagger); with reduced motion they render at their final length.
 */
export default function BeforeAfter({ rows, beforeLabel = 'Reactive (today)', afterLabel = 'With JalRakShak', className }: { rows: BeforeAfterRow[]; beforeLabel?: string; afterLabel?: string; className?: string }) {
  const { ref, on } = useOnce<HTMLDivElement>()
  return (
    <div ref={ref} className={className}>
      <p className="hud flex flex-wrap gap-x-5 gap-y-1 text-muted" aria-hidden>
        <span className="inline-flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-ember/80" />{beforeLabel}</span>
        <span className="inline-flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-sky" />{afterLabel}</span>
      </p>
      <ul className="mt-5 space-y-6">
        {rows.map((r, i) => {
          const max = Math.max(r.reactive, r.planned, 1e-9)
          const change = r.reactive > 0 ? (r.planned - r.reactive) / r.reactive : 0
          const pct = Math.round(Math.abs(change) * 100)
          const lower = change <= 0
          return (
            <li key={r.id} aria-label={`${r.label}: ${beforeLabel.toLowerCase()} ${r.format(r.reactive)}, ${afterLabel.toLowerCase()} ${r.format(r.planned)}, ${pct}% ${lower ? 'lower' : 'higher'}. Estimate.`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[15px] font-medium text-slate">{r.label}</p>
                <p className={clsx('num font-display text-xl font-bold leading-none', lower ? 'text-sky' : 'text-ember')} aria-hidden>
                  {lower ? '−' : '+'}{pct}%
                </p>
              </div>
              <div className="mt-2.5 space-y-1.5" aria-hidden>
                {([['reactive', r.reactive], ['planned', r.planned]] as const).map(([k, v], j) => (
                  <div key={k} className="grid grid-cols-[minmax(0,1fr)_96px] items-center gap-3">
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.05]">
                      <span
                        className={clsx('block h-full origin-left rounded-full transition-transform duration-[600ms] ease-out-strong', k === 'reactive' ? 'bg-ember/80' : 'bg-sky')}
                        style={{ width: `${(v / max) * 100}%`, transform: on ? 'scaleX(1)' : 'scaleX(0)', transitionDelay: on ? `${i * 70 + j * 40}ms` : '0ms' }}
                      />
                    </div>
                    <span className={clsx('num text-right text-[13px]', k === 'reactive' ? 'text-slate-2' : 'font-semibold text-slate')}>{r.format(v)}</span>
                  </div>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
