import { CheckCircle2, NotebookPen, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import LogStatus, { Toast } from '../../components/LogStatus'
import { Card, Explain, PageHeader } from '../../components/ui'
import { timeAgo } from '../../lib/format'
import { useStore } from '../../lib/store'

const STATUS_LABEL = { ok: 'Normal', low: 'Low yield', dry: 'Dry' } as const
const STATUS_STYLE = { ok: 'bg-risk-lowbg text-risk-low', low: 'bg-risk-medbg text-risk-med', dry: 'bg-risk-highbg text-risk-high' } as const

export default function RwaLog() {
  const { reports, wells, interventions, addIntervention, tankersBooked } = useStore()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const clear = useCallback(() => setToast(null), [])
  const nameOf = (id: string) => wells.find((w) => w.id === id)?.name ?? id

  return (
    <div>
      <PageHeader eyebrow="Your observations" title="Log & history" right={
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-lg bg-aqua-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-aqua-600"><NotebookPen size={16} /> Log borewell status</button>
      }>
        The twin only improves if communities report. Every log goes into the next 07:00 run and narrows your own forecast.
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Borewell reports" subtitle="Status reports enter the model as bounds, not exact levels">
          <ul className="divide-y divide-paper-line">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                <span className="flex-1 font-medium text-ink">{nameOf(r.well)}</span>
                <span className="font-mono text-[11px] text-ink-mute">{timeAgo(r.at, new Date(Math.max(Date.now(), new Date('2027-03-08T07:30:00+05:30').getTime())))}</span>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-5">
          <Card title="Your plan and changes made" subtitle="Done changes are measured, so future advice gets more accurate">
            {interventions.length === 0 && !tankersBooked ? (
              <p className="text-sm text-ink-mute">Nothing planned yet. Add an action from Home or What if.</p>
            ) : (
              <ul className="space-y-2">
                {tankersBooked && <li className="flex items-center gap-2 rounded-lg bg-paper p-2.5 text-sm"><CheckCircle2 size={16} className="text-risk-low" /> 2 × 10 kL tanker delivery booked</li>}
                {interventions.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 rounded-lg bg-paper p-2.5 text-sm">
                    {i.status === 'observed' ? <CheckCircle2 size={16} className="text-risk-low" /> : <span className="h-4 w-4 rounded-full border-2 border-ink-mute/40" />}
                    <span className="flex-1">{i.title}</span>
                    {i.status === 'planned' && (
                      <button onClick={() => { addIntervention(i.title, 'observed'); setToast(`Marked done. After 14 days of pump logs the twin re-fits how well "${i.title}" actually works.`) }} className="rounded-md border border-paper-line bg-white px-2 py-0.5 text-xs font-semibold text-aqua-700">Mark done</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Weekly pump hours" subtitle="Optional · improves the drawdown estimate">
            <div className="grid grid-cols-3 gap-2">
              {wells.map((w) => (
                <label key={w.id} className="text-xs text-ink-mute">
                  {w.name}
                  <input id={`hours-${w.id}`} type="number" min={0} max={168} defaultValue={w.id === 'BW1' ? 42 : w.id === 'BW2' ? 38 : 45} className="mt-1 w-full rounded-md border border-paper-line px-2 py-1.5 font-mono text-sm text-ink" />
                </label>
              ))}
            </div>
            <button onClick={() => setToast('Pump hours saved for this week.')} className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-aqua-700"><Plus size={14} /> Save hours</button>
          </Card>
          <Explain>Your community's well data is shown only to your RWA. Authorities see neighbourhood totals, and reported data is never used for enforcement against your community (§13).</Explain>
        </div>
      </div>
      <LogStatus open={open} onClose={() => setOpen(false)} onSent={setToast} />
      <Toast msg={toast} onDone={clear} />
    </div>
  )
}
