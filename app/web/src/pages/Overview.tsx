import { Activity, AlertTriangle, ArrowRight, Droplets, Gauge, Hexagon, MapPin, ShieldCheck, Waves } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import HexMap from '../components/HexMap'
import { Badge, Card, ConfidenceBadge, DataKind, Kpi, LevelBadge, SectionTitle } from '../components/ui'
import { AS_OF, CELLS, GM_HEX, META, MODEL_RUN } from '../data/city'
import { BOREWELLS, RESILIENCE } from '../data/community'
import { DATA_AS_OF } from '../data/operations'
import { alertsFor } from '../lib/alerts'
import { chanceOf, clockTime, dayDate, formatShare, shortDate, timeAgo } from '../lib/format'
import { ROLE_BY_ID } from '../lib/roles'
import { useStore } from '../lib/store'
import type { Role } from '../data/types'

function Spotlight({ role }: { role: Role }) {
  const top = [...CELLS].sort((a, b) => a.rank_p50 - b.rank_p50)[0]
  const voi = [...CELLS].sort((a, b) => b.voi - a.voi)[0]
  const map: Record<Role, { title: string; value: string; body: string; to: string; cta: string }> = {
    rwa: { title: 'Green Meadows · GM-014', value: `About ${Math.round(RESILIENCE.dwc_days.p50)} days of water`, body: `${chanceOf(RESILIENCE.p_empty.d7)} the tank runs dry within 7 days. Order tankers by ${dayDate(RESILIENCE.order_by)}.`, to: '/rwa', cta: 'Open Community Resilience' },
    board: { title: 'Highest priority this week', value: `${top.locality} · PRI ${top.pri}`, body: `Rank ${top.rank_p50} (likely ${top.rank_p10}–${top.rank_p90}). ${CELLS.filter((c) => c.pri >= 70).length} hexes score 70 or more.`, to: '/board', cta: 'Open Action Priorities' },
    research: { title: 'Best place for the next monitoring well', value: voi.locality, body: `Value of information ${voi.voi}. Priority ${voi.pri} with nearest data ${voi.nearest_obs_km} km away.`, to: '/research', cta: 'Open Research & Insights' },
  }
  const s = map[role]
  return (
    <div className="flex h-full flex-col rounded-card bg-forest p-6 text-white dark:rounded-[20px] dark:border dark:border-accent/30 dark:bg-accent/[0.12]">
      <p className="hud text-white/70 dark:text-accent">Your next decision</p>
      <p className="mt-3 text-sm text-white/80">{s.title}</p>
      <p className="mt-1 text-2xl font-semibold leading-tight">{s.value}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-white/85">{s.body}</p>
      <Link to={s.to} className="mt-auto inline-flex items-center gap-2 pt-6 text-[15px] font-semibold text-white hover:underline">{s.cta} <ArrowRight size={17} /></Link>
    </div>
  )
}

