import clsx from 'clsx'
import { ArrowRight, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { DemandChart } from '../../components/charts'
import { Card, Explain, Fresh, PageHeader, Stat } from '../../components/ui'
import { DATA_AS_OF, DIVISION_FORECASTS } from '../../data/operations'
import { pct } from '../../lib/format'

export default function BoardTankers() {
  const [sel, setSel] = useState('Serilingampally')
  const d = DIVISION_FORECASTS.find((x) => x.division === sel)!
  const today = DIVISION_FORECASTS.reduce((s, x) => s + x.forecast[0].p50, 0)
  const west = DIVISION_FORECASTS.filter((x) => x.share_west).reduce((s, x) => s + x.forecast[0].p50, 0)
  const gaps = DIVISION_FORECASTS.filter((x) => x.gap_72h > 0)
  const surplus = DIVISION_FORECASTS.filter((x) => x.gap_72h < 0).sort((a, b) => a.gap_72h - b.gap_72h).slice(0, 3)

  return (
    <div>
      <PageHeader eyebrow="Water Board · Tanker regulation" title="Will tanker capacity keep up?" right={<Fresh iso={DATA_AS_OF['Tanker bookings (HMWSSB)']} />}>
        Bookings forecast by division for the next 4 weeks, against the delivery capacity each division has shown it can handle.
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-4 rounded-xl border border-paper-line bg-white p-4 sm:grid-cols-4">
        <Stat label="Bookings expected today" value={today.toLocaleString('en-IN')} sub="P50, all divisions" />
        <Stat label="From west Hyderabad" value={pct(west / today)} sub="4 of 10 divisions" />
        <Stat label="Divisions short in 72 h" value={gaps.length} sub={gaps.map((g) => g.division).join(', ')} />
        <Stat label="Demand anomalies" value={DIVISION_FORECASTS.filter((x) => x.anomaly).length} sub="robust z > 2 on 3 of 5 days" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
        <Card title={`${d.division}: bookings per day`} subtitle="Last 4 weeks and 4-week forecast · band shows P10–P90" action={d.anomaly ? <span className="flex items-center gap-1 rounded-full bg-risk-medbg px-2 py-0.5 text-[11px] font-semibold text-risk-med"><TrendingUp size={12} /> Unusual surge</span> : undefined}>
          <DemandChart d={d} />
          <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div><p className="text-ink-mute">Shortfall next 72 h</p><p className={clsx('font-mono text-sm font-semibold', d.gap_72h > 0 ? 'text-risk-high' : 'text-risk-low')}>{d.gap_72h > 0 ? `${d.gap_72h} bookings` : 'none'}</p></div>
            <div><p className="text-ink-mute">Probability of a gap</p><p className="font-mono text-sm font-semibold">{pct(d.p_gap)}</p></div>
            <div><p className="text-ink-mute">Authorised price, 10 kL</p><p className="font-mono text-sm font-semibold">₹{d.price_band.kl10[0]}–{d.price_band.kl10[1]}</p></div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Divisions" subtitle="Click to view · sorted by 72-hour shortfall">
            <ul className="space-y-1">
              {[...DIVISION_FORECASTS].sort((a, b) => b.gap_72h - a.gap_72h).map((x) => (
                <li key={x.division}>
                  <button onClick={() => setSel(x.division)} className={clsx('grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-paper', sel === x.division && 'bg-aqua-50')}>
                    <span className="min-w-0 truncate font-medium text-ink">{x.division}{x.anomaly && <span className="ml-1.5 text-[10px] font-semibold text-risk-med">● surge</span>}</span>
                    <span className="font-mono text-xs text-ink-mute tabular-nums">{x.forecast[0].p50}/{x.capacity}</span>
                    <span className={clsx('w-16 text-right font-mono text-xs font-semibold tabular-nums', x.gap_72h > 0 ? 'text-risk-high' : 'text-risk-low')}>{x.gap_72h > 0 ? `−${x.gap_72h}` : `+${-x.gap_72h}`}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-ink-mute">Today's bookings / capacity · spare (+) or short (−) over 72 h</p>
          </Card>

          <Card title="Suggested fleet move" subtitle="Scenario engine · tanker reallocation">
            <div className="space-y-2">
              {gaps.map((g, i) => {
                const from = surplus[i % surplus.length]
                const n = Math.ceil(g.gap_72h / 3 / 6)
                return (
                  <div key={g.division} className="flex flex-wrap items-center gap-2 rounded-lg bg-paper p-3 text-sm">
                    <span className="font-semibold text-ink">{n} tankers</span>
                    <span className="text-ink-mute">{from.division}</span>
                    <ArrowRight size={14} className="text-aqua-600" />
                    <span className="font-medium text-ink">{g.division}</span>
                  </div>
                )
              })}
            </div>
            <div className="mt-3"><Explain>A tanker does about 6 trips a day. Moving spare fleet before the gap opens avoids the panic pricing residents see when bookings spike.</Explain></div>
          </Card>
        </div>
      </div>
    </div>
  )
}
