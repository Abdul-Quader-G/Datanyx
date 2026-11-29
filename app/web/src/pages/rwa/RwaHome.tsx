import NumberFlow from '@number-flow/react'
import clsx from 'clsx'
import { ArrowRight, Check, Lock, Save, Truck } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FanChart } from '../../components/charts'
import HexMap from '../../components/HexMap'
import { Reveal } from '../../components/story'
import TwinPreview from '../../components/TwinPreview'
import { Badge, Button, COUNT_TIMING, Card, ConfidenceBadge, Details, FreshLine, RangeBar, Toast, riskLevel } from '../../components/ui'
import DepthGauge from '../../components/viz/DepthGauge'
import GainBars from '../../components/viz/GainBars'
import ProbabilityRing from '../../components/viz/ProbabilityRing'
import { RISK_FILL } from '../../components/viz/useOnce'
import WaterRunway from '../../components/viz/WaterRunway'
import { CELLS, CELL_BY_ID, DEMO_RUN_ID, MODEL_RUN } from '../../data/city'
import { COMMUNITIES, ONSET_DAY, buildFanChart, buildStorage, bundlesOf, communityInfo, firstFailingWell, resilienceOf, runWhatIf } from '../../data/community'
import { DATA_AS_OF } from '../../data/operations'
import { openAssistant } from '../../lib/assistant'
import { BRAND_NAME } from '../../lib/brand'
import { chanceOf, formatProb, shortDate, timeAgo, windowText } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { useStore } from '../../lib/store'

/*
 * Residents & RWAs home (DESIGN.md §10): one page that answers "How many days of water do we have, and what
 * do we do now?" in five seconds. Order: hero (answer + water runway) -> pulse row -> your borewells -> top 3
 * actions -> your groundwater -> see it underground. "Try your own mix" lives in the Ask JalRakShak assistant.
 */

const STATUS = { ok: ['Normal', 'green'], low: ['Low yield', 'amber'], dry: ['Dry', 'red'] } as const

function SectionHead({ id, eyebrow, title, action }: { id?: string; eyebrow: string; title: ReactNode; action?: ReactNode }) {
  return (
    <div id={id} className="mb-6 flex scroll-mt-32 flex-wrap items-end justify-between gap-3">
      <div>
        <p className="hud text-accent">{eyebrow}</p>
        <h2 className="mt-2 font-display text-[28px] font-bold leading-9 tracking-[-0.01em] text-slate sm:text-[32px] sm:leading-10">{title}</h2>
      </div>
      {action}
    </div>
  )
}

const LINK = 'inline-flex items-center gap-1.5 text-[15px] font-semibold text-accent transition-colors duration-150 hover:text-slate'

/** A borewell as a tiny shaft with its pump, coloured by risk (aqua low, amber medium, ember high). */
function WellIcon({ risk }: { risk: 'Low' | 'Medium' | 'High' }) {
  return (
    <svg width="16" height="34" viewBox="0 0 16 34" aria-hidden>
      <rect x="6" y="2" width="4" height="30" rx="1.5" className="fill-white/10" />
      <rect x="2" y="2" width="12" height="3" rx="1" className="fill-slate-2" />
      <rect x="3" y="20" width="10" height="7" rx="2" className={RISK_FILL[risk]} />
    </svg>
  )
}

