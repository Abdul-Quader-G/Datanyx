import clsx from 'clsx'
import { Download } from 'lucide-react'
import { Button, Card, DataKind, Explain, PageHeader, td, th } from '../../components/ui'
import { CELLS, DEMO_RUN_ID } from '../../data/city'
import { DATA_AS_OF, SOURCES } from '../../data/operations'
import { clockTime, shortDate, timeAgo } from '../../lib/format'
import { BRAND_NAME } from '../../lib/brand'
import ModelDataSwitch from './ModelDataSwitch'

function downloadAggregates() {
  const rows = ['h3,locality,division,dtw_p05_m,dtw_p50_m,dtw_p95_m,decline_m_per_month,confidence,pri,run_id']
  CELLS.forEach((c) => rows.push([c.h3, c.locality, c.division, c.dtw_p05, c.dtw_p50, c.dtw_p95, c.decline_p50, c.ci_band, c.pri, DEMO_RUN_ID].join(',')))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
  a.download = 'JalRakShak-hex-aggregates-2027-03-08.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function ResearchData() {
  const now = new Date('2027-03-08T07:30:00+05:30').getTime()
  return (
    <div>
      <PageHeader title="What is real and what is simulated" actions={<><ModelDataSwitch /><Button variant="primary" icon={Download} onClick={downloadAggregates}>Download hex aggregates (CSV)</Button></>}>
        Every observation is stored once with its source, quality flag and error estimate. Gaps are never filled in. Aggregates are public only where at least 5 wells contribute to a hex.
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Sources in this build" bodyClass="!px-0 !pb-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Data</th><th className={th}>Source</th><th className={clsx(th, 'pr-6 text-right')}>Type</th></tr></thead>
              <tbody className="divide-y divide-line">
                {SOURCES.map((s) => (
                  <tr key={s.name}>
                    <td className={clsx(td, 'pl-6 font-medium')}>{s.name}</td>
                    <td className={clsx(td, 'text-slate-2')}>{s.source}</td>
                    <td className={clsx(td, 'pr-6 text-right')}><DataKind kind={s.kind === 'Real' ? 'Observed' : 'Simulated'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-6 pt-4"><Explain>Borewell registries and division-level tanker data are not public. The simulated sets are generated from the specification's priors and scaled to published figures. The pipeline accepts real feeds through the same tables.</Explain></div>
        </Card>

        <Card title="Freshness by source" subtitle="When each feed last updated">
          <ul className="divide-y divide-line">
            {Object.entries(DATA_AS_OF).map(([k, v]) => {
              const old = now - new Date(v).getTime() > 3 * 86400000
              return (
                <li key={k} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span className="text-[15px] text-slate">{k}</span>
                  <span className={clsx('num text-sm', old ? 'font-medium text-risk-med' : 'text-slate-2')}>{clockTime(v)} · {shortDate(v)} <span className="text-muted">({timeAgo(v)})</span></span>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <Card className="mt-5" title={`Labels used across ${BRAND_NAME}`}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([
            ['Observed', 'Measured by a recorder, sensor, survey or open dataset.'],
            ['Model estimate', 'The twin\'s best estimate for today, always with a range.'],
            ['Forecast', 'A future value. Ranges are shown before medians.'],
            ['Simulated', 'Generated for this scenario. Not a real-world record.'],
          ] as const).map(([k, d]) => (
            <div key={k} className="rounded-ctl bg-canvas p-4"><DataKind kind={k} /><p className="mt-2 text-[15px] text-slate-2">{d}</p></div>
          ))}
        </div>
      </Card>
    </div>
  )
}
