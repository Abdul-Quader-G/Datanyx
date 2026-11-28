import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'

/** Three-click borewell report: well → ok / low / dry → send (§10.2). */
export default function LogStatus({ open, onClose, onSent }: { open: boolean; onClose: () => void; onSent: (msg: string) => void }) {
  const { wells, addReport } = useStore()
  const [well, setWell] = useState<string | null>(null)
  const [status, setStatus] = useState<'ok' | 'low' | 'dry' | null>(null)

  useEffect(() => {
    if (open) { setWell(null); setStatus(null) }
  }, [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const send = () => {
    if (!well || !status) return
    const res = addReport(well, status)
    const name = wells.find((w) => w.id === well)?.name ?? well
    onSent(res && res.before !== res.after
      ? `Thanks. Your report on ${name} changed its failure window from ${res.before} to ${res.after}.`
      : `Thanks. ${name} logged as "${status}". It goes into tomorrow's 07:00 run.`)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/40 p-0 sm:place-items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="log-title" className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 id="log-title" className="font-display text-lg font-semibold text-ink">Log borewell status</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-ink-mute hover:bg-paper-sunk"><X size={18} /></button>
        </div>
        <p className="mt-1 text-xs text-ink-mute">Takes three clicks. Each report narrows your forecast.</p>

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-mute">1 · Which borewell?</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {wells.map((w) => (
            <button key={w.id} onClick={() => setWell(w.id)} className={clsx('rounded-lg border px-3 py-2.5 text-sm font-medium', well === w.id ? 'border-aqua-500 bg-aqua-50 text-aqua-700' : 'border-paper-line hover:border-aqua-300')}>
              {w.name}
            </button>
          ))}
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-mute">2 · How is it running?</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {([
            ['ok', 'Normal', 'bg-risk-lowbg text-risk-low border-risk-low/40'],
            ['low', 'Low yield', 'bg-risk-medbg text-risk-med border-risk-med/40'],
            ['dry', 'Dry', 'bg-risk-highbg text-risk-high border-risk-high/40'],
          ] as const).map(([v, label, on]) => (
            <button key={v} disabled={!well} onClick={() => setStatus(v)} className={clsx('rounded-lg border px-3 py-2.5 text-sm font-medium disabled:opacity-40', status === v ? on : 'border-paper-line hover:border-aqua-300')}>
              {label}
            </button>
          ))}
        </div>

        <button disabled={!well || !status} onClick={send} className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-aqua-700 px-4 py-3 text-sm font-semibold text-white hover:bg-aqua-600 disabled:bg-paper-line disabled:text-ink-mute">
          <Check size={16} /> 3 · Send report
        </button>
      </div>
    </div>
  )
}

export function Toast({ msg, onDone }: { msg: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(onDone, 6500)
    return () => clearTimeout(t)
  }, [msg, onDone])
  if (!msg) return null
  return (
    <div role="status" className="fixed bottom-5 left-1/2 z-50 w-[min(92vw,460px)] -translate-x-1/2 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-2xl">
      {msg}
    </div>
  )
}
