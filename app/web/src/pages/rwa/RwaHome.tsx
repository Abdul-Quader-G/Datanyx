import clsx from 'clsx'
import { ChevronDown, NotebookPen, SlidersHorizontal, Truck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { FanChart, StorageChart } from '../../components/charts'
import LogStatus, { Toast } from '../../components/LogStatus'
import { Card, ConfidenceBadge, Explain, Fresh, LevelBadge, RangeBar, RiskDot, RiskPill } from '../../components/ui'
import { BUNDLES, COMMUNITY, RESILIENCE } from '../../data/community'
import { DATA_AS_OF, ALERTS } from '../../data/operations'
import { dayDate, inr, pct, windowText } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { useStore } from '../../lib/store'

export default function RwaHome() {
  const t = useT()
  const { lang, wells, tankersBooked, setTankersBooked, addIntervention, interventions, reports } = useStore()
  const [logOpen, setLogOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [openWell, setOpenWell] = useState<string | null>('BW2')
  const clearToast = useCallback(() => setToast(null), [])
  const r = RESILIENCE
  const te = lang === 'te' ? 'te' : ''
  const narrowed = reports.length > 2
  const alerts = ALERTS.filter((a) => a.audience.includes('rwa')).filter((a) => !(tankersBooked && a.rule === 'Order tankers now'))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-aqua-600">GM-014 · {COMMUNITY.flats} flats · {COMMUNITY.residents} residents</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-[28px]">{COMMUNITY.name} · {COMMUNITY.locality}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Fresh iso={DATA_AS_OF['Community logs']} label="Your last log" />
            <span className="text-ink-mute">·</span>
            <ConfidenceBadge band={r.confidence} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setLogOpen(true)} className={clsx('flex items-center gap-2 rounded-lg border border-paper-line bg-white px-3.5 py-2 text-sm font-medium text-ink hover:border-aqua-300', te)}>
            <NotebookPen size={16} /> {t('logStatus')}
          </button>
          <Link to="/rwa/what-if" className={clsx('flex items-center gap-2 rounded-lg border border-paper-line bg-white px-3.5 py-2 text-sm font-medium text-ink hover:border-aqua-300', te)}>
            <SlidersHorizontal size={16} /> {t('whatIf')}
          </Link>
        </div>
      </div>

      {/* Row 1: the one number that drives action */}
      <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
        <section className="relative overflow-hidden rounded-2xl border border-aqua-100 bg-gradient-to-br from-aqua-50 to-white p-6 shadow-card">
          <p className={clsx('text-sm font-medium text-aqua-700', te)}>{t('daysLeft')}</p>
          <p className={clsx('mt-1 font-display text-5xl font-bold tracking-tight text-ink sm:text-6xl', te)}>
            {t('about')} {tankersBooked ? '6' : '5'} <span className="text-3xl font-semibold sm:text-4xl">{t('days')}</span>
          </p>
          <p className="mt-2 text-sm text-ink-soft">
            Likely range <b className="tabular-nums">{r.dwc_days.p10}–{r.dwc_days.p90} days</b> · <b className="tabular-nums">{pct(r.p_empty.d7)}</b> <span className={te}>{t('chanceEmpty')}</span>
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2">
            {([['7 days', r.p_empty.d7], ['14 days', r.p_empty.d14], ['30 days', r.p_empty.d30]] as const).map(([label, p]) => (
              <div key={label} className="rounded-lg bg-white/80 p-2.5">
                <p className="text-[11px] text-ink-mute">Empty within {label}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-paper-sunk"><div className="h-1.5 rounded-full bg-risk-high" style={{ width: pct(p) }} /></div>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">{pct(p)}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-aqua-100 bg-white px-4 py-3">
            <div>
              <p className={clsx('text-xs text-ink-mute', te)}>{t('orderBy')}</p>
              <p className="font-display text-lg font-semibold text-ink">{dayDate(r.order_by)}</p>
              <p className="text-[11px] text-ink-mute">Tankers can take up to 3.5 days to arrive (P90)</p>
            </div>
            <button
              onClick={() => { setTankersBooked(!tankersBooked); if (!tankersBooked) setToast('2 × 10 kL tankers booked from an authorised operator at ₹1,200 each. Logged as a planned delivery.') }}
              className={clsx('flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold', tankersBooked ? 'bg-risk-lowbg text-risk-low' : 'bg-aqua-700 text-white hover:bg-aqua-600', te)}
            >
              <Truck size={16} /> {tankersBooked ? t('booked') : t('bookTanker')}
            </button>
          </div>
        </section>

        <Card title="Your tank over the next 14 days" subtitle="2,000 simulated futures of supply, borewells and tanker delays" action={<Fresh iso={DATA_AS_OF['DWLR telemetry']} />}>
          <StorageChart withTankers={tankersBooked} />
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            {[
              ['Used per day', `${r.demand_kl_day} kL`, 'text-ink'],
              ['Borewells give', `${r.borewell_kl_day} kL`, 'text-aqua-700'],
              ['Municipal gives', `${r.municipal_kl_day} kL`, 'text-aqua-700'],
              ['Net draw', `${(r.demand_kl_day - r.borewell_kl_day - r.municipal_kl_day).toFixed(1)} kL`, 'text-risk-high'],
            ].map(([k, v, c]) => (
              <div key={k}><p className="text-ink-mute">{k}</p><p className={clsx('font-mono text-sm font-semibold tabular-nums', c)}>{v}</p></div>
            ))}
          </div>
        </Card>
      </div>

      {/* Row 2: borewells and actions */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={<span className={te}>{t('borewells')}</span>} subtitle="Chance of failing before the monsoon (≈ 15 June) and the likely window">
          <ul className="divide-y divide-paper-line">
            {wells.map((w) => {
              const open = openWell === w.id
              return (
                <li key={w.id} className="py-3 first:pt-0 last:pb-0">
                  <button onClick={() => setOpenWell(open ? null : w.id)} className="flex w-full items-center gap-3 text-left" aria-expanded={open}>
                    <RiskDot p={w.p_premonsoon} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink">{w.name} {w.status !== 'ok' && <span className="ml-1 rounded bg-risk-medbg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-risk-med">reported {w.status}</span>}</p>
                      <p className={clsx('text-xs text-ink-mute', te)}>{w.win_p10 == null ? t('lowRisk') : `${t('mayFail')} · ${windowText(w.win_p10, w.win_p90)}`}</p>
                    </div>
                    <RiskPill p={w.p_premonsoon} />
                    <ChevronDown size={16} className={clsx('text-ink-mute transition', open && 'rotate-180')} />
                  </button>
                  {open && (
                    <div className="mt-3 space-y-3 rounded-lg bg-paper p-3">
                      {w.win_p10 != null && (
                        <div>
                          <p className="mb-1.5 text-[11px] text-ink-mute">Failure window: most likely day {w.win_p50 ?? '182+'}, range shown P10–P90 (days from today)</p>
                          <RangeBar lo={w.win_p10} mid={w.win_p50 ?? 182} hi={w.win_p90 ?? 182} max={182} tone="risk" />
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div><p className="text-ink-mute">Pump intake</p><p className="font-mono font-semibold">{w.intake_m} m{w.intake_estimated && <span className="text-ink-mute"> (est.)</span>}</p></div>
                        <div><p className="text-ink-mute">Water above pump</p><p className="font-mono font-semibold">{w.available_column_m} m</p></div>
                        <div><p className="text-ink-mute">Peak drawdown</p><p className="font-mono font-semibold">{w.peak_drawdown_m} m</p></div>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">Why</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-soft">{w.drivers.map((d) => <li key={d}>{d}</li>)}</ul>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>

        <Card title={<span className={te}>{t('recommended')}</span>} subtitle="Within a ₹2 lakh budget · extra days before Borewell 2 fails" action={<Link to="/rwa/what-if" className="text-xs font-semibold text-aqua-700 hover:underline">Compare in What if →</Link>}>
          <ul className="space-y-3">
            {BUNDLES.map((b) => {
              const planned = interventions.some((i) => i.title === b.title)
              return (
                <li key={b.id} className="rounded-xl border border-paper-line p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink"><span className="mr-1.5 font-mono text-xs text-ink-mute">{b.id}</span>{b.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-mute">{b.detail}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-lg font-semibold tabular-nums text-ink">{b.days_p50 > 0 ? `+${b.days_p50} days` : '—'}</p>
                      <p className="font-mono text-[11px] text-ink-mute">{b.days_p50 > 0 ? `${b.days_p10}–${b.days_p90} days` : 'helps next monsoon'}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-paper-sunk px-2 py-0.5 font-mono text-xs font-medium text-ink">{inr(b.cost_inr)}</span>
                    <span className={clsx('rounded-md px-2 py-0.5 text-xs', b.season === 'Immediate' ? 'bg-risk-lowbg text-risk-low' : 'bg-aqua-50 text-aqua-700')}>{b.season}</span>
                    <ConfidenceBadge band={b.confidence} short />
                    <button onClick={() => { addIntervention(b.title, 'planned'); setToast(`"${b.title}" added to your plan. Mark it done in Log & history once it's in place.`) }} disabled={planned} className="ml-auto rounded-md border border-paper-line px-2.5 py-1 text-xs font-semibold text-aqua-700 hover:border-aqua-300 disabled:border-transparent disabled:text-risk-low">
                      {planned ? 'In your plan' : 'Add to plan'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      {/* Row 3: the forecast */}
      <Card title={<span className={te}>{t('waterTable')}</span>} subtitle="Depth to water for your hex, next 6 months · depth increases downward, like a borehole" action={<ConfidenceBadge band="Medium" />}>
        <FanChart narrowed={narrowed} intakes={[{ label: 'Borewell 2', depth: 46 }]} />
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Explain>The dark band holds the water table half the time; the light band 9 times out of 10. Ranges are wide because the nearest recorder is 1.8 km away.</Explain>
          <Explain>Falling <b>1.2 m a month</b> (likely 0.8–1.6). When the band reaches a pump intake, minus drawdown, that borewell stops.</Explain>
          <Explain>Recovery depends on when the monsoon arrives. Each of the 100 simulations draws its own onset date between 25 May and 25 June.</Explain>
        </div>
      </Card>

      <Card title={<span className={te}>{t('alerts')}</span>} subtitle="Opens at one threshold, clears at a lower one, so you are not messaged every hour">
        <ul className="divide-y divide-paper-line">
          {alerts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0">
              <LevelBadge level={a.level} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{a.title}</p>
                <p className="text-xs text-ink-mute">{a.body}</p>
              </div>
              {a.confidence && <ConfidenceBadge band={a.confidence} short />}
            </li>
          ))}
        </ul>
      </Card>

      <LogStatus open={logOpen} onClose={() => setLogOpen(false)} onSent={setToast} />
      <Toast msg={toast} onDone={clearToast} />
    </div>
  )
}
