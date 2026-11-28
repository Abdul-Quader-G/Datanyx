import clsx from 'clsx'
import { useCallback, useState } from 'react'
import { Card, PageHeader, Switch, Toast } from '../components/ui'
import { ROLE_BY_ID } from '../lib/roles'
import { useStore } from '../lib/store'

export default function SettingsPage() {
  const { role, lang, setLang, collapsed, setCollapsed } = useStore()
  const meta = ROLE_BY_ID[role ?? 'board']
  const [ch, setCh] = useState({ push: true, whatsapp: true, sms: false, email: true, quiet: true })
  const [toast, setToast] = useState<string | null>(null)
  const clear = useCallback(() => setToast(null), [])
  const set = (k: keyof typeof ch) => (v: boolean) => { setCh({ ...ch, [k]: v }); setToast('Preference saved for this demo session.') }

  return (
    <div className="max-w-4xl">
      <PageHeader eyebrow="Settings" title="Preferences">Language, notifications and display. Changes here apply to this browser only in the demo.</PageHeader>
      <div className="space-y-5">
        <Card title="Profile">
          <dl className="grid gap-5 sm:grid-cols-3">
            <div><dt className="text-sm text-muted">Name</dt><dd className="mt-0.5 text-md font-medium text-slate">{meta.person}</dd></div>
            <div><dt className="text-sm text-muted">Role</dt><dd className="mt-0.5 text-md font-medium text-slate">{meta.label}</dd></div>
            <div><dt className="text-sm text-muted">Organisation</dt><dd className="mt-0.5 text-md font-medium text-slate">{meta.account}</dd></div>
          </dl>
        </Card>

        <Card title="Language" subtitle="Resident screens are available in English and Telugu. Urdu and Hindi are planned.">
          <div className="grid gap-3 sm:grid-cols-2">
            {([['en', 'English', 'English'], ['te', 'తెలుగు', 'Telugu']] as const).map(([v, label, sub]) => (
              <button key={v} onClick={() => setLang(v)} aria-pressed={lang === v} className={clsx('rounded-ctl border p-4 text-left transition-colors', lang === v ? 'border-forest bg-emerald-50' : 'border-line hover:border-emerald/40')}>
                <span className={clsx('block text-lg font-semibold text-slate', v === 'te' && 'te')}>{label}</span>
                <span className="text-sm text-muted">{sub}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card title="Notifications" subtitle="Act and Warning alerts can reach you outside the app. Delivery channels are simulated in this demo.">
          <div className="grid gap-3 md:grid-cols-2">
            <Switch id="ch-push" on={ch.push} onChange={set('push')} label="In-app notifications" sub="Every alert level" />
            <Switch id="ch-wa" on={ch.whatsapp} onChange={set('whatsapp')} label="WhatsApp" sub="Act and Warning alerts" />
            <Switch id="ch-sms" on={ch.sms} onChange={set('sms')} label="SMS" sub="Act and Warning alerts" />
            <Switch id="ch-email" on={ch.email} onChange={set('email')} label="Email digest" sub="Watch alerts, once a day" />
            <Switch id="ch-quiet" on={ch.quiet} onChange={set('quiet')} label="Quiet hours 22:00–07:00" sub="Act alerts still come through" />
          </div>
        </Card>

        <Card title="Display">
          <Switch id="collapse" on={collapsed} onChange={setCollapsed} label="Compact sidebar" sub="Show icons only, to give maps and tables more room" />
        </Card>
      </div>
      <Toast msg={toast} onDone={clear} />
    </div>
  )
}
