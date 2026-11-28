import clsx from 'clsx'
import { CheckCircle2, ClipboardList, Lock, NotebookPen, Save } from 'lucide-react'
import { useCallback, useState } from 'react'
import { FailureChart } from '../../components/charts'
import LogStatus from '../../components/LogStatus'
import { Badge, Button, Card, ConfidenceBadge, DataKind, Details, EmptyState, Explain, Fresh, PageHeader, RangeBar, RiskBadge, SectionTitle, Toast, riskLevel } from '../../components/ui'
import { DEMO_RUN_ID } from '../../data/city'
import { DATA_AS_OF } from '../../data/operations'
import { timeAgo, windowText } from '../../lib/format'
import { useStore } from '../../lib/store'

const STATUS = { ok: ['Normal', 'green'], low: ['Low yield', 'amber'], dry: ['Dry', 'red'] } as const

export default function RwaBorewells() {
  const { wells, reports, interventions, addIntervention, tankersBooked } = useStore()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const clear = useCallback(() => setToast(null), [])
  const nameOf = (id: string) => wells.find((w) => w.id === id)?.name ?? id
  const now = new Date(Math.max(Date.now(), new Date('2027-03-08T07:30:00+05:30').getTime()))

  return (
    <div>
      <PageHeader
        eyebrow="Borewell Monitoring · Green Meadows"
        title="How are our borewells doing?"
        meta={<><Fresh iso={DEMO_RUN_ID} label="Model run" /><Fresh iso={DATA_AS_OF['Community logs']} label="Last log" /><DataKind kind="Synthetic" /></>}
        actions={<Button variant="primary" icon={NotebookPen} onClick={() => setOpen(true)}>Log borewell status</Button>}
      >
        A borewell stops when the water above its pump drops below 3 m, counting drawdown from its own pump and its neighbours'.
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-3">
        {wells.map((w) => {
          const lvl = riskLevel(w.p_premonsoon)
          const conf = w.intake_estimated ? 'Low' : 'Medium'
          return (
            <article key={w.id} className={clsx('flex flex-col rounded-card border bg-surface p-6 shadow-card', lvl === 'High' ? 'border-risk-high/30' : 'border-line')}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-slate">{w.name}</h2>
                  <p className="text-sm text-muted">{w.age_years} years old · {w.total_depth_m} m deep</p>
                </div>
                <Badge tone={STATUS[w.status][1]}>{STATUS[w.status][0]}</Badge>
              </div>

              <p className="mt-5 text-sm text-muted">Fails before the monsoon</p>
              <div className="mt-1 flex items-center gap-3">
                <span className="num text-4xl font-semibold text-slate">{Math.round(w.p_premonsoon * 100)}%</span>
                <RiskBadge p={w.p_premonsoon} showPct={false} />
              </div>

              <p className="mt-5 text-sm font-medium text-slate">Failure window (P10–P90)</p>
              {w.win_p10 == null ? (
                <p className="mt-1 text-[15px] text-slate-2">Beyond the 6-month forecast horizon</p>
              ) : (
                <>
                  <p className="num mt-0.5 text-[15px] text-slate-2">{windowText(w.win_p10, w.win_p90)} · most likely day {w.win_p50 ?? '182+'}</p>
                  <div className="mt-2.5"><RangeBar lo={w.win_p10} mid={w.win_p50 ?? 182} hi={w.win_p90 ?? 182} max={182} tone="risk" labels={[`day ${w.win_p10}`, w.win_p90 == null ? 'beyond day 182' : `day ${w.win_p90}`]} /></div>
                </>
              )}

              <dl className="mt-5 grid grid-cols-3 gap-3 rounded-ctl bg-canvas p-3.5">
                <div><dt className="text-[13px] text-muted">Pump intake</dt><dd className="num text-md font-semibold text-slate">{w.intake_m} m</dd></div>
                <div><dt className="text-[13px] text-muted">Water above pump</dt><dd className={clsx('num text-md font-semibold', w.available_column_m < 5 ? 'text-risk-high' : 'text-slate')}>{w.available_column_m} m</dd></div>
                <div><dt className="text-[13px] text-muted">Peak drawdown</dt><dd className="num text-md font-semibold text-slate">{w.peak_drawdown_m} m</dd></div>
              </dl>
              <p className="mt-2 text-[13px] text-muted">Area water table: 38 m below ground (median), falling 1.2 m a month.</p>

              <div className="mt-5 flex flex-wrap items-center gap-2"><span className="text-sm text-muted">How sure:</span><ConfidenceBadge band={conf} /></div>
              <div className="mt-4">
                <Details summary="Why this risk?">
                  <ul className="list-disc space-y-1.5 pl-5 text-[15px] text-slate-2">{w.drivers.map((d) => <li key={d}>{d}</li>)}</ul>
                </Details>
              </div>
            </article>
          )
        })}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Failure probability by horizon" subtitle="Share of the 100 simulated futures in which each well has failed">
          <FailureChart wells={wells} />
        </Card>
        <Card title="Weekly pump hours" subtitle="Optional. Improves the drawdown estimate for each well.">
          <div className="grid grid-cols-3 gap-3">
            {wells.map((w) => (
              <label key={w.id} className="text-sm font-medium text-slate">
                {w.name}
                <input id={`hours-${w.id}`} type="number" min={0} max={168} defaultValue={w.id === 'BW1' ? 42 : w.id === 'BW2' ? 38 : 45} className="num mt-1.5 h-11 w-full rounded-ctl border border-line px-3 text-[15px] text-slate focus:border-emerald/50 focus:outline-none" />
              </label>
            ))}
          </div>
          <Button size="sm" icon={Save} className="mt-4" onClick={() => setToast('Pump hours saved for this week.')}>Save hours</Button>
          <Explain className="mt-4">After 14 days of pump logs the twin re-fits each well's drawdown to your own data.</Explain>
        </Card>
      </div>

      <SectionTitle sub="Status reports enter the model as bounds, not exact levels">Reports and plan</SectionTitle>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Borewell reports">
          <ul className="divide-y divide-line">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge>
                <span className="flex-1 text-[15px] font-medium text-slate">{nameOf(r.well)}</span>
                <span className="text-sm text-muted">{timeAgo(r.at, now)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Your plan" subtitle="Changes marked done are measured, so future advice gets more accurate">
          {interventions.length === 0 && !tankersBooked ? (
            <EmptyState icon={ClipboardList} title="Nothing planned yet">Add an action from Community Resilience or the Scenario Simulator.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {tankersBooked && <li className="flex items-center gap-3 rounded-ctl bg-canvas px-4 py-3 text-[15px]"><CheckCircle2 size={18} className="text-risk-low" />2 × 10 kL tanker delivery booked</li>}
              {interventions.map((i) => (
                <li key={i.id} className="flex items-center gap-3 rounded-ctl bg-canvas px-4 py-3 text-[15px]">
                  {i.status === 'observed' ? <CheckCircle2 size={18} className="text-risk-low" /> : <span className="h-[18px] w-[18px] rounded-full border-2 border-muted/40" />}
                  <span className="flex-1 text-slate">{i.title}</span>
                  {i.status === 'planned'
                    ? <Button size="sm" onClick={() => { addIntervention(i.title, 'observed'); setToast(`Marked done. After 14 days of pump logs the twin measures how well "${i.title}" works.`) }}>Mark done</Button>
                    : <Badge tone="green">Done</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <p className="mt-6 flex items-start gap-2 text-sm text-muted"><Lock size={15} className="mt-0.5 shrink-0" />Well-level data is shown only to your RWA. Authorities see neighbourhood totals, and reported data is never used for enforcement against your community (spec §13).</p>

      <LogStatus open={open} onClose={() => setOpen(false)} onSent={setToast} />
      <Toast msg={toast} onDone={clear} />
    </div>
  )
}
