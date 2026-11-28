import clsx from 'clsx'
import { ArrowRight, Check, Truck } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../../components/story'
import { Button, ConfidenceBadge, Details, FreshLine, SectionTitle } from '../../components/ui'
import DemandVsCapacity from '../../components/viz/DemandVsCapacity'
import RebalanceSchematic from '../../components/viz/RebalanceSchematic'
import { useOnce } from '../../components/viz/useOnce'
import { CELLS, DEMO_RUN_ID } from '../../data/city'
import { ASSUMPTIONS, rupees, weekSummary } from '../../lib/procurement'
import PriorityDetails, { recommendedAction } from './BoardPriorities'
import TankerDetails from './BoardTankers'

/*
 * Water Board · Command (DESIGN.md §15): one screen, four blocks.
 * 1 the week's demand vs capacity, 2 what planning is worth (estimates), 3 this week's fleet moves,
 * 4 where to act first. Everything else sits in one collapsed Details section.
 * All figures come from the division forecasts + the procurement assumptions (src/lib/procurement.ts).
 */

const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')
const round100 = (v: number) => Math.round(v / 100) * 100

function SectionHead({ id, eyebrow, title, action }: { id?: string; eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <div id={id} className="mb-6 flex scroll-mt-32 flex-wrap items-end justify-between gap-3">
      <div>
        <p className="hud text-accent">{eyebrow}</p>
        <h2 className="mt-2 font-display text-[28px] font-bold leading-9 tracking-[-0.01em] text-slate sm:text-[32px] sm:leading-10">{title}</h2>
      </div>
      {action}
    </div>
  )
}

const Estimate = () => <span className="hud rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">Estimate</span>

function MoneyCard({ title, value, sub, children, label }: { title: string; value: string; sub: string; children: ReactNode; label: string }) {
  return (
    <div className="glass-top flex flex-col rounded-[20px] border border-line bg-surface p-5" aria-label={label}>
      <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-2">{title}</p><Estimate /></div>
      <p className="num mt-2 font-display text-[32px] font-bold leading-10 text-slate">{value}</p>
      <p className="text-[13px] text-muted">{sub}</p>
      <div className="mt-4 flex-1">{children}</div>
    </div>
  )
}

