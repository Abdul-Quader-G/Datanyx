import clsx from 'clsx'
import { Activity, Clock, Server, Timer } from 'lucide-react'
import { Badge, Card, DataKind, Fresh, Kpi, PageHeader, td, th } from '../../components/ui'
import { DEMO_RUN_ID } from '../../data/city'
import { ALERTS, DATA_AS_OF, JOBS } from '../../data/operations'
import { clockTime, shortDate, timeAgo } from '../../lib/format'

const HEALTH = [
  ['Normalised innovation variance', '1.04', 'target about 1', true],
  ['Spread–skill ratio', '0.94', 'target 0.8–1.25', true],
  ['Observations quarantined (24 h)', '2', 'innovation gate above 4σ', true],
  ['Effective ensemble size after citizen reports', '71 / 100', 'guard at 50', true],
  ['Zones with filter out of range', '1 of 10', 'Jubilee Hills recorder silent', false],
] as const

const ACTIVITY = [
  ['07:07', 'indices', 'Priority index and Confidence Index published (weights v1)'],
  ['07:05', 'alerts', '8 alerts evaluated; 2 opened, 0 closed'],
  ['07:03', 'failure_cwrs', 'Failure probabilities for 600 wells; resilience for 25 communities'],
  ['07:01', 'twin_cycle', 'Assimilated 42 observations; 2 quarantined'],
  ['06:02', 'ingest_gw', 'DWLR-JBH silent for 52 h: Confidence Index lowered in 9 hexes'],
  ['05:46', 'ingest_forecast', 'Open-Meteo 10-day forecast fetched'],
]

export default function AdminHealth() {
  const sys = ALERTS.filter((a) => a.level === 'System')
  return (
    <div>
      <PageHeader eyebrow="System Health" title="Is the platform healthy?" meta={<><Fresh iso={DEMO_RUN_ID} label="Latest run" /><DataKind kind="Illustrative" /></>}>
        Today's run finished at 07:04, ahead of the 07:30 deadline. One data gap is open.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Timer} label="Daily cycle runtime" value="1 min 48 s" context="Target under 3 minutes" />
        <Kpi icon={Server} label="API p95 latency" value={182} unit="ms" context="Last hour · target under 1 s" />
        <Kpi icon={Activity} label="Jobs healthy" value={`${JOBS.filter((j) => j.status === 'ok').length} of ${JOBS.length}`} context="ingest_gw needs a check" />
        <Kpi icon={Clock} label="Open system alerts" value={sys.length} tone={sys.length ? 'alert' : 'default'} context={sys[0]?.title} />
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Pipeline jobs" subtitle="Schedule in IST" bodyClass="!px-0 !pb-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Job</th><th className={th}>Schedule</th><th className={th}>Last run</th><th className={clsx(th, 'pr-6 text-right')}>Status</th></tr></thead>
              <tbody className="divide-y divide-line">
                {JOBS.map((j) => (
                  <tr key={j.job}>
                    <td className={clsx(td, 'pl-6 font-mono text-[13px]')}>{j.job}</td>
                    <td className={clsx(td, 'text-slate-2')}>{j.schedule}</td>
                    <td className={clsx(td, 'num text-slate-2')}>{j.last}{j.note && <span className="block text-[13px] text-risk-med">{j.note}</span>}</td>
                    <td className={clsx(td, 'pr-6 text-right')}><Badge tone={j.status === 'ok' ? 'green' : 'amber'}>{j.status === 'ok' ? 'Healthy' : 'Check'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Model filter health" subtitle="Checked daily (spec §6.4)">
            <ul className="divide-y divide-line">
              {HEALTH.map(([k, v, t, ok]) => (
                <li key={k} className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span><span className="block text-[15px] text-slate">{k}</span><span className="text-[13px] text-muted">{t}</span></span>
                  <span className={clsx('num text-md font-semibold', ok ? 'text-slate' : 'text-risk-med')}>{v}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Data freshness">
            <ul className="space-y-2.5">
              {Object.entries(DATA_AS_OF).map(([k, v]) => (
                <li key={k} className="flex flex-wrap items-center justify-between gap-2 text-[15px]"><span className="text-slate">{k}</span><span className="num text-sm text-muted">{clockTime(v)} · {shortDate(v)} ({timeAgo(v)})</span></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card className="mt-5" title="System activity" subtitle="Today, 8 March 2027">
        <ol className="relative space-y-4 border-l border-line pl-6">
          {ACTIVITY.map(([t, job, msg]) => (
            <li key={t + job} className="relative">
              <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-emerald" aria-hidden />
              <p className="text-[15px] text-slate"><span className="num mr-2 font-semibold">{t}</span><span className="mr-2 font-mono text-[13px] text-muted">{job}</span>{msg}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  )
}
