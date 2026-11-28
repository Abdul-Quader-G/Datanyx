import clsx from 'clsx'
import { Card, PageHeader, Stat } from '../../components/ui'
import { ALERTS, JOBS } from '../../data/operations'

const HEALTH = [
  ['Normalised innovation variance', '1.04', 'target ≈ 1', true],
  ['Spread–skill ratio', '0.94', 'target 0.8–1.25', true],
  ['Observations quarantined (24 h)', '2', 'innovation gate > 4σ', true],
  ['Effective ensemble size after citizen reports', '71 / 100', 'guard at 50', true],
  ['Zones with filter out of range', '1 of 10', 'Jubilee Hills: recorder silent', false],
] as const

export default function AdminHealth() {
  const sys = ALERTS.filter((a) => a.level === 'System')
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Is the platform healthy?">
        Today's run finished at 07:04, ahead of the 07:30 deadline. One data gap is open.
      </PageHeader>
      <div className="mb-5 grid grid-cols-2 gap-4 rounded-xl border border-paper-line bg-white p-4 sm:grid-cols-4">
        <Stat label="Daily cycle" value="1 min 48 s" sub="target under 3 min" />
        <Stat label="API p95 latency" value="182 ms" sub="last hour" />
        <Stat label="Active users" value="214" sub="31 RWAs · 6 board · 9 operators" />
        <Stat label="Open system alerts" value={sys.length} sub={sys[0]?.scope} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Scheduled jobs (IST)">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-sm">
              <thead><tr className="border-b border-paper-line text-left font-mono text-[10px] uppercase tracking-wider text-ink-mute"><th className="py-2 font-medium">Job</th><th className="font-medium">Schedule</th><th className="font-medium">Last run</th><th className="text-right font-medium">Status</th></tr></thead>
              <tbody>
                {JOBS.map((j) => (
                  <tr key={j.job} className="border-b border-paper-line last:border-0">
                    <td className="py-2.5 font-mono text-xs text-ink">{j.job}</td>
                    <td className="text-ink-soft">{j.schedule}</td>
                    <td className="font-mono text-xs text-ink-soft">{j.last}{j.note && <span className="block text-risk-med">{j.note}</span>}</td>
                    <td className="text-right"><span className={clsx('rounded-md px-2 py-0.5 text-xs font-semibold', j.status === 'ok' ? 'bg-risk-lowbg text-risk-low' : 'bg-risk-medbg text-risk-med')}>{j.status === 'ok' ? 'OK' : 'Check'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-5">
          <Card title="Filter health" subtitle="Checked daily (§6.4)">
            <ul className="space-y-2.5">
              {HEALTH.map(([k, v, t, ok]) => (
                <li key={k} className="grid grid-cols-[1fr_auto] gap-2 text-sm">
                  <span><span className="text-ink">{k}</span><span className="block text-xs text-ink-mute">{t}</span></span>
                  <span className={clsx('font-mono font-semibold tabular-nums', ok ? 'text-ink' : 'text-risk-med')}>{v}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="System alerts">
            {sys.map((a) => (
              <div key={a.id} className="text-sm"><p className="font-medium text-ink">{a.title}</p><p className="mt-0.5 text-xs text-ink-mute">{a.body}</p></div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  )
}