export default function BoardCommand() {
  const w = useMemo(() => weekSummary(), [])
  const [done, setDone] = useState<Set<number>>(new Set())
  const { ref: moneyRef, on } = useOnce<HTMLDivElement>()
  const top = useMemo(() => [...CELLS].sort((a, b) => b.pri - a.pri).slice(0, 5), [])

  const filledByMoves = Math.max(0, w.unfilledBefore - w.unfilledAfter)
  const alreadyFilled = w.bookingsWeek - w.unfilledBefore
  const pctOf = (v: number, of: number) => `${Math.max(0, Math.min(100, (v / of) * 100))}%`
  const backlogShare = w.unfilledBefore > 0 ? filledByMoves / w.unfilledBefore : 0
  const R = 26, C = 2 * Math.PI * R
  const tankersMoved = w.moves.reduce((s, m) => s + m.tankers, 0)

  return (
    <div className="space-y-16">
      {/* ============ 1. Hero: demand vs capacity this week ============ */}
      <section aria-labelledby="board-hero" className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="min-w-0">
          <p className="hud text-accent">HMWSSB · Planning cell</p>
          <FreshLine className="mt-1.5" iso={DEMO_RUN_ID} extra={<span>· Bookings data simulated</span>} />
          <h1 id="board-hero" className="mt-7 font-display text-[clamp(44px,6.4vw,92px)] font-bold uppercase leading-[0.92] tracking-[-0.03em] text-slate">
            ~{n0(round100(w.bookings.p50))} bookings a day
          </h1>
          <p className="num mt-4 text-lg text-slate-2">likely {n0(round100(w.bookings.p10))}–{n0(round100(w.bookings.p90))} · capacity {n0(w.capacity)}</p>
          <p className="mt-2 text-lg text-slate-2">
            <span className="font-semibold text-risk-high">{w.divisionsShort.length} divisions short this week</span>: {w.divisionsShort.join(', ')}. The city has the trucks; they are in the wrong places.
          </p>
          <Button
            variant="primary"
            icon={Truck}
            className="mt-6 h-12 px-6 text-[15px]"
            onClick={() => document.getElementById('rebalance')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })}
          >
            Rebalance fleet
          </Button>
        </div>
        <div className="glass-top rounded-[20px] border border-line bg-surface p-5">
          <p className="hud mb-3 text-muted">All divisions · next 7 days</p>
          <DemandVsCapacity days={w.daily} capacity={w.capacity} />
        </div>
      </section>

      {/* ============ 2. Money row ============ */}
      <Reveal>
        <SectionHead eyebrow="This week, if the plan is followed" title="What planning is worth" />
        <div ref={moneyRef} className="grid gap-4 md:grid-cols-3">
          <MoneyCard
            title="Revenue kept"
            value={rupees(w.revenueKept)}
            sub={`${n0(filledByMoves)} bookings filled by HMWSSB instead of private tankers`}
            label={`Revenue kept, estimate: ${rupees(w.revenueKept)}. Of ${n0(w.bookingsWeek)} bookings this week, ${n0(alreadyFilled)} are filled by today's fleet, ${n0(filledByMoves)} more by rebalancing, and about ${n0(w.unfilledAfter)} stay unfilled.`}
          >
            <div className="flex h-3 overflow-hidden rounded-full bg-soft" aria-hidden>
              <span className="h-full bg-aqua/40" style={{ width: pctOf(alreadyFilled, w.bookingsWeek) }} />
              <span className="h-full origin-left bg-aqua transition-transform duration-700 ease-out-strong" style={{ width: pctOf(filledByMoves, w.bookingsWeek), transform: on ? 'scaleX(1)' : 'scaleX(0)' }} />
              <span className="h-full bg-ember/70" style={{ width: pctOf(w.unfilledAfter, w.bookingsWeek) }} />
            </div>
            <p className="hud mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted" aria-hidden>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-aqua/40" />Filled</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-aqua" />+{n0(filledByMoves)} by moves</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-ember/70" />{n0(w.unfilledAfter)} unfilled</span>
            </p>
          </MoneyCard>

          <MoneyCard
            title="Emergency spend avoided"
            value={rupees(w.emergencyAvoided.saved)}
            sub="Planned fleet vs hiring private trucks as gaps appear"
            label={`Emergency spend avoided, estimate: ${rupees(w.emergencyAvoided.saved)}. Reactive hiring ${rupees(w.emergencyAvoided.reactive)} vs planned ${rupees(w.emergencyAvoided.planned)} for the week.`}
          >
            {(['reactive', 'planned'] as const).map((k) => (
              <div key={k} className="mb-2 last:mb-0">
                <div className="flex justify-between text-[13px]"><span className="text-muted">{k === 'reactive' ? 'Reactive hiring' : 'Planned'}</span><span className="num text-slate-2">{rupees(w.emergencyAvoided[k])}</span></div>
                <div className="mt-1 h-2.5 rounded-full bg-soft" aria-hidden>
                  <span className={clsx('block h-full origin-left rounded-full transition-transform duration-700 ease-out-strong', k === 'reactive' ? 'bg-ember/70' : 'bg-accent')} style={{ width: pctOf(w.emergencyAvoided[k], w.emergencyAvoided.reactive), transform: on ? 'scaleX(1)' : 'scaleX(0)' }} />
                </div>
              </div>
            ))}
          </MoneyCard>

          <MoneyCard
            title="Backlog avoided"
            value={`${n0(w.backlogHoursAvoided)} h`}
            sub={`${Math.round(backlogShare * 100)}% of the week's expected booking backlog`}
            label={`Backlog avoided, estimate: ${n0(w.backlogHoursAvoided)} hours of waiting, ${Math.round(backlogShare * 100)}% of the expected backlog this week.`}
          >
            <div className="flex items-center gap-4" aria-hidden>
              <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
                <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" className="stroke-white/[0.08]" />
                <circle cx="32" cy="32" r={R} fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={on ? C * (1 - backlogShare) : C} className="stroke-aqua transition-[stroke-dashoffset] duration-700 ease-out-strong" />
              </svg>
              <p className="text-[13px] leading-snug text-muted">{ASSUMPTIONS.backlogHoursPerUnfilledTrip} h of waiting per unfilled booking (assumption)</p>
            </div>
          </MoneyCard>
        </div>
      </Reveal>

      {/* ============ 3. Rebalance this week ============ */}
      <Reveal>
        <SectionHead id="rebalance" eyebrow={`${tankersMoved} tankers · ${w.moves.length} moves`} title="Rebalance this week" />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <ul className="space-y-2.5">
            {w.moves.map((m, i) => {
              const isDone = done.has(i)
              return (
                <li key={`${m.from}-${m.to}`} className={clsx('glass-top flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] border bg-surface px-5 py-3.5 transition-opacity duration-200', isDone ? 'border-line opacity-60' : 'border-line')}>
                  <p className="min-w-0 flex-1 text-[15px] text-slate">
                    <span className="font-medium">{m.from}</span> <ArrowRight size={15} className="mx-1 inline text-accent" aria-label="to" /> <span className="font-medium">{m.to}</span>
                    <span className="num ml-2 text-slate-2">· {m.tankers} tanker{m.tankers === 1 ? '' : 's'} · covers {m.tripsCovered} trips/day</span>
                  </p>
                  <button
                    onClick={() => setDone((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })}
                    aria-pressed={isDone}
                    className={clsx('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-[transform,color,background-color,border-color] duration-150 ease-out-strong active:scale-[0.97]', isDone ? 'border-accent/50 bg-accent/15 text-slate' : 'border-line text-slate-2 hover:border-line-strong hover:text-slate')}
                  >
                    {isDone && <Check size={15} aria-hidden />}{isDone ? 'Done' : 'Mark done'}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="glass-top rounded-[20px] border border-line bg-surface p-5">
            <RebalanceSchematic moves={w.moves} short={w.divisionsShort} done={done} />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">Moves are chosen one tanker at a time where they cut the most unfilled bookings, and stop before a lending division would lose more than the receiver gains.</p>
      </Reveal>

      {/* ============ 4. Where to act first ============ */}
      <Reveal>
        <SectionHead eyebrow="Groundwater priority · top 5" title="Where to act first" action={<Link to="/map" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-accent transition-colors duration-150 hover:text-slate">Open map <ArrowRight size={16} /></Link>} />
        <ul className="space-y-2.5">
          {top.map((c) => (
            <li key={c.h3} className="glass-top grid items-center gap-x-6 gap-y-3 rounded-[20px] border border-line bg-surface px-5 py-4 md:grid-cols-[minmax(0,180px)_minmax(0,220px)_110px_minmax(0,1fr)_auto]">
              <div className="min-w-0"><p className="font-display text-lg font-bold leading-6 text-slate">{c.locality}</p><p className="text-[13px] text-muted">{c.division}</p></div>
              <div aria-label={`Priority ${c.pri}, rank ${c.rank_p50}, likely ${c.rank_p10} to ${c.rank_p90}`}>
                <div className="flex items-baseline justify-between text-[13px]"><span className="num font-semibold text-slate">PRI {c.pri}</span><span className="num text-muted">rank {c.rank_p50} · likely {c.rank_p10}–{c.rank_p90}</span></div>
                <div className="mt-1.5 h-2 rounded-full bg-soft" aria-hidden><span className="block h-2 rounded-full bg-pri" style={{ width: `${c.pri}%` }} /></div>
              </div>
              <p className="num text-sm text-slate-2"><span className="font-semibold text-slate">{n0(c.pop)}</span> people</p>
              <p className="text-sm text-slate-2">{recommendedAction(c)}</p>
              <ConfidenceBadge band={c.ci_band} short />
            </li>
          ))}
        </ul>
      </Reveal>

      {/* ============ Everything else, tucked away ============ */}
      <section aria-label="Details">
        <Details summary={<span>Details: priority tools, division forecasts and alerts</span>}>
          <SectionTitle sub="Weights, filters, the full ranked list and the priority map">Priority tools</SectionTitle>
          <PriorityDetails />
          <SectionTitle sub="Bookings by division against delivery capacity">Division forecasts</SectionTitle>
          <TankerDetails />
        </Details>
      </section>
    </div>
  )
}