export default function Overview() {
  const { role } = useStore()
  const nav = useNavigate()
  const [metric, setMetric] = useState<'pri' | 'dtw' | 'decline' | 'ci'>('pri')
  const r = role ?? 'board'
  const high = CELLS.filter((c) => c.pri >= 70).length
  const riskyWells = BOREWELLS.filter((w) => w.p_premonsoon >= 0.5).length
  const hazardHexes = CELLS.filter((c) => c.components.H >= 0.5).length
  const confHM = formatShare(CELLS.filter((c) => c.ci_band !== 'Low').length / CELLS.length)
  const pilot = CELLS.filter((c) => c.pilot).length
  const top = useMemo(() => [...CELLS].sort((a, b) => a.rank_p50 - b.rank_p50).slice(0, 6), [])
  const alerts = alertsFor(r).slice(0, 3)

  return (
    <div>
      {/* Map + priorities: the map comes first */}
      <SectionTitle sub="Click a hexagon to open it in Groundwater Intelligence." action={<Link to="/map" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-emerald hover:underline">Open full map <ArrowRight size={16} /></Link>}>
        Groundwater across Hyderabad
      </SectionTitle>
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <HexMap cells={CELLS} metric={metric} onMetricChange={(m) => setMetric(m as typeof metric)} selected={GM_HEX} onSelect={(h) => nav(`/map?h3=${h}`)} className="h-[520px] rounded-[20px] border border-line" />
        <Card title="Top priority zones" subtitle="Action Priority Index with likely rank range" action={<Link to="/board" className="text-sm font-semibold text-emerald hover:underline">All zones</Link>}>
          <ol className="-mx-2 space-y-0.5">
            {top.map((c) => (
              <li key={c.h3}>
                <button onClick={() => nav(`/map?h3=${c.h3}`)} className="grid w-full grid-cols-[32px_1fr_auto] items-center gap-3 rounded-ctl px-2 py-2.5 text-left hover:bg-canvas">
                  <span className="num text-sm font-semibold text-muted">#{c.rank_p50}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-slate">{c.locality}</span>
                    <span className="num block text-[13px] text-muted">likely rank {c.rank_p10}–{c.rank_p90}</span>
                  </span>
                  <span className="flex items-center gap-2"><ConfidenceBadge band={c.ci_band} short /><span className="num w-8 text-right text-lg font-semibold text-slate">{c.pri}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Hero */}
      <section className="mt-10 grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="glass-top rounded-card border border-line bg-surface p-7 shadow-card sm:p-8 dark:rounded-[20px]">
          <p className="eyebrow">Hyderabad · GHMC · {ROLE_BY_ID[r].label}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-slate sm:text-4xl">Groundwater intelligence for Hyderabad</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-2">Understand neighbourhood water stress. Forecast what comes next. Act before wells run dry.</p>
          <dl className="mt-7 grid gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="flex items-center gap-1.5 text-sm text-muted"><Activity size={15} /> Monitoring status</dt>
              <dd className="mt-1 flex items-center gap-2 text-md font-semibold text-slate"><span className="h-2 w-2 rounded-full bg-risk-low" />Operational</dd>
              <dd className="text-[13px] text-muted">{META.n_stations} telemetry stations · last reading {META.dwlr_months[1]}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-sm text-muted"><Gauge size={15} /> Latest model run</dt>
              <dd className="num mt-1 text-md font-semibold text-slate">{clockTime(MODEL_RUN)}, {shortDate(AS_OF)}</dd>
              <dd className="text-[13px] text-muted">{META.n_members}-member ensemble, forecast to {shortDate(META.horizon_end)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-sm text-muted"><Waves size={15} /> Data freshness</dt>
              <dd className="num mt-1 text-md font-semibold text-slate">Recorders {timeAgo(DATA_AS_OF['DWLR telemetry'])}</dd>
              <dd className="text-[13px] text-muted">Periodic wells {timeAgo(DATA_AS_OF['Periodic wells (CGWB)'])}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-sm text-muted"><MapPin size={15} /> Coverage</dt>
              <dd className="num mt-1 text-md font-semibold text-slate">{CELLS.length} hexes · ≈ {Math.round(CELLS.length * 0.74)} km²</dd>
              <dd className="text-[13px] text-muted">Pilot: Gachibowli–Madhapur–Kondapur–Nanakramguda</dd>
            </div>
          </dl>
        </div>
        <Spotlight role={r} />
      </section>

      {/* KPIs */}
      <SectionTitle sub="Computed from the latest daily run. Simulated data where marked.">Key indicators</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={Hexagon} label="Monitored H3 cells" value={CELLS.length} context={`Resolution 8 across GHMC; ${pilot} pilot hexes at full data.`} />
        <Kpi icon={AlertTriangle} label="High-priority zones" value={high} tone="alert" context="Hexes with an Action Priority Index of 70 or more." />
        <Kpi icon={Waves} label="Borewells at elevated risk" value={`${riskyWells} of ${BOREWELLS.length}`} context={`Registered pilot wells above 50% pre-monsoon failure risk. ${hazardHexes} hexes have high hazard.`} foot={<DataKind kind="Simulated" />} />
        <Kpi icon={Droplets} label="Communities under stress" value={`1 of 1`} context={`Reporting communities with under 7 days of water: Green Meadows (≈ ${Math.round(RESILIENCE.dwc_days.p50)} days).`} foot={<DataKind kind="Simulated" />} />
        <Kpi icon={ShieldCheck} label="Model confidence" value={confHM} context="Share of hexes rated Medium or High confidence. The rest are shown as ranges only." />
      </div>


      {/* Alerts + data trust */}
      <div className="mt-10 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Latest alerts" subtitle="Shown for your role" action={<Link to="/alerts" className="text-sm font-semibold text-emerald hover:underline">View all</Link>}>
          {alerts.length === 0 ? <p className="text-md text-muted">No open alerts for this role.</p> : (
            <ul className="divide-y divide-line">
              {alerts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                  <LevelBadge level={a.level} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium text-slate">{a.title}</p>
                    <p className="text-sm text-muted">{a.scope} · {timeAgo(a.opened_at)}</p>
                  </div>
                  {a.confidence && <ConfidenceBadge band={a.confidence} short />}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="How to read the numbers" subtitle="Every figure carries its type, range and age">
          <ul className="space-y-3 text-[15px]">
            <li className="flex items-start gap-3"><DataKind kind="Observed" /><span className="text-slate-2">Measured by a recorder, sensor or survey.</span></li>
            <li className="flex items-start gap-3"><DataKind kind="Model estimate" /><span className="text-slate-2">The twin's best estimate for today, with a range.</span></li>
            <li className="flex items-start gap-3"><DataKind kind="Forecast" /><span className="text-slate-2">Future values, always shown as a range first.</span></li>
            <li className="flex items-start gap-3"><DataKind kind="Simulated" /><span className="text-slate-2">Generated for this scenario; not a real-world record.</span></li>
            <li className="flex items-start gap-3"><Badge tone="brand">High · Medium · Low</Badge><span className="text-slate-2">Confidence, from how much nearby recent data exists.</span></li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
