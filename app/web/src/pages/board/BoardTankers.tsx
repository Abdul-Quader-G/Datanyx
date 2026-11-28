import clsx from 'clsx'
import { AlertTriangle, ArrowRight, BarChart3, Gauge, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { DemandChart } from '../../components/charts'
import { Badge, Card, DataKind, Explain, Fresh, Kpi, PageHeader, Segmented } from '../../components/ui'
import { DATA_AS_OF, DIVISION_FORECASTS } from '../../data/operations'
import { pct } from '../../lib/format'

export default function BoardTankers() {
  const [sel, setSel] = useState('Serilingampally')
  const [horizon, setHorizon] = useState<'7' | '14' | '28'>('28')
  const d = DIVISION_FORECASTS.find((x) => x.division === sel)!
  const today = DIVISION_FORECASTS.reduce((s, x) => s + x.forecast[0].p50, 0)
  const west = DIVISION_FORECASTS.filter((x) => x.share_west).reduce((s, x) => s + x.forecast[0].p50, 0)
  const gaps = DIVISION_FORECASTS.filter((x) => x.gap_72h > 0)
  const surplus = DIVISION_FORECASTS.filter((x) => x.gap_72h < 0).sort((a, b) => a.gap_72h - b.gap_72h)

  return (
    <div>
      <PageHeader
        eyebrow="Water Board · Tanker Intelligence"
        title="Will tanker capacity keep up?"
        meta={<><Fresh iso={DATA_AS_OF['Tanker bookings (HMWSSB)']} label="Bookings data" /><DataKind kind="Synthetic" /></>}
      >
        Bookings forecast by division for the next four weeks, against the delivery capacity each division has shown it can handle.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={BarChart3} label="Bookings expected today" value={today} context="Median forecast across all 10 divisions" />
        <Kpi icon={TrendingUp} label="From west Hyderabad" value={Math.round((west / today) * 100)} unit="%" context="4 western divisions" />
        <Kpi icon={AlertTriangle} tone="alert" label="Divisions short in 72 h" value={gaps.length} context={gaps.map((g) => g.division).join(', ')} />
        <Kpi icon={Gauge} label="Demand anomalies" value={DIVISION_FORECASTS.filter((x) => x.anomaly).length} context="Unusual surge on 3 of the last 5 days" />
      </div>

      <div className="mt-8 grid gap-5 xl:grid-cols-[1fr_400px]">
        <Card
          title={`${d.division}: bookings per day`}
          subtitle="Last 4 weeks and the forecast, with its P10–P90 range"
          action={<>
            {d.anomaly && <Badge tone="amber"><TrendingUp size={14} /> Unusual surge</Badge>}
            <Segmented label="Forecast horizon" value={horizon} onChange={setHorizon} options={[{ value: '7', label: '1 week' }, { value: '14', label: '2 weeks' }, { value: '28', label: '4 weeks' }]} />
          </>}
        >
          <DemandChart d={d} horizon={+horizon} />
          <div className="mt-4 grid grid-cols-3 gap-4 border-t border-line pt-4">
            <div><p className="text-sm text-muted">Shortfall next 72 h</p><p className={clsx('num text-xl font-semibold', d.gap_72h > 0 ? 'text-risk-high' : 'text-risk-low')}>{d.gap_72h > 0 ? `${d.gap_72h} bookings` : 'None'}</p></div>
            <div><p className="text-sm text-muted">Probability of a gap</p><p className="num text-xl font-semibold text-slate">{pct(d.p_gap)}</p></div>
            <div><p className="text-sm text-muted">Authorised price, 10 kL</p><p className="num text-xl font-semibold text-slate">₹{d.price_band.kl10[0]}–{d.price_band.kl10[1]}</p></div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Divisions" subtitle="Sorted by 72-hour shortfall · click to view" bodyClass="!px-3">
            <ul>
              {[...DIVISION_FORECASTS].sort((a, b) => b.gap_72h - a.gap_72h).map((x) => (
                <li key={x.division}>
                  <button onClick={() => setSel(x.division)} aria-pressed={sel === x.division} className={clsx('grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-ctl px-3 py-2.5 text-left transition-colors hover:bg-canvas', sel === x.division && 'bg-emerald-50')}>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium text-slate">{x.division}</span>
                      <span className="num block text-[13px] text-muted">{x.forecast[0].p50.toLocaleString('en-IN')} today · capacity {x.capacity.toLocaleString('en-IN')}{x.anomaly ? ' · surge' : ''}</span>
                    </span>
                    <span className={clsx('num text-[15px] font-semibold', x.gap_72h > 0 ? 'text-risk-high' : 'text-risk-low')}>{x.gap_72h > 0 ? `−${x.gap_72h}` : `+${-x.gap_72h}`}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="px-3 pt-2 text-[13px] text-muted">Spare (+) or short (−) bookings over 72 hours</p>
          </Card>

          <Card title="Suggested fleet moves" subtitle="Tanker reallocation scenario">
            <ul className="space-y-2.5">
              {gaps.map((g, i) => {
                const from = surplus[i % surplus.length]
                return (
                  <li key={g.division} className="flex flex-wrap items-center gap-2 rounded-ctl bg-canvas px-4 py-3 text-[15px]">
                    <span className="num font-semibold text-slate">{Math.ceil(g.gap_72h / 18)} tankers</span>
                    <span className="text-muted">{from.division}</span>
                    <ArrowRight size={15} className="text-emerald" />
                    <span className="font-medium text-slate">{g.division}</span>
                  </li>
                )
              })}
            </ul>
            <Explain className="mt-4">A tanker does about 6 trips a day. Moving spare fleet before a gap opens avoids the panic pricing residents see during spikes.</Explain>
          </Card>
        </div>
      </div>
    </div>
  )
}
