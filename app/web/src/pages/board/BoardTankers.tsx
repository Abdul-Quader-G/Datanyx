import clsx from 'clsx'
import { AlertTriangle, BarChart3, Gauge, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { DemandChart } from '../../components/charts'
import { Badge, Card, Kpi, Segmented } from '../../components/ui'
import { DIVISION_FORECASTS } from '../../data/operations'
import { formatProb, formatShare } from '../../lib/format'

/** Division-level tanker intelligence (KPIs, per-division chart, division list), shown inside Command → Details. */
export default function TankerDetails() {
  const [sel, setSel] = useState('Serilingampally')
  const [horizon, setHorizon] = useState<'7' | '14' | '28'>('28')
  const d = DIVISION_FORECASTS.find((x) => x.division === sel)!
  const today = DIVISION_FORECASTS.reduce((s, x) => s + x.forecast[0].p50, 0)
  const west = DIVISION_FORECASTS.filter((x) => x.share_west).reduce((s, x) => s + x.forecast[0].p50, 0)
  const gaps = DIVISION_FORECASTS.filter((x) => x.gap_72h > 0)

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={BarChart3} label="Bookings expected today" value={today} context="Median forecast across all 10 divisions" />
        <Kpi icon={TrendingUp} label="From west Hyderabad" value={formatShare(west / today)} context="4 western divisions" />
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
            <div><p className="text-sm text-muted">Probability of a gap</p><p className="num text-xl font-semibold text-slate">{formatProb(d.p_gap)}</p></div>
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

        </div>
      </div>
    </div>
  )
}
