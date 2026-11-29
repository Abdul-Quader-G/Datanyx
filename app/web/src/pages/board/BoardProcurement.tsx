import clsx from 'clsx'
import { RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Card, Details, PageHeader, Segmented, td, th } from '../../components/ui'
import CostCurve from '../../components/viz/CostCurve'
import { DEMO_RUN_ID } from '../../data/city'
import { apiPost } from '../../lib/api'
import { ASSUMPTIONS, ASSUMPTION_META, planProcurement, rupees, type Assumptions, type Plan, type RiskLevel } from '../../lib/procurement'

/*
 * Water Board · Procurement: how many tankers to contract. Everything is computed live from the division
 * forecasts and the editable assumptions (src/lib/procurement.ts explains the method).
 */

const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')

export default function BoardProcurement() {
  const [horizon, setHorizon] = useState<'14' | '30'>('30')
  const [risk, setRisk] = useState<RiskLevel>('P50')
  const [a, setA] = useState<Assumptions>(ASSUMPTIONS)
  // The local plan appears instantly; the API's plan (same method, pipeline/procurement.py) replaces it when it arrives.
  const local = useMemo(() => planProcurement(+horizon, risk, a), [horizon, risk, a])
  const key = `${horizon}|${risk}|${JSON.stringify(a)}`
  const [live, setLive] = useState<{ key: string; plan: Plan } | null>(null)
  useEffect(() => {
    let alive = true
    const t = window.setTimeout(() => {
      apiPost<Plan>('/api/procurement', { horizon_days: +horizon, risk_level: risk, assumptions: a }).then((p) => { if (alive && p) setLive({ key, plan: p }) })
    }, 300)
    return () => { alive = false; window.clearTimeout(t) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const plan = live?.key === key ? live.plan : local
  const t = plan.total
  const cheaper = plan.savingsVsReactive >= 0
  const edited = (Object.keys(ASSUMPTIONS) as (keyof Assumptions)[]).some((k) => a[k] !== ASSUMPTIONS[k])
  const rows = [...plan.divisions].sort((x, y) => y.expectedUnmetTrips - x.expectedUnmetTrips)
  const delta = t.contractedTankers - Math.round(t.currentTankers)

  return (
    <div className="space-y-12">
      <PageHeader title="How many tankers should we contract for next month?" fresh={{ iso: DEMO_RUN_ID, label: 'Forecast run', kind: 'Simulated' }}>
        Too many and we pay for idle trucks. Too few and we hire at emergency rates while bookings pile up. This finds the cheapest balance.
      </PageHeader>

      {/* Controls */}
      <div className="-mt-4 flex flex-wrap items-end gap-x-8 gap-y-4">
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

      {/* Hero result */}
      <section aria-labelledby="proc-result" className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p className="hud text-accent">Recommendation · {horizon} days · {risk}</p>
          <h2 id="proc-result" className="mt-3 font-display text-[clamp(40px,5.6vw,80px)] font-bold leading-[0.95] tracking-[-0.03em] text-slate">
            Contract ~{n0(t.contractedTankers)} tankers a day
          </h2>
          <p className="num mt-4 text-lg text-slate-2">
            {n0(t.contractedTrips)} trips a day · {delta >= 0 ? '+' : '−'}{n0(Math.abs(delta))} on today's {n0(t.currentTankers)} tankers
          </p>
        </div>
        <div className="glass-top grid grid-cols-2 gap-6 rounded-[20px] border border-line bg-surface px-6 py-5">
          <div>
            <p className="hud text-muted">Expected total cost</p>
            <p className="num mt-1 font-display text-3xl font-bold text-slate">{rupees(t.totalCost)}</p>
            <p className="hud mt-1 text-[10px] text-muted">Estimate · {horizon} days</p>
          </div>
          <div>
            <p className="hud text-muted">{cheaper ? 'Cheaper than reactive hiring' : 'More than reactive hiring'}</p>
            <p className={clsx('num mt-1 font-display text-3xl font-bold', cheaper ? 'text-risk-low' : 'text-risk-med')}>{rupees(Math.abs(plan.savingsVsReactive))}</p>
            <p className="hud mt-1 text-[10px] text-muted">{cheaper ? 'Estimate' : 'Estimate · the extra cover costs this'}</p>
          </div>
        </div>
      </section>

      {/* Cost curve */}
      <Card title="Cost by fleet size" subtitle="Contract cost rises with the fleet; expected emergency hire falls. The total is lowest at the sweet spot.">
        <CostCurve curve={plan.costCurve} recommended={t.contractedTankers} current={t.currentTankers} sweetSpot={plan.sweetSpot} />
        <p className="hud mt-2 text-muted">
          Sweet spot ~{n0(plan.sweetSpot.tankers)} tankers · {rupees(plan.sweetSpot.total)} · shortage chance {Math.round((1 - plan.criticalRatio) * 100)}% on an average day (newsvendor ratio {plan.criticalRatio.toFixed(2)})
        </p>
      </Card>

      {/* By division */}
      <Card title="By division" subtitle="Sorted by expected shortfall over the horizon" bodyClass="!px-0 !pb-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-y border-line bg-soft/60">
              <tr>
                <th className={clsx(th, 'pl-6')}>Division</th>
                <th className={th}>Forecast demand / day</th>
                <th className={th}>Recommended contract</th>
                <th className={th}>Expected shortfall</th>
                <th className={clsx(th, 'pr-6 text-right')}>Expected cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((d) => (
                <tr key={d.division}>
                  <td className={clsx(td, 'pl-6 font-medium')}>{d.division}</td>
                  <td className={td}><span className="num font-semibold">{n0(d.demand.p50)}</span> <span className="num text-[13px] text-muted">likely {n0(d.demand.p10)}–{n0(d.demand.p90)}</span></td>
                  <td className={td}><span className="num font-semibold">{n0(d.contractedTankers)} tankers</span> <span className="num text-[13px] text-muted">{n0(d.contractedTrips)} trips · now {n0(d.currentTrips)}</span></td>
                  <td className={td}><span className={clsx('num font-semibold', d.expectedUnmetTrips >= 1 ? 'text-risk-high' : 'text-slate-2')}>{n0(d.expectedUnmetTrips)} trips</span></td>
                  <td className={clsx(td, 'num pr-6 text-right')}>{rupees(d.totalCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Assumptions */}
      <Details defaultOpen summary={<span className="flex items-center gap-2">Assumptions <span className="hud text-[10px] text-muted">{edited ? 'edited' : 'defaults'}</span></span>}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(ASSUMPTION_META) as (keyof Assumptions)[]).map((k) => {
            const m = ASSUMPTION_META[k]
            return (
              <label key={k} htmlFor={`as-${k}`} className="rounded-[14px] border border-line p-4">
                <span className="block text-sm font-medium text-slate">{m.label}</span>
                <span className="hud mt-0.5 block text-[10px] text-muted">{m.source}</span>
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
      </Details>

      <p className="hud text-muted">Demand from JalRakShak's division forecasts. Costs are estimates based on the assumptions above.</p>
    </div>
  )
}
