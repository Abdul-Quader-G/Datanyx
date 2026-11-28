import { Megaphone } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Toast } from '../../components/LogStatus'
import { Card, ConfidenceBadge, LevelBadge, PageHeader, Segmented } from '../../components/ui'
import { ALERTS } from '../../data/operations'
import type { Alert } from '../../data/types'
import { timeAgo } from '../../lib/format'

export default function BoardAlerts() {
  const [level, setLevel] = useState<'all' | Alert['level']>('all')
  const [scope, setScope] = useState('Serilingampally division')
  const [text, setText] = useState('Borewells in Serilingampally are under severe stress. Book tankers early, stagger community pumps and avoid deepening borewells this month.')
  const [toast, setToast] = useState<string | null>(null)
  const clear = useCallback(() => setToast(null), [])
  const list = ALERTS.filter((a) => a.audience.includes('board') || a.audience.includes('rwa')).filter((a) => level === 'all' || a.level === level)

  return (
    <div>
      <PageHeader eyebrow="Water Board" title="Alerts and advisories">
        Every alert says what is happening, how sure the model is, and what to do. Alerts from Low-confidence hexes never escalate to "Act" without a confirming observation.
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card title="Open alerts" action={<Segmented label="Filter by level" value={level} onChange={setLevel} options={[{ value: 'all', label: 'All' }, { value: 'Act', label: 'Act' }, { value: 'Warning', label: 'Warning' }, { value: 'Watch', label: 'Watch' }]} />}>
          <ul className="divide-y divide-paper-line">
            {list.map((a) => (
              <li key={a.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <LevelBadge level={a.level} />
                  <span className="text-xs font-medium text-ink-soft">{a.rule}</span>
                  <span className="text-xs text-ink-mute">· {a.scope}</span>
                  <span className="ml-auto font-mono text-[11px] text-ink-mute">{timeAgo(a.opened_at)}</span>
                </div>
                <p className="mt-1.5 font-medium text-ink">{a.title}</p>
                <p className="mt-0.5 text-sm text-ink-soft">{a.body}</p>
                {a.confidence && <div className="mt-2"><ConfidenceBadge band={a.confidence} /></div>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Publish an advisory" subtitle="Sent in English, Telugu, Urdu and Hindi to RWAs in scope">
          <label className="block text-xs font-medium text-ink" htmlFor="adv-scope">Who receives it</label>
          <select id="adv-scope" value={scope} onChange={(e) => setScope(e.target.value)} className="mt-1 w-full rounded-lg border border-paper-line bg-white px-3 py-2 text-sm">
            {['Serilingampally division', 'Gachibowli–Madhapur division', 'Kukatpally division', 'Top 10 priority hexes', 'All of GHMC'].map((s) => <option key={s}>{s}</option>)}
          </select>
          <label className="mt-4 block text-xs font-medium text-ink" htmlFor="adv-text">Message</label>
          <textarea id="adv-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} className="mt-1 w-full rounded-lg border border-paper-line px-3 py-2 text-sm leading-relaxed" />
          <button onClick={() => setToast(`Advisory published to ${scope}. RWAs see it in their alerts within the hour.`)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-aqua-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-aqua-600"><Megaphone size={16} /> Publish advisory</button>
        </Card>
      </div>
      <Toast msg={toast} onDone={clear} />
    </div>
  )
}
