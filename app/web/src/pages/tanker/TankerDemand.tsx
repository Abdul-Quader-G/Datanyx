import clsx from 'clsx'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BarChart3, Lock, TrendingUp, Truck } from 'lucide-react'
import { useState } from 'react'
import { DemandChart, Sparkline } from '../../components/charts'
import { Badge, Card, DataKind, Explain, Fresh, Kpi, PageHeader, Segmented, td, th } from '../../components/ui'
import { DATA_AS_OF, DIVISION_FORECASTS } from '../../data/operations'
import { pct } from '../../lib/format'

export default function TankerDemand() {
  const [sel, setSel] = useState('Gachibowli–Madhapur')
  const [horizon, setHorizon] = useState<'7' | '14' | '28'>('14')
  const d = DIVISION_FORECASTS.find((x) => x.division === sel)!
  const total = (i: number) => DIVISION_FORECASTS.reduce((s, x) => s + x.forecast[i].p50, 0)
  const rows = DIVISION_FORECASTS.map((x) => {
    const week = x.forecast.slice(7, 14).reduce((s, f) => s + f.p50, 0)
    const last7 = x.history.slice(-7).reduce((s, h) => s + h.bookings, 0)
    return { x, shift: week / last7 - 1, week }
  }).sort((a, b) => b.week - a.week)
  const myGap = DIVISION_FORECASTS.filter((x) => x.gap_72h > 0)

  return (
    <div>
      <PageHeader
        eyebrow="Tanker Intelligence · Sai Ram Water Carriers"
        title="Where will demand be next week?"
        meta={<><Fresh iso={DATA_AS_OF['Tanker bookings (HMWSSB)']} label="Bookings data" /><DataKind kind="Synthetic" /></>}
      >
        Forecast bookings by division so you can position your fleet before demand moves, at the authorised price.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={BarChart3} label="City bookings today" value={total(0)} context="Median forecast, all divisions" />
        <Kpi icon={Truck} label="Your fleet" value={18} unit="tankers" context="9 Gachibowli–Madhapur · 5 Serilingampally · 4 Kukatpally" />
        <Kpi icon={AlertTriangle} tone="alert" label="Divisions short in 72 h" value={myGap.length} context={myGap.map((g) => g.division).join(', ')} />
        <Kpi icon={TrendingUp} label="Demand anomalies" value={DIVISION_FORECASTS.filter((x) => x.anomaly).length} context="Kukatpally: unusual surge" />
      </div>

      <div className="mt-8 grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-5">
          <Card
            title={`${d.division}: bookings per day`}
            subtitle="The band shows the range we expect 8 days in 10 (P10–P90)"
            action={<>
              <select id="division" aria-label="Division" value={sel} onChange={(e) => setSel(e.target.value)} className="h-10 rounded-ctl border border-line bg-surface px-3 text-sm text-slate focus:border-emerald/50 focus:outline-none">
                {DIVISION_FORECASTS.map((x) => <option key={x.division}>{x.division}</option>)}
              </select>
              <Segmented label="Forecast horizon" value={horizon} onChange={setHorizon} options={[{ value: '7', label: '1 week' }, { value: '14', label: '2 weeks' }, { value: '28', label: '4 weeks' }]} />
            </>}
          >
            <div className="mb-3 flex flex-wrap gap-2">
              {d.anomaly && <Badge tone="amber"><TrendingUp size={14} /> Unusual surge on 3 of the last 5 days</Badge>}
              {d.gap_72h > 0 ? <Badge tone="red">{d.gap_72h} bookings short over 72 h · p {pct(d.p_gap)}</Badge> : <Badge tone="green">Capacity covers the next 72 h</Badge>}
            </div>
            <DemandChart d={d} horizon={+horizon} />
          </Card>

          <Card title="Next week by division" subtitle="Expected bookings 15–21 March, compared with the last 7 days" bodyClass="!px-0 !pb-2">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px]">
                <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Division</th><th className={th}>Last 4 weeks</th><th className={clsx(th, 'text-right')}>Next week</th><th className={clsx(th, 'pr-6 text-right')}>vs last 7 days</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {rows.map(({ x, shift, week }) => (
                    <tr key={x.division} onClick={() => setSel(x.division)} className={clsx('cursor-pointer transition-colors hover:bg-canvas', sel === x.division && 'bg-emerald-50/50')}>
                      <td className={clsx(td, 'pl-6 font-medium')}>{x.division}{x.anomaly && <span className="ml-2 text-xs font-semibold text-risk-med">surge</span>}</td>
                      <td className={clsx(td, 'w-40 py-2')}><Sparkline values={x.history.slice(-28).map((h) => h.bookings)} /></td>
                      <td className={clsx(td, 'num text-right')}>{week.toLocaleString('en-IN')}</td>
                      <td className={clsx(td, 'pr-6 text-right')}>
                        <span className={clsx('num inline-flex items-center gap-0.5 font-semibold', shift > 0.02 ? 'text-risk-high' : shift < -0.02 ? 'text-risk-low' : 'text-muted')}>
                          {shift > 0.005 ? <ArrowUpRight size={15} /> : shift < -0.005 ? <ArrowDownRight size={15} /> : null}{shift > 0 ? '+' : ''}{(shift * 100).toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Authorised price bands" subtitle="Set by the Water Board, per trip" bodyClass="!px-0 !pb-2">
            <table className="w-full">
              <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Division</th><th className={clsx(th, 'text-right')}>5 kL</th><th className={clsx(th, 'pr-6 text-right')}>10 kL</th></tr></thead>
              <tbody className="divide-y divide-line">
                {DIVISION_FORECASTS.map((x) => (
                  <tr key={x.division}><td className={clsx(td, 'pl-6')}>{x.division}</td><td className={clsx(td, 'num whitespace-nowrap px-2 text-right')}>₹{x.price_band.kl5[0]}–{x.price_band.kl5[1]}</td><td className={clsx(td, 'num whitespace-nowrap pr-6 text-right')}>₹{x.price_band.kl10[0].toLocaleString('en-IN')}–{x.price_band.kl10[1].toLocaleString('en-IN')}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="px-6 pt-3 text-[13px] text-muted">Illustrative bands for the demo.</p>
          </Card>
          <Explain>Serilingampally is forecast to run short over the next 72 hours. Each tanker does about 6 trips a day, so moving 3 from Gachibowli–Madhapur covers about 54 bookings over 3 days.</Explain>
          <p className="flex items-start gap-2 text-sm text-muted"><Lock size={15} className="mt-0.5 shrink-0" />You see division totals and price bands only. Individual communities and borewells are never shown to operators (spec §13.2).</p>
        </div>
      </div>
    </div>
  )
}
