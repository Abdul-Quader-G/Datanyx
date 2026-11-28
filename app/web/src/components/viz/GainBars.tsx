import clsx from 'clsx'
import { inr } from '../../lib/format'
import { useOnce } from './useOnce'

export interface Gain { id: string; title: string; detail: string; p10: number; p50: number; p90: number; cost: number; season: string }

/** One gain bar: solid bar = median days gained, whiskers = likely range. Grows once (500ms). */
export function GainBar({ p10, p50, p90, max = 30, strong, on, delay = 0 }: { p10: number; p50: number; p90: number; max?: number; strong?: boolean; on: boolean; delay?: number }) {
  const X = (v: number) => `${(Math.min(v, max) / max) * 100}%`
  return (
    <span className="relative block h-3" aria-hidden>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line" />
      {p50 > 0 && (
        <>
          <span className={clsx('absolute inset-y-0 left-0 origin-left rounded-full transition-transform duration-500 ease-out-strong', strong ? 'bg-aqua' : 'bg-aqua/50')} style={{ width: X(p50), transform: on ? 'scaleX(1)' : 'scaleX(0)', transitionDelay: `${delay}ms` }} />
          <span className="absolute top-1/2 h-px -translate-y-1/2 bg-slate-2" style={{ left: X(p10), width: `calc(${X(p90)} - ${X(p10)})` }} />
          <span className="absolute top-0 h-3 w-px bg-slate-2" style={{ left: X(p10) }} />
          <span className="absolute top-0 h-3 w-px bg-slate-2" style={{ left: X(p90) }} />
        </>
      )}
    </span>
  )
}

/**
 * The recommended actions as cards in a row: name, gain bar (median + range), cost and how to do it.
 * The cheapest action that actually gains days gets the accent border.
 */
export default function GainBars({ items, max = 30 }: { items: Gain[]; max?: number }) {
  const { ref, on } = useOnce<HTMLUListElement>()
  const best = [...items].filter((g) => g.p50 > 0).sort((a, b) => a.cost - b.cost || b.p50 - a.p50)[0]?.id
  return (
    <ul ref={ref} className="grid gap-4 md:grid-cols-3">
      {items.map((g, i) => {
        const isBest = g.id === best
        const label = g.p50 > 0
          ? `${g.title}: plus ${g.p50} days before Borewell 2 fails (likely ${g.p10} to ${g.p90}), costs ${inr(g.cost)}${isBest ? '. Best value' : ''}`
          : `${g.title}: no extra days this summer, helps ${g.season.toLowerCase()}, costs ${inr(g.cost)}`
        return (
          <li key={g.id} aria-label={label} className={clsx('glass-top flex flex-col rounded-[20px] border bg-surface p-5', isBest ? 'border-accent/60' : 'border-line')}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-lg font-bold leading-6 text-slate">{g.title}</p>
              {isBest && <span className="hud shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">Best value</span>}
            </div>
            <div className="mt-4">
              <p className="num text-slate-2">
                {g.p50 > 0
                  ? <><span className="font-display text-3xl font-bold text-slate">+{g.p50}</span> <span className="text-sm">days · likely {g.p10}–{g.p90}</span></>
                  : <><span className="font-display text-3xl font-bold text-slate">+0</span> <span className="text-sm">days now · {g.season.toLowerCase()}</span></>}
              </p>
              <div className="mt-3"><GainBar p10={g.p10} p50={g.p50} p90={g.p90} max={max} strong={isBest} on={on} delay={i * 60} /></div>
              <p className="hud mt-1.5 flex justify-between text-[10px] text-muted" aria-hidden><span>0</span><span>{max} days</span></p>
            </div>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-2">{g.detail}</p>
            <p className="mt-4 border-t border-line pt-3 text-sm text-muted">Cost <span className="num ml-1 font-display text-lg font-bold text-slate">{inr(g.cost)}</span></p>
          </li>
        )
      })}
    </ul>
  )
}
