import NumberFlow from '@number-flow/react'
import clsx from 'clsx'
import { ArrowRight, Check } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../../components/story'
import { COUNT_TIMING, FreshLine } from '../../components/ui'
import BeforeAfter from '../../components/viz/BeforeAfter'
import DemandVsCapacity from '../../components/viz/DemandVsCapacity'
import { DEMO_RUN_ID } from '../../data/city'
import { ASSUMPTIONS, planProcurement, reactiveVsPlanned, rupeeParts, rupees, weekSummary } from '../../lib/procurement'
import { SAVINGS_HORIZON, usePlan } from './usePlan'

/*
 * Water Board · Command: money -> why -> this week's action (the purchase lives on Procurement).
 * 1 what planning saves this month (estimate) with the reactive vs planned comparison,
 * 2 why: next week's bookings against delivery capacity, 3 this week's fleet moves.
 * Every figure comes from src/lib/procurement.ts (or the API running the same method).
 */

const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')
const round100 = (v: number) => Math.round(v / 100) * 100
const MAX_MOVES = 4

const Tag = ({ children }: { children: ReactNode }) => <span className="hud rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">{children}</span>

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

export default function BoardCommand() {
  // The headline: 30-day savings at the default risk level. Procurement shows the same number from the same hook.
  const plan = usePlan(SAVINGS_HORIZON, 'P50')
  const local = useMemo(() => planProcurement(SAVINGS_HORIZON, 'P50'), [])
  const ba = useMemo(() => reactiveVsPlanned(local), [local])
  const w = useMemo(() => weekSummary(), [])
  const [done, setDone] = useState<Set<string>>(new Set())

  const saved = plan.savingsVsReactive
  const money = rupeeParts(Math.abs(saved))
  const growth = w.daily[w.daily.length - 1].p50 / w.daily[0].p50 - 1
  const shown = w.moves.slice(0, MAX_MOVES)
  const rest = w.moves.slice(MAX_MOVES)
  const tankersMoved = w.moves.reduce((s, m) => s + m.tankers, 0)
  const short = w.divisionsShort

  return (
    <div className="space-y-16">
      {/* ============ 1. Money ============ */}
      <section aria-labelledby="board-money" className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <p className="hud text-accent">HMWSSB · Planning cell</p>
          <FreshLine className="mt-1.5" iso={DEMO_RUN_ID} extra={<span>· Bookings simulated</span>} />
          <h1 id="board-money" className="mt-7 max-w-[12ch] font-display text-[clamp(44px,6.2vw,96px)] font-bold uppercase leading-[0.92] tracking-[-0.03em] text-slate" aria-label={`${rupees(Math.abs(saved))} ${saved >= 0 ? 'saved' : 'extra'} this month, estimate`}>
            {saved < 0 && <span className="block text-[0.5em] leading-none text-muted">Planning costs</span>}
            ₹<NumberFlow value={money.value} format={{ minimumFractionDigits: money.unit ? 1 : 0, maximumFractionDigits: 1 }} {...COUNT_TIMING} style={{ ['--number-flow-mask-height' as string]: '0.05em' }} />{money.unit && ` ${money.unit}`}{' '}
            {saved >= 0 ? 'saved this month' : 'more this month'}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Tag>Estimate</Tag>
            <p className="max-w-[48ch] text-lg leading-relaxed text-slate-2">
              {saved >= 0
                ? 'by planning tankers from the groundwater forecast instead of hiring in emergencies.'
                : 'than hiring in emergencies, because the extra cover costs more than the shortfall it prevents.'}
            </p>
          </div>
        </div>
        <div className="glass-top rounded-[20px] border border-line bg-surface p-6">
          <p className="hud mb-4 text-muted">Next {SAVINGS_HORIZON} days · all divisions · Estimate</p>
          <BeforeAfter
            rows={[
              { id: 'spend', label: 'Emergency spend', reactive: ba.emergencySpend.reactive, planned: ba.emergencySpend.planned, format: rupees },
              { id: 'lost', label: 'Bookings lost to private operators', reactive: ba.bookingsLost.reactive, planned: ba.bookingsLost.planned, format: (v) => `${n0(v)} / mo` },
              { id: 'backlog', label: 'Backlog', reactive: ba.backlogHours.reactive, planned: ba.backlogHours.planned, format: (v) => `${n0(v)} h` },
            ]}
          />
          <p className="mt-5 text-[13px] leading-relaxed text-muted">
            Reactive: today's fleet, every booking above it hired at {rupees(ASSUMPTIONS.emergencyHireCostPerTrip)} a trip. Planned: the recommended contract of {n0(plan.total.contractedTankers)} tankers, only the residual shortfall hired. {ASSUMPTIONS.backlogHoursPerUnfilledTrip} h of waiting per unfilled booking.
          </p>
        </div>
      </section>

      {/* ============ 2. Why ============ */}
      <Reveal>
        <SectionHead eyebrow="Why · next 7 days" title={`${short.length} division${short.length === 1 ? '' : 's'} short this week`} />
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]">
          <div className="min-w-0">
            <p className="num font-display text-[40px] font-bold leading-[1] tracking-[-0.02em] text-slate">~{n0(round100(w.bookings.p50))}</p>
            <p className="mt-1 text-[15px] text-slate-2">bookings a day · likely {n0(round100(w.bookings.p10))}–{n0(round100(w.bookings.p90))} · capacity {n0(w.capacity)}</p>
            {short.length > 0 && <p className="mt-4 text-[15px] text-slate-2"><span className="font-semibold text-risk-high">Short:</span> {short.join(', ')}. The city has the trucks; they are in the wrong places.</p>}
            <p className="mt-4 flex flex-wrap items-center gap-2 text-[15px] text-slate-2">
              <span>Bookings rise as the water table falls: demand climbs about {Math.round(growth * 100)}% over the next 7 days.</span>
              <Tag>Model estimate</Tag>
            </p>
          </div>
          <div className="glass-top rounded-[20px] border border-line bg-surface p-5">
            <DemandVsCapacity days={w.daily} capacity={w.capacity} />
          </div>
        </div>
      </Reveal>

      {/* ============ 3. This week ============ */}
      <Reveal>
        <SectionHead
          id="rebalance"
          eyebrow={`This week · ${tankersMoved} tankers · ${w.moves.length} moves`}
          title="Rebalance the fleet"
          action={<Link to="/map" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-accent transition-colors duration-150 hover:text-slate">See on map <ArrowRight size={16} aria-hidden /></Link>}
        />
        <ul className="space-y-2.5">
          {shown.map((m) => {
            const id = `${m.from}->${m.to}`
            const isDone = done.has(id)
            return (
              <li key={id} className={clsx('glass-top grid items-center gap-x-6 gap-y-2 rounded-[20px] border border-line bg-surface px-5 py-4 transition-opacity duration-200 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]', isDone && 'opacity-60')}>
                <p className="min-w-0 text-[15px] text-slate">
                  <span className="font-medium">{m.from}</span> <ArrowRight size={15} className="mx-1 inline text-accent" aria-label="to" /> <span className="font-medium">{m.to}</span>
                </p>
                <p className="num text-[15px] text-slate"><span className="font-semibold">{m.tankers}</span> <span className="text-slate-2">tanker{m.tankers === 1 ? '' : 's'}</span></p>
                <p className="num text-[15px] text-slate-2">covers <span className="font-semibold text-slate">{m.tripsCovered}</span> trips/day</p>
                <button
                  onClick={() => setDone((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })}
                  aria-pressed={isDone}
                  className={clsx('inline-flex h-9 items-center justify-self-start gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-[transform,color,background-color,border-color] duration-150 ease-out-strong active:scale-[0.97] sm:justify-self-end', isDone ? 'border-accent/50 bg-accent/15 text-slate' : 'border-line text-slate-2 hover:border-line-strong hover:text-slate')}
                >
                  {isDone && <Check size={15} aria-hidden />}{isDone ? 'Done' : 'Mark done'}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-sm text-muted">
          {rest.length > 0 && <>Plus {rest.length} smaller move{rest.length === 1 ? '' : 's'} ({rest.reduce((s, m) => s + m.tankers, 0)} tankers: {rest.map((m) => `${m.from} → ${m.to}`).join(', ')}), shown on the map. </>}
          Moves are chosen one tanker at a time where they cut the most unfilled bookings, and stop before a lending division would lose more than the receiver gains.
        </p>
      </Reveal>
    </div>
  )
}
