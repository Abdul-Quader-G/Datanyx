import clsx from 'clsx'
import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { Button, Modal } from './ui'

const STEP = 'flex items-center gap-2 text-sm font-semibold text-slate'
const NUM = 'grid h-6 w-6 place-items-center rounded-full text-[13px] font-semibold'

/** Three-step borewell report: which well → how it is running → send (spec §10.2). */
export default function LogStatus({ open, onClose, onSent }: { open: boolean; onClose: () => void; onSent: (msg: string) => void }) {
  const { wells, addReport } = useStore()
  const [well, setWell] = useState<string | null>(null)
  const [status, setStatus] = useState<'ok' | 'low' | 'dry' | null>(null)
  useEffect(() => { if (open) { setWell(null); setStatus(null) } }, [open])

  const send = () => {
    if (!well || !status) return
    const res = addReport(well, status)
    const name = wells.find((w) => w.id === well)?.name ?? well
    onSent(res && res.before !== res.after
      ? `Thank you. Your report changed ${name}'s failure window from ${res.before} to ${res.after}.`
      : `Thank you. ${name} is logged as "${status === 'ok' ? 'normal' : status}" and goes into tomorrow's 07:00 run.`)
    onClose()
  }

  const done1 = !!well
  const done2 = !!status
  return (
    <Modal variant="drawer" open={open} onClose={onClose} title="Log borewell status" sub="Three steps. Every report narrows your community's forecast." labelId="log-title">
      <ol className="space-y-6">
        <li>
          <p className={STEP}><span className={clsx(NUM, done1 ? 'bg-forest text-white' : 'bg-soft text-slate')}>{done1 ? <Check size={14} /> : 1}</span>Which borewell?</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {wells.map((w) => (
              <button key={w.id} onClick={() => setWell(w.id)} aria-pressed={well === w.id} className={clsx('rounded-ctl border px-3 py-3 text-md font-medium transition-[transform,color,background-color,border-color] duration-150 ease-out-strong active:scale-[0.97] dark:rounded-[14px]', well === w.id ? 'border-forest bg-emerald-50 text-forest' : 'border-line hover:border-emerald/50')}>
                {w.name}
              </button>
            ))}
          </div>
        </li>
        <li className={clsx(!done1 && 'opacity-50')}>
          <p className={STEP}><span className={clsx(NUM, done2 ? 'bg-forest text-white' : 'bg-soft text-slate')}>{done2 ? <Check size={14} /> : 2}</span>How is it running?</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {([
              ['ok', 'Normal', 'border-risk-low bg-risk-lowbg text-risk-low'],
              ['low', 'Low yield', 'border-risk-med bg-risk-medbg text-risk-med'],
              ['dry', 'Dry', 'border-risk-high bg-risk-highbg text-risk-high'],
            ] as const).map(([v, label, on]) => (
              <button key={v} disabled={!well} onClick={() => setStatus(v)} aria-pressed={status === v} className={clsx('rounded-ctl border px-3 py-3 text-md font-medium transition-[transform,color,background-color,border-color] duration-150 ease-out-strong active:scale-[0.97] disabled:cursor-not-allowed dark:rounded-[14px]', status === v ? on : 'border-line hover:border-emerald/50')}>
                {label}
              </button>
            ))}
          </div>
        </li>
        <li className={clsx(!done2 && 'opacity-50')}>
          <p className={STEP}><span className={clsx(NUM, 'bg-soft text-slate')}>3</span>Send</p>
          <Button variant="primary" icon={Check} disabled={!well || !status} onClick={send} className="mt-3 h-12 w-full text-md">Send report</Button>
        </li>
      </ol>
    </Modal>
  )
}
