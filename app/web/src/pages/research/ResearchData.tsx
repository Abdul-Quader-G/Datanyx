import clsx from 'clsx'
import { Download } from 'lucide-react'
import { Card, Explain, PageHeader } from '../../components/ui'
import { CELLS } from '../../data/city'
import { DATA_AS_OF, SOURCES } from '../../data/operations'
import { clockTime, shortDate, timeAgo } from '../../lib/format'

function downloadAggregates() {
  const rows = ['h3,locality,division,dtw_p50_m,dtw_p10_m,dtw_p90_m,decline_m_per_month,confidence,pri']
  CELLS.forEach((c) => rows.push([c.h3, c.locality, c.division, c.dtw_p50, c.dtw_p10, c.dtw_p90, c.decline_p50, c.ci_band, c.pri].join(',')))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }))
  a.download = 'ngdt-hex-aggregates-2027-03-08.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function ResearchData() {
  return (
    <div>
      <PageHeader eyebrow="Researchers & planners" title="Data sources" right={
        <button onClick={downloadAggregates} className="flex items-center gap-2 rounded-lg bg-aqua-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-aqua-600"><Download size={15} /> Download hex aggregates (CSV)</button>
      }>
        What is real and what is synthetic in this build. Every observation is stored once, with its source, quality flag and error estimate, and gaps are never filled in.
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Sources in this build">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead><tr className="border-b border-paper-line text-left font-mono text-[10px] uppercase tracking-wider text-ink-mute"><th className="py-2 font-medium">Data</th><th className="font-medium">Source</th><th className="text-right font-medium">Type</th></tr></thead>
              <tbody>
                {SOURCES.map((s) => (
                  <tr key={s.name} className="border-b border-paper-line last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-ink">{s.name}</td>
                    <td className="pr-3 text-ink-soft">{s.source}</td>
                    <td className="text-right"><span className={clsx('rounded-md px-2 py-0.5 text-xs font-semibold', s.kind === 'Real' ? 'bg-aqua-50 text-aqua-700' : 'bg-risk-medbg text-risk-med')}>{s.kind}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4"><Explain>Borewell registries and division-level tanker data are not public. The synthetic sets are generated from the specification's priors and scaled to published figures, and the pipeline accepts real feeds through the same tables.</Explain></div>
        </Card>
        <Card title="Freshness by source" subtitle="When each feed last updated">
          <ul className="space-y-2.5">
            {Object.entries(DATA_AS_OF).map(([k, v]) => {
              const old = new Date('2027-03-08T07:30:00+05:30').getTime() - new Date(v).getTime() > 3 * 86400000
              return (
                <li key={k} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-ink">{k}</span>
                  <span className={clsx('whitespace-nowrap font-mono text-xs', old ? 'text-risk-med' : 'text-ink-mute')}>{clockTime(v)} · {shortDate(v)} <span className="text-ink-mute">({timeAgo(v)})</span></span>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    </div>
  )
}
