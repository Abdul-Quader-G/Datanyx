import clsx from 'clsx'
import { ArrowRight, Check, NotebookPen, SlidersHorizontal, Truck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BundleChart, FanChart, StorageChart } from '../../components/charts'
import LogStatus from '../../components/LogStatus'
import { Badge, Button, Card, ConfidenceBadge, DataKind, Explain, Fresh, LevelBadge, RangeBar, RiskBadge, SectionTitle, Toast } from '../../components/ui'
import { DEMO_RUN_ID } from '../../data/city'
import { BUNDLES, COMMUNITY, RESILIENCE } from '../../data/community'
import { DATA_AS_OF } from '../../data/operations'
import { alertsFor } from '../../lib/alerts'
import { dayDate, inr, pct, windowText } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { useCountUp } from '../../lib/motion'
import { useStore } from '../../lib/store'

export default function RwaHome() {
  const t = useT()
  const nav = useNavigate()
  const { lang, wells, tankersBooked, setTankersBooked, addIntervention, interventions, reports } = useStore()
  const [logOpen, setLogOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const clearToast = useCallback(() => setToast(null), [])
  const r = RESILIENCE
  const te = lang === 'te' ? 'te' : ''
  const days = useCountUp(tankersBooked ? 6.4 : r.dwc_days.p50, 700, 1)
  const net = +(r.demand_kl_day - r.borewell_kl_day - r.municipal_kl_day).toFixed(1)
  const alerts = alertsFor('rwa').filter((a) => !(tankersBooked && a.rule === 'Order tankers now'))

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">Community Resilience · GM-014</p>
          <h1 className="mt-1.5 text-3xl font-semibold text-slate sm:text-[32px] sm:leading-10">{COMMUNITY.name}, {COMMUNITY.locality}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Fresh iso={DATA_AS_OF['Community logs']} label="Your last log" />
            <Fresh iso={DEMO_RUN_ID} label="Model run" />
            <ConfidenceBadge band={r.confidence} />
            <DataKind kind="Illustrative" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={NotebookPen} onClick={() => setLogOpen(true)} className={te}>{t('logStatus')}</Button>
          <Button icon={SlidersHorizontal} onClick={() => nav('/rwa/what-if')} className={te}>{t('whatIf')}</Button>
        </div>
      </div>

      {/* Hero: Days of Water Cover */}
      <section className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <div className="rounded-card border border-emerald-100 bg-surface p-7 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={clsx('text-md font-semibold text-forest', te)}>{t('daysLeft')}</p>
              <p className={clsx('text-sm text-muted', te)}>{t('daysLeftSub')}</p>
            </div>
            <DataKind kind="Forecast" />
          </div>
          <p className="mt-3 text-sm font-medium text-muted">Likely range (P10–P90)</p>
          <p className="num text-2xl font-semibold text-slate">{r.dwc_days.p10}–{r.dwc_days.p90} days</p>
          <p className={clsx('num mt-1 text-6xl font-semibold tracking-tight text-slate', te)}>
            {days.toFixed(1)} <span className="text-2xl font-medium text-muted">{t('days')} · median</span>
          </p>
          <div className="mt-4"><RangeBar lo={r.dwc_days.p10} mid={tankersBooked ? 6.4 : r.dwc_days.p50} hi={r.dwc_days.p90 + (tankersBooked ? 1.2 : 0)} max={14} unit=" d" /></div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            {([['7 days', r.p_empty.d7], ['14 days', r.p_empty.d14], ['30 days', r.p_empty.d30]] as const).map(([label, p]) => (
              <div key={label} className="rounded-ctl bg-canvas p-3.5">
                <p className="text-[13px] text-muted">Tank empty within {label}</p>
                <p className="num mt-1 text-2xl font-semibold text-slate">{pct(p)}</p>
                <div className="mt-2 h-1.5 rounded-full bg-line"><div className="h-1.5 rounded-full bg-risk-high transition-all duration-500" style={{ width: pct(p) }} /></div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-ctl border border-line px-5 py-4">
            <div>
              <p className={clsx('text-sm text-muted', te)}>{t('orderBy')}</p>
              <p className="text-xl font-semibold text-slate">{dayDate(r.order_by)}</p>
              <p className="text-[13px] text-muted">Tankers can take up to 3.5 days to arrive (P90)</p>
            </div>
            <Button
              variant={tankersBooked ? 'subtle' : 'primary'}
              icon={tankersBooked ? Check : Truck}
              className={clsx('h-11 px-5 text-[15px]', te)}
              onClick={() => { setTankersBooked(!tankersBooked); if (!tankersBooked) setToast('2 × 10 kL tankers booked from an authorised operator at ₹1,200 each. Logged as a planned delivery.') }}
            >
              {tankersBooked ? t('booked') : t('bookTanker')}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4">
            {[
              [t('stored'), `${r.storage_kl} kL`, `of ${r.capacity_kl} kL (sump ${COMMUNITY.sump_kl} + overhead ${COMMUNITY.overhead_kl})`],
              [t('residents'), `${COMMUNITY.residents}`, `${COMMUNITY.lpcd} litres per person a day`],
              [t('flats'), `${COMMUNITY.flats}`, 'one RWA account'],
              [t('supply'), '2 days / week', 'about 40 kL per supply day'],
            ].map(([k, v, s]) => (
              <div key={k} className="rounded-card border border-line bg-surface p-5 shadow-card">
                <p className={clsx('text-sm text-muted', te)}>{k}</p>
                <p className="num mt-1 text-2xl font-semibold text-slate">{v}</p>
                <p className="mt-0.5 text-[13px] text-muted">{s}</p>
              </div>
            ))}
          </div>
          <Card title={<span className={te}>{t('tank14')}</span>} subtitle="2,000 simulated futures of supply, borewells and tanker delays" className="flex-1">
            <StorageChart withTankers={tankersBooked} height={230} />
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm sm:grid-cols-4">
              {[['Used per day', `${r.demand_kl_day} kL`, 'text-slate'], ['Borewells give', `${r.borewell_kl_day} kL`, 'text-emerald'], ['Municipal gives', `${r.municipal_kl_day} kL`, 'text-emerald'], ['Shortfall', `${net} kL/day`, 'text-risk-high']].map(([k, v, c]) => (
                <div key={k}><p className="text-muted">{k}</p><p className={clsx('num text-md font-semibold', c)}>{v}</p></div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* Borewells */}
      <SectionTitle sub="Chance of failing before the monsoon (≈ 15 June) and the likely window" action={<Link to="/rwa/borewells" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-emerald hover:underline">Borewell Monitoring <ArrowRight size={16} /></Link>}>
        <span className={te}>{t('borewells')}</span>
      </SectionTitle>
      <div className="grid gap-4 md:grid-cols-3">
        {wells.map((w) => (
          <Link key={w.id} to="/rwa/borewells" className="rounded-card border border-line bg-surface p-5 shadow-card transition-all duration-200 ease-calm hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-semibold text-slate">{w.name}</p>
                <p className="text-[13px] text-muted">pump intake {w.intake_m} m{w.intake_estimated ? ' (estimated)' : ''}</p>
              </div>
              <RiskBadge p={w.p_premonsoon} />
            </div>
            <p className={clsx('mt-3 text-[15px] text-slate-2', te)}>{w.win_p10 == null ? t('lowRisk') : `${t('mayFail')} · ${windowText(w.win_p10, w.win_p90)}`}</p>
            {w.status !== 'ok' && <Badge tone="amber" className="mt-2">Reported {w.status === 'low' ? 'low yield' : 'dry'}</Badge>}
          </Link>
        ))}
      </div>

      {/* Recommendations */}
      <SectionTitle sub="Within a ₹2 lakh budget · extra days before Borewell 2 fails" action={<Link to="/rwa/what-if" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-emerald hover:underline">Try your own mix <ArrowRight size={16} /></Link>}>
        <span className={te}>{t('recommended')}</span>
      </SectionTitle>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-1">
          {BUNDLES.map((b) => {
            const planned = interventions.find((i) => i.title === b.title)
            return (
              <div key={b.id} className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-card xl:flex-row xl:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-semibold text-slate"><span className="mr-2 text-muted">{b.id}</span>{b.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-2">{b.detail}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge>{inr(b.cost_inr)}</Badge>
                    <Badge tone={b.season === 'Immediate' ? 'green' : 'info'}>{b.season}</Badge>
                    <ConfidenceBadge band={b.confidence} short />
                  </div>
                </div>
                <div className="flex items-center gap-5 xl:flex-col xl:items-end xl:gap-2">
                  <div className="xl:text-right">
                    <p className="num text-3xl font-semibold text-slate">{b.days_p50 > 0 ? `+${b.days_p50}` : '0'}<span className="ml-1 text-md font-medium text-muted">days</span></p>
                    <p className="num text-[13px] text-muted">{b.days_p50 > 0 ? `range ${b.days_p10}–${b.days_p90} days` : 'helps next monsoon'}</p>
                  </div>
                  <Button size="sm" variant={planned ? 'subtle' : 'secondary'} disabled={!!planned} icon={planned ? Check : undefined} onClick={() => { addIntervention(b.title, 'planned'); setToast(`"${b.title}" added to your plan. Mark it done in Borewell Monitoring once it is in place.`) }}>
                    {planned ? 'In your plan' : 'Add to plan'}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
        <Card title="Compare the options" subtitle="Median extra days with the likely range">
          <BundleChart bundles={BUNDLES} height={230} />
          <Explain className="mt-3">Recharge pits add 0 days this summer. They refill the aquifer when it rains, so they are tagged “next monsoon”.</Explain>
        </Card>
      </div>

      {/* Forecast */}
      <SectionTitle sub="Depth to water for your neighbourhood · next 6 months · depth increases downward, like a borehole"><span className={te}>{t('waterTable')}</span></SectionTitle>
      <Card title="Groundwater forecast" subtitle="Kondapur hex · 100 simulated futures" action={<><ConfidenceBadge band="Medium" /><DataKind kind="Forecast" /></>}>
        <FanChart narrowed={reports.length > 2} intakes={[{ label: 'Borewell 2', depth: 46 }]} />
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Explain>The darker band holds the water table half the time, the lighter band 9 times in 10. Ranges are wide because the nearest recorder is 1.8 km away.</Explain>
          <Explain>Falling <b>1.2 m a month</b> (likely 0.8–1.6). When the band reaches a pump intake, minus drawdown, that borewell stops.</Explain>
          <Explain>Recovery depends on when the monsoon arrives. Each simulation draws its own onset date between 25 May and 25 June.</Explain>
        </div>
      </Card>

      {/* Alerts */}
      <SectionTitle><span className={te}>{t('alerts')}</span></SectionTitle>
      <Card>
        <ul className="divide-y divide-line">
          {alerts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start gap-3 py-4 first:pt-0 last:pb-0">
              <LevelBadge level={a.level} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-slate">{a.title}</p>
                <p className="text-sm text-slate-2">{a.body}</p>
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
