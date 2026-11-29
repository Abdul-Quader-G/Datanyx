import clsx from 'clsx'
import { RotateCcw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Card, Details, FreshLine, Segmented } from '../../components/ui'
import CostCurve from '../../components/viz/CostCurve'
import { DEMO_RUN_ID } from '../../data/city'
import { ASSUMPTIONS, ASSUMPTION_META, rupees, type Assumptions, type RiskLevel } from '../../lib/procurement'
import { formatProb } from '../../lib/format'
import { SAVINGS_HORIZON, usePlan } from './usePlan'

/*
 * Water Board · Procurement: next month's purchase. "Contract ~X tankers a day", and what that saves against
 * reactive hiring over 30 days (the same figure as the Command hero at the selected risk level). Everything
 * updates live from src/lib/procurement.ts (or the API running the same method).
 */

const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')
const Tag = ({ children }: { children: ReactNode }) => <span className="hud rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">{children}</span>
const sourceTag = (s: string) => (s.startsWith('HMWSSB') ? 'HMWSSB tariff' : 'Assumption')

export default function BoardProcurement() {
  const [horizon, setHorizon] = useState<'14' | '30'>('30')
  const [risk, setRisk] = useState<RiskLevel>('P50')
  const [a, setA] = useState<Assumptions>(ASSUMPTIONS)
  const plan = usePlan(+horizon, risk, a)
  const month = usePlan(SAVINGS_HORIZON, risk, a) // headline savings: always 30 days, like the Command hero
  const t = plan.total
  const saved = month.savingsVsReactive
  const edited = (Object.keys(ASSUMPTIONS) as (keyof Assumptions)[]).some((k) => a[k] !== ASSUMPTIONS[k])
  const delta = t.contractedTankers - Math.round(t.currentTankers)

  return (
    <div className="space-y-12">
      {/* Hero: the purchase and what it saves */}
      <section aria-labelledby="proc-result">
        <p className="hud text-accent">Procurement · next {horizon} days · {risk}</p>
        <FreshLine className="mt-1.5" iso={DEMO_RUN_ID} label="Forecast run" extra={<span>· Bookings simulated</span>} />
        <h1 id="proc-result" className="mt-7 font-display text-[clamp(44px,6vw,92px)] font-bold uppercase leading-[0.92] tracking-[-0.03em] text-slate">
          Contract ~{n0(t.contractedTankers)} tankers a day
        </h1>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <p className={clsx('num font-display text-[28px] font-bold leading-9', saved >= 0 ? 'text-sky' : 'text-amber')}>
            {rupees(Math.abs(saved))} {saved >= 0 ? 'cheaper' : 'more'} than reactive hiring
          </p>
          <Tag>Estimate · {SAVINGS_HORIZON} days</Tag>
        </div>
        <p className="num mt-3 text-lg text-slate-2">
          {n0(t.contractedTrips)} trips a day · {delta >= 0 ? '+' : '−'}{n0(Math.abs(delta))} on today's {n0(t.currentTankers)} tankers · expected cost {rupees(t.totalCost)} over {horizon} days
          {saved < 0 && <span className="block text-[15px] text-muted">At {risk} the extra cover costs more than the emergency hire it prevents; P50 is the cheapest.</span>}
        </p>
      </section>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div>
          <p className="hud mb-2 text-muted">Horizon</p>
          <Segmented label="Horizon" value={horizon} onChange={setHorizon} options={[{ value: '14', label: '14 days' }, { value: '30', label: '30 days' }]} />
        </div>
        <div>
          <p className="hud mb-2 text-muted">Shortage risk we accept</p>
          <Segmented<RiskLevel> label="Shortage risk we accept" value={risk} onChange={setRisk} options={[{ value: 'P50', label: 'P50' }, { value: 'P75', label: 'P75' }, { value: 'P90', label: 'P90' }]} />
        </div>
        <p className="max-w-md text-sm text-muted">P90 means the fleet covers demand up to its 90th percentile on an average day (a 10% chance of running short). The recommendation never goes below the cheapest fleet.</p>
      </div>

      {/* Cost curve */}
      <Card title="Cost by fleet size" subtitle="Contract cost rises with the fleet; expected emergency hire falls. The total is lowest at the sweet spot.">
        <CostCurve curve={plan.costCurve} recommended={t.contractedTankers} current={t.currentTankers} sweetSpot={plan.sweetSpot} />
        <p className="hud mt-2 text-muted">
          Sweet spot ~{n0(plan.sweetSpot.tankers)} tankers · {rupees(plan.sweetSpot.total)} over {horizon} days · shortage chance {formatProb(1 - plan.criticalRatio).toLowerCase()} on an average day
        </p>
      </Card>

      {/* How we calculated this (collapsed) */}
      <Details summary={<span className="flex items-center gap-2">How we calculated this <span className="hud text-[10px] text-muted">{edited ? 'edited' : 'defaults'}</span></span>}>
        <ul className="max-w-[72ch] list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-2">
          <li>Each division's daily bookings come from its forecast: the middle is the P50 and the spread comes from the P10–P90 range.</li>
          <li>A contracted tanker is paid for every day, used or not. Bookings above the contracted fleet are hired at emergency rates.</li>
          <li>The cheapest fleet contracts up to where the chance of running short equals (emergency − contract) ÷ emergency. The risk level sets a floor above that.</li>
          <li>"Reactive hiring" keeps today's fleet and hires every booking above it at the emergency rate. The saving is its cost minus the planned cost.</li>
        </ul>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(ASSUMPTION_META) as (keyof Assumptions)[]).map((k) => {
            const m = ASSUMPTION_META[k]
            const tag = sourceTag(m.source)
            return (
              <label key={k} htmlFor={`as-${k}`} className="rounded-[14px] border border-line p-4">
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-slate">{m.label}</span>
                  <span className={clsx('hud shrink-0 rounded-full border px-2 py-0.5 text-[10px]', tag === 'HMWSSB tariff' ? 'border-sky/40 text-sky' : 'border-line text-muted')}>{tag}</span>
                </span>
                <span className="mt-2 flex items-center gap-2">
                  <input
                    id={`as-${k}`}
                    type="number"
                    min={m.min}
                    step={m.step}
                    value={a[k]}
                    onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= m.min) setA({ ...a, [k]: v }) }}
                    className="num h-10 w-28 rounded-[12px] border border-line bg-canvas px-3 text-[15px] text-slate focus:border-accent/60 focus:outline-none"
                  />
                  <span className="text-[13px] text-muted">{m.unit}</span>
                </span>
              </label>
            )
          })}
        </div>
        <button onClick={() => setA(ASSUMPTIONS)} disabled={!edited} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors duration-150 hover:text-slate disabled:cursor-default disabled:text-muted">
          <RotateCcw size={14} aria-hidden /> Reset
        </button>
        <p className="hud mt-4 text-muted">Demand from JalRakShak's division forecasts (bookings simulated). Costs are estimates based on these values.</p>
      </Details>
    </div>
  )
}
