import { BellOff, Megaphone } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button, Card, ConfidenceBadge, EmptyState, Explain, LevelBadge, PageHeader, Segmented, Toast } from '../components/ui'
import type { Alert } from '../data/types'
import { alertsFor } from '../lib/alerts'
import { clockTime, shortDate, timeAgo } from '../lib/format'
import { useStore } from '../lib/store'

export default function AlertsPage() {
  const { role, tankersBooked, communityId } = useStore()
  const [level, setLevel] = useState<'all' | Alert['level']>('all')
  const [scope, setScope] = useState('Serilingampally division')
  const [text, setText] = useState('Borewells in Serilingampally are under severe stress. Book tankers early, stagger community pumps and avoid deepening borewells this month.')
  const [toast, setToast] = useState<string | null>(null)
  const clear = useCallback(() => setToast(null), [])
  const all = alertsFor(role, communityId).filter((a) => !(tankersBooked && a.rule === 'Order tankers now'))
  const list = all.filter((a) => level === 'all' || a.level === level)
  const count = (l: Alert['level']) => all.filter((a) => a.level === l).length

  return (
    <div>
      <PageHeader title="What needs attention">
        Each alert says what is happening, how sure the model is, and what to do. Alerts open at one threshold and clear at a lower one, so nobody is messaged every hour.
      </PageHeader>

      <div className={role === 'board' ? 'grid gap-5 lg:grid-cols-[1fr_400px]' : ''}>
        <Card
          title={`${all.length} open alerts`}
          subtitle={`${count('Act')} act · ${count('Warning')} warning · ${count('Watch')} watch${count('System') ? ` · ${count('System')} system` : ''}`}
          action={<Segmented label="Filter by level" value={level} onChange={setLevel} options={[{ value: 'all', label: 'All' }, { value: 'Act', label: 'Act' }, { value: 'Warning', label: 'Warning' }, { value: 'Watch', label: 'Watch' }]} />}
        >
          {list.length === 0 ? (
            <EmptyState icon={BellOff} title="Nothing at this level">Try another filter. New alerts appear after each hourly check.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((a) => (
                <li key={a.id} className="py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <LevelBadge level={a.level} />
                    <span className="text-sm font-medium text-slate-2">{a.rule}</span>
                    <span className="text-sm text-muted">· {a.scope}</span>
                    <span className="num ml-auto text-[13px] text-muted">{clockTime(a.opened_at)} · {shortDate(a.opened_at)} ({timeAgo(a.opened_at)})</span>
                  </div>
                  <p className="mt-2 text-lg font-semibold text-slate">{a.title}</p>
                  <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-slate-2">{a.body}</p>
                  {a.confidence && <div className="mt-3 flex items-center gap-2 text-sm text-muted">How sure: <ConfidenceBadge band={a.confidence} /></div>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {role === 'board' && (
          <div className="space-y-5">
            <Card title="Publish an advisory" subtitle="Sent in English, Telugu, Urdu and Hindi to RWAs in scope">
              <label className="block text-sm font-medium text-slate" htmlFor="adv-scope">Who receives it</label>
              <select id="adv-scope" value={scope} onChange={(e) => setScope(e.target.value)} className="mt-1.5 h-11 w-full rounded-ctl border border-line bg-surface px-3 text-[15px] text-slate focus:border-emerald/50 focus:outline-none">
                {['Serilingampally division', 'Gachibowli–Madhapur division', 'Kukatpally division', 'Top 10 priority hexes', 'All of GHMC'].map((s) => <option key={s}>{s}</option>)}
              </select>
              <label className="mt-5 block text-sm font-medium text-slate" htmlFor="adv-text">Message</label>
              <textarea id="adv-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} className="mt-1.5 w-full rounded-ctl border border-line bg-canvas px-3.5 py-3 text-[15px] leading-relaxed text-slate focus:border-emerald/50 focus:outline-none" />
              <p className="mt-1 text-right text-[13px] text-muted">{text.length} characters</p>
              <Button variant="primary" icon={Megaphone} className="mt-3 w-full" onClick={() => setToast(`Advisory published to ${scope}. RWAs see it within the hour.`)}>Publish advisory</Button>
            </Card>
            <Explain>Alerts from Low-confidence hexes never escalate to "Act" on their own. They need a confirming observation first.</Explain>
          </div>
        )}
      </div>
      <Toast msg={toast} onDone={clear} />
    </div>
  )
}