/** Tiny depth sparkline: median water table over the forecast, deeper = lower (like a borehole). */
function DepthSpark({ values, label }: { values: number[]; label: string }) {
  const W = 72, H = 36
  const lo = Math.min(...values), hi = Math.max(...values)
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${2 + ((v - lo) / (hi - lo || 1)) * (H - 4)}`).join(' ')
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="shrink-0">
      <polyline points={pts} fill="none" className="stroke-aqua" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function RwaHome() {
  const t = useT()
  const nav = useNavigate()
  const { hash } = useLocation()
  const { lang, wells, reports, tankersBooked, setTankersBooked, communityId, setCommunity } = useStore()
  const COMMUNITY = communityInfo(communityId)
  const BUNDLES = bundlesOf(communityId)
  const FAN = buildFanChart(false, communityId).forecast
  const firstWell = firstFailingWell(communityId)
  const te = lang === 'te' ? 'te' : ''
  const [toast, setToast] = useState<string | null>(null)
  const clearToast = useCallback(() => setToast(null), [])
  const r = resilienceOf(communityId)
  const now = new Date(new Date(MODEL_RUN).getTime() + 30 * 60000)

  // Days of water cover (booking the tankers moves the median, as before)
  const booked = runWhatIf({ stagger: false, demandCut: 0, pits: 0, tankers: true }, communityId).dwc_p50
  const mid = tankersBooked ? booked : r.dwc_days.p50
  const lo = r.dwc_days.p10
  const hi = r.dwc_days.p90 + (tankersBooked ? booked - r.dwc_days.p50 : 0)


  // Pulse row
  const sortedWells = wells.slice().sort((a, b) => a.name.localeCompare(b.name))
  const safe = wells.filter((w) => riskLevel(w.p_premonsoon) === 'Low').length
  const worst = [...wells].sort((a, b) => b.p_premonsoon - a.p_premonsoon)[0]
  const monthly = (FAN[Math.min(30, FAN.length - 1)].p50 - FAN[0].p50).toFixed(1) // median fall over the first 30 forecast days

  // Water table by the monsoon (forecast), for the depth gauge
  const atOnset = FAN[Math.min(ONSET_DAY, FAN.length - 1)]
  const gmCell = CELL_BY_ID.get(COMMUNITY.hex)

  // Arriving at /rwa#borewells or /rwa#actions (old sub-page links): scroll to that section
  useEffect(() => {
    if (!hash) return
    const t0 = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 60)
    return () => window.clearTimeout(t0)
  }, [hash])

  return (
    <div className="space-y-16">
      {/* ============ 0. The neighbourhood map comes first ============ */}
      <section aria-label="Your neighbourhood on the groundwater map">
        <HexMap
          key={COMMUNITY.hex}
          cells={CELLS}
          metric="dtw"
          selected={COMMUNITY.hex}
          onSelect={(h) => nav(`/map?h3=${h}`)}
          legend={false}
          fresh={false}
          focus={gmCell ? { lng: gmCell.lng, lat: gmCell.lat, zoom: 13.5 } : undefined}
          className="h-[44vh] min-h-[300px] rounded-[20px] border border-line"
        />
      </section>

      {/* ============ 1. Status hero: the answer + the 14-day runway ============ */}
      <section aria-labelledby="dwc-title" className="flex min-h-[60vh] flex-col">
        <label className="hud inline-flex items-center gap-2 text-accent">
          <span className="sr-only">Community</span>
          <select
            id="community"
            value={communityId}
            onChange={(e) => setCommunity(e.target.value)}
            className="hud cursor-pointer appearance-none rounded-full border border-line bg-transparent py-1 pl-3 pr-8 text-accent transition-colors duration-150 hover:border-line-strong focus:border-accent/60 focus:outline-none"
            style={{ backgroundImage: 'linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%)', backgroundPosition: 'right 14px center, right 9px center', backgroundSize: '5px 5px', backgroundRepeat: 'no-repeat' }}
          >
            {COMMUNITIES.map((c) => <option key={c.id} value={c.id} className="bg-night-2 text-ink">{c.name} · {c.locality}</option>)}
          </select>
        </label>
        <FreshLine
          className="mt-1.5"
          iso={DEMO_RUN_ID}
          extra={<><span>· Last log {timeAgo(DATA_AS_OF['Community logs'], now)}</span><span>· Simulated community</span></>}
        />

        <h1 id="dwc-title" className={clsx('mt-8 max-w-[14ch] font-display text-[clamp(48px,8.4vw,124px)] font-bold uppercase leading-[0.92] tracking-[-0.03em] text-slate', te)}>
          <NumberFlow value={Math.round(mid)} {...COUNT_TIMING} style={{ ['--number-flow-mask-height' as string]: '0.05em' }} /> {t('daysOfWaterLeft')}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={clsx('num text-lg text-slate-2', te)}>{t('likely')} {Math.round(lo)}–{Math.round(hi)} {t('days')}</span>
          <ConfidenceBadge band={r.confidence} />
        </div>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-slate-2">
          {chanceOf(r.p_empty.d7)} the tank runs dry within a week: you use {r.demand_kl_day} kL a day, borewells and supply bring {+(r.borewell_kl_day + r.municipal_kl_day).toFixed(1)} kL, and {firstWell} is closest to failing.
        </p>
        <div className="mt-6">
          {/* The one primary action on the page */}
          <Button
            variant={tankersBooked ? 'subtle' : 'primary'}
            icon={tankersBooked ? Check : Truck}
            className={clsx('h-12 px-6 text-[15px]', te)}
            onClick={() => {
              setTankersBooked(!tankersBooked)
              if (!tankersBooked) setToast('2 × 10 kL tankers booked from an authorised operator at ₹1,200 each. Logged as a planned delivery.')
            }}
          >
            {tankersBooked ? t('booked') : `${t('orderBy')} ${shortDate(r.order_by)}`}
          </Button>
        </div>

        <div className="mt-auto pt-10">
          <WaterRunway
            days={buildStorage(undefined, tankersBooked, communityId).slice(0, 14)}
            capacity={r.capacity_kl}
            orderBy={r.order_by}
            empty={{ lo, mid, hi }}
          />
        </div>
      </section>

      {/* ============ Pulse row: three signals at a glance ============ */}
      <section aria-label="At a glance" className="-mt-6 grid gap-4 sm:grid-cols-3">
        <div className="glass-top flex items-center gap-4 rounded-[20px] border border-line bg-surface p-5">
          <span className="flex shrink-0 items-end gap-1.5" role="img" aria-label={`${safe} of ${wells.length} borewells safe through the monsoon: ${sortedWells.map((w) => `${w.name} ${riskLevel(w.p_premonsoon)} risk`).join(', ')}`}>
            {sortedWells.map((w) => <WellIcon key={w.id} risk={riskLevel(w.p_premonsoon)} />)}
          </span>
          <span className="min-w-0">
            <span className="block font-display text-2xl font-bold text-slate">{safe} of {wells.length}</span>
            <span className="block text-sm text-muted">borewells safe through the monsoon</span>
          </span>
        </div>
        <div className="glass-top flex items-center gap-4 rounded-[20px] border border-line bg-surface p-5">
          <ProbabilityRing p={worst.p_premonsoon} size={52} showLevel={false} />
          <span className="min-w-0">
            <span className="block font-display text-lg font-bold leading-6 text-slate">{worst.name}</span>
            <span className="block text-sm text-muted">highest risk · {formatProb(worst.p_premonsoon).endsWith('%') ? `${formatProb(worst.p_premonsoon)} before monsoon` : `${formatProb(worst.p_premonsoon).toLowerCase()} to fail before monsoon`}</span>
          </span>
        </div>
        <div className="glass-top flex items-center gap-4 rounded-[20px] border border-line bg-surface p-5">
          <DepthSpark values={FAN.filter((_, i) => i % 7 === 0).map((p) => p.p50)} label={`Water table median forecast over 6 months, falling about ${monthly} m a month before the monsoon`} />
          <span className="min-w-0">
            <span className="block font-display text-lg font-bold leading-6 text-slate">Water table</span>
            <span className="block text-sm text-muted">falling ~{monthly} m a month</span>
          </span>
        </div>
      </section>

      {/* ============ 2. Your borewells ============ */}
      <Reveal>
        <SectionHead id="borewells" eyebrow="Pump intake vs the water table" title={<span className={te}>{t('yourBorewells')}</span>} />
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,400px)_1fr]">
          <Card>
            <DepthGauge
              wells={wells.slice().sort((a, b) => a.name.localeCompare(b.name)).map((w) => ({ id: w.id, name: w.name, intake: w.intake_m, total: w.total_depth_m, risk: riskLevel(w.p_premonsoon) }))}
              p05={atOnset.p05} p50={atOnset.p50} p95={atOnset.p95}
              bandLabel={`By the monsoon, ${shortDate(atOnset.date)}`}
            />
          </Card>
          <ul className="space-y-3">
            {wells.map((w) => {
              const mine = reports.filter((x) => x.well === w.id)
              return (
                <li key={w.id} className="glass-top rounded-[20px] border border-line bg-surface p-5">
                  <div className="grid items-center gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[180px_auto_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <p className="font-display text-xl font-bold text-slate">{w.name}</p>
                      <p className="text-[13px] text-muted">{w.total_depth_m} m deep · {w.age_years} years old{w.intake_estimated ? ' · intake estimated' : ''}</p>
                      <Badge tone={STATUS[w.status][1]} className="mt-2">{STATUS[w.status][0]}</Badge>
                    </div>
                    <ProbabilityRing p={w.p_premonsoon} />
                    <div className="min-w-0 sm:col-span-2 xl:col-span-1">
                      {w.win_p10 == null ? (
                        <p className="text-sm text-slate-2"><span className="font-medium text-slate">Likely failure</span> beyond the 6-month forecast</p>
                      ) : (
                        <>
                          <p className="text-sm text-slate-2"><span className="font-medium text-slate">Likely failure</span> {windowText(w.win_p10, w.win_p90)} · most likely day {w.win_p50 ?? '182+'}</p>
                          <div className="mt-2"><RangeBar lo={w.win_p10} mid={w.win_p50 ?? 182} hi={w.win_p90 ?? 182} max={182} tone="risk" labels={[`day ${w.win_p10}`, w.win_p90 == null ? 'beyond day 182' : `day ${w.win_p90}`]} /></div>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="mt-4">
                    <Details summary={<span className="text-sm">More about {w.name}</span>}>
                      <div className="grid gap-6 md:grid-cols-2">
                        <div>
                          <p className="hud text-muted">Failure probability by horizon</p>
                          <ul className="mt-3 space-y-2.5">
                            {([['30 days', w.p30], ['60 days', w.p60], ['90 days', w.p90]] as const).map(([k, p]) => (
                              <li key={k} className="grid grid-cols-[64px_1fr_64px] items-center gap-3 text-sm">
                                <span className="text-slate-2">{k}</span>
                                <span className="h-2 rounded-full bg-soft"><span className="block h-2 rounded-full bg-risk-high/70" style={{ width: `${Math.round(p * 100)}%` }} /></span>
                                <span className="num text-right text-[13px] leading-tight text-slate">{formatProb(p)}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="hud mt-5 text-muted">Why this risk</p>
                          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-2">{w.drivers.map((d) => <li key={d}>{d}</li>)}</ul>
                        </div>
                        <div>
                          <label htmlFor={`hours-${w.id}`} className="hud text-muted">Weekly pump hours (optional)</label>
                          <div className="mt-2 flex gap-2">
                            <input id={`hours-${w.id}`} type="number" min={0} max={168} defaultValue={w.id === 'BW1' ? 42 : w.id === 'BW2' ? 38 : 45} className="num h-11 w-28 rounded-[14px] border border-line bg-canvas px-3 text-[15px] text-slate focus:border-accent/60 focus:outline-none" />
                            <Button size="sm" icon={Save} className="h-11" onClick={() => setToast(`Pump hours saved for ${w.name} this week.`)}>Save</Button>
                          </div>
                          <p className="mt-1.5 text-[13px] text-muted">After 14 days of pump logs the twin re-fits this well's drawdown to your own data.</p>
                          <p className="hud mt-5 text-muted">Reports</p>
                          {mine.length === 0 ? <p className="mt-2 text-sm text-muted">No reports yet.</p> : (
                            <ul className="mt-2 divide-y divide-line">
                              {mine.map((m) => (
                                <li key={m.id} className="flex items-center gap-3 py-2">
                                  <Badge tone={STATUS[m.status][1]}>{STATUS[m.status][0]}</Badge>
                                  <span className="ml-auto text-sm text-muted">{timeAgo(m.at, now)}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </Details>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
        <p className="mt-4 flex items-start gap-2 text-sm text-muted"><Lock size={15} className="mt-0.5 shrink-0" aria-hidden />Well-level data is shown only to your RWA. Authorities see neighbourhood totals, and reported data is never used for enforcement against your community.</p>
      </Reveal>

      {/* ============ 3. What you can do: the top 3 actions ============ */}
      <Reveal>
        <SectionHead id="actions" eyebrow={`Extra days before ${firstWell} fails`} title={<span className={te}>{t('whatYouCanDo')}</span>} />
        <GainBars items={BUNDLES.slice(0, 3).map((b) => ({ id: b.id, title: b.title, detail: b.detail, p10: b.days_p10, p50: b.days_p50, p90: b.days_p90, cost: b.cost_inr, season: b.season }))} max={Math.max(30, Math.ceil(Math.max(...BUNDLES.slice(0, 3).map((b) => b.days_p90)) / 10) * 10)} />
        <button onClick={openAssistant} className={clsx(LINK, 'mt-5')}>
          Try your own mix <ArrowRight size={16} aria-hidden /> Ask {BRAND_NAME}
        </button>
      </Reveal>

      {/* ============ 4. Your groundwater ============ */}
      <Reveal>
        <SectionHead
          eyebrow="Your neighbourhood · next 6 months"
          title={<span className={te}>{t('yourGroundwater')}</span>}
          action={<Link to="/map" className={LINK}>Open full map <ArrowRight size={16} /></Link>}
        />
        <div>
          <Card title="Depth to water" subtitle="Darker band: half of futures · lighter band: 9 in 10 · depth increases downward">
            <FanChart narrowed={reports.length > 2} height={300} communityId={communityId} />
          </Card>
        </div>
      </Reveal>

      {/* ============ 5. See it underground ============ */}
      <Reveal>
        <div className="glass-top relative overflow-hidden rounded-[20px] border border-line bg-surface">
          <TwinPreview className="relative h-[300px] sm:h-[380px]" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night/90 via-night/40 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
            <p className="hud text-accent">3D twin</p>
            <h2 className={clsx('mt-2 max-w-md font-display text-[28px] font-bold leading-9 text-slate sm:text-[36px] sm:leading-[44px]', te)}>{t('seeUnderground')}</h2>
            <p className="mt-2 max-w-md text-md text-slate-2">Watch the water table fall under Green Meadows and see why one borewell fails before the others.</p>
            <Link to="/simulation" className={clsx(LINK, 'mt-5')}>Open 3D twin <ArrowRight size={16} /></Link>
          </div>
        </div>
      </Reveal>

      <Toast msg={toast} onDone={clearToast} />
    </div>
  )
}
