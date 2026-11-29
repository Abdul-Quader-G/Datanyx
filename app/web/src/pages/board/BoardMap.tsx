import clsx from 'clsx'
import { ArrowRight, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FreshLine } from '../../components/ui'
import DivisionShortfallMap, { type DivisionPoint } from '../../components/viz/DivisionShortfallMap'
import { CELLS, DEMO_RUN_ID, DIVISIONS } from '../../data/city'
import { DIVISION_FORECASTS } from '../../data/operations'
import { ASSUMPTIONS, expectedShortfall, weekSummary } from '../../lib/procurement'

/*
 * Water Board · Groundwater map (role = board): division-level tanker shortfall over the next 72 hours and this
 * week's rebalance moves, the same moves as on Command (weekSummary in src/lib/procurement.ts).
 * Residents' and planners' maps are unchanged (MapPage renders this only for the board role).
 */

const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')

export default function BoardMap() {
  const w = useMemo(() => weekSummary(), [])
  const [sel, setSel] = useState<string | null>(null)
  const forecasts = useMemo(() => new Map(DIVISION_FORECASTS.map((d) => [d.division, d])), [])
  const divisions: DivisionPoint[] = useMemo(() => DIVISIONS.filter((d) => forecasts.has(d.name)).map((d) => ({
    name: d.name, lat: d.lat, lng: d.lng, shortfall: expectedShortfall(forecasts.get(d.name)!, 3),
  })), [forecasts])
  const ranked = [...divisions].sort((a, b) => b.shortfall - a.shortfall)
  const f = sel ? forecasts.get(sel) : null
  const d72 = f ? f.forecast.slice(0, 3) : []
  const mean = (k: 'p10' | 'p50' | 'p90') => d72.reduce((s, x) => s + x[k], 0) / Math.max(1, d72.length)
  const movesIn = w.moves.filter((m) => m.to === sel)
  const movesOut = w.moves.filter((m) => m.from === sel)
  const shortSel = divisions.find((d) => d.name === sel)?.shortfall ?? 0
  const trips = ASSUMPTIONS.tripsPerTankerPerDay

  return (
    <div>
      <div className="mb-8">
        <p className="hud text-accent">Groundwater map · tanker fleet</p>
        <FreshLine className="mt-1.5" iso={DEMO_RUN_ID} extra={<span>· Bookings simulated</span>} />
        <h1 className="mt-5 font-display text-[clamp(36px,4.4vw,64px)] font-bold uppercase leading-[0.95] tracking-[-0.03em] text-slate">Where the fleet is short</h1>
        <p className="mt-3 max-w-[70ch] text-md leading-relaxed text-muted">Each division is coloured by its expected shortfall over the next 72 hours: the bookings above its delivery capacity if demand runs high. Arrows are this week's moves.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <DivisionShortfallMap cells={CELLS} divisions={divisions} moves={w.moves} selected={sel} onSelect={setSel} className="h-[620px]" />

        <aside className="glass-top rounded-[20px] border border-line bg-surface p-5" aria-live="polite">
          {f ? (
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="hud text-accent">Division</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate">{sel}</h2>
                </div>
                <button onClick={() => setSel(null)} aria-label="Close division details" className="grid h-9 w-9 place-items-center rounded-full border border-line text-slate-2 transition-[transform,color] duration-150 ease-out-strong hover:text-slate active:scale-[0.97]"><X size={16} /></button>
              </div>
              <dl className="mt-5 space-y-4">
                <div>
                  <dt className="text-sm text-muted">Forecast bookings · next 72 h</dt>
                  <dd className="num mt-0.5 text-xl font-semibold text-slate">{n0(mean('p50'))} <span className="text-[15px] font-normal text-slate-2">a day · likely {n0(mean('p10'))}–{n0(mean('p90'))}</span></dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">Delivery capacity</dt>
                  <dd className="num mt-0.5 text-xl font-semibold text-slate">{n0(f.capacity)} <span className="text-[15px] font-normal text-slate-2">trips a day · ~{n0(f.capacity / trips)} tankers</span></dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">Expected shortfall · 72 h</dt>
                  <dd className={clsx('num mt-0.5 text-xl font-semibold', shortSel >= 1 ? 'text-risk-high' : 'text-slate')}>{n0(shortSel)} <span className="text-[15px] font-normal text-slate-2">bookings</span></dd>
                </div>
              </dl>
              <p className="hud mt-6 text-muted">Moves this week</p>
              {movesIn.length + movesOut.length === 0 ? (
                <p className="mt-2 text-[15px] text-slate-2">{shortSel >= 1 ? 'None: on a typical day this division is covered; the shortfall appears only if demand runs high.' : 'None: this division has the trucks it needs.'}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {movesIn.map((m) => <li key={`in-${m.from}`} className="text-[15px] text-slate"><span className="num font-semibold text-sky">+{m.tankers}</span> from {m.from} <span className="num text-slate-2">· {m.tripsCovered} trips/day</span></li>)}
                  {movesOut.map((m) => <li key={`out-${m.to}`} className="text-[15px] text-slate"><span className="num font-semibold text-slate-2">−{m.tankers}</span> to {m.to} <span className="num text-slate-2">· {m.tripsCovered} trips/day</span></li>)}
                </ul>
              )}
            </div>
          ) : (
            <div>
              <p className="hud text-accent">This week · {w.moves.reduce((s, m) => s + m.tankers, 0)} tankers</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate">Rebalance moves</h2>
              <ul className="mt-4 space-y-2">
                {w.moves.map((m) => (
                  <li key={`${m.from}-${m.to}`} className="flex items-center justify-between gap-3 text-[15px] text-slate">
                    <span className="min-w-0"><button onClick={() => setSel(m.from)} className="hover:text-accent">{m.from}</button> <ArrowRight size={14} className="mx-0.5 inline text-accent" aria-label="to" /> <button onClick={() => setSel(m.to)} className="hover:text-accent">{m.to}</button></span>
                    <span className="num shrink-0 font-semibold text-sky">{m.tankers}</span>
                  </li>
                ))}
              </ul>
              <p className="hud mt-6 text-muted">Shortfall · next 72 h</p>
              <ul className="mt-2 space-y-1">
                {ranked.map((d) => (
                  <li key={d.name}>
                    <button onClick={() => setSel(d.name)} className="flex w-full items-center justify-between gap-3 rounded-[10px] px-2 py-1.5 text-left text-[15px] text-slate transition-colors duration-150 hover:bg-white/[0.04]">
                      <span>{d.name}</span><span className={clsx('num', d.shortfall >= 1 ? 'font-semibold text-risk-high' : 'text-muted')}>{n0(d.shortfall)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-muted">Click a division on the map for its forecast, capacity and moves.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
