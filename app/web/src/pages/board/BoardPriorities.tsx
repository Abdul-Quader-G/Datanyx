import clsx from 'clsx'
import { AlertTriangle, ArrowRight, Download, Gauge, RotateCcw, Search, SlidersHorizontal, Users, Waves } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import HexMap from '../../components/HexMap'
import HexPanel from '../../components/HexPanel'
import { Button, Card, ConfidenceBadge, Explain, Fresh, Kpi, LevelBadge, PageHeader, Segmented, SectionTitle, td, th } from '../../components/ui'
import { CELLS, DEMO_RUN_ID, DIVISIONS, GM_HEX } from '../../data/city'
import { DIVISION_FORECASTS } from '../../data/operations'
import type { Cell } from '../../data/types'
import { alertsFor } from '../../lib/alerts'
import { useStore } from '../../lib/store'

const DEFAULT_W = { H: 0.35, E: 0.25, U: 0.15, V: 0.15, A: 0.1 }
type W = typeof DEFAULT_W
const W_LABEL: Record<keyof W, string> = { H: 'Hazard: failure probability', E: 'Exposure: people on groundwater', U: 'Urgency: how soon', V: 'Coping deficit', A: 'Actionability: days per rupee' }

function rerank(w: W): Cell[] {
  const same = (Object.keys(w) as (keyof W)[]).every((k) => Math.abs(w[k] - DEFAULT_W[k]) < 1e-6)
  if (same) return CELLS
  const sum = Object.values(w).reduce((a, b) => a + b, 0) || 1
  return CELLS.map((c) => ({ c, pri: Math.round(((w.H * c.components.H + w.E * c.components.E + w.U * c.components.U + w.V * c.components.V + w.A * c.components.A) / sum) * 100) }))
    .sort((a, b) => b.pri - a.pri)
    .map(({ c, pri }, i) => { const s = c.rank_p50 - c.rank_p10; return { ...c, pri, rank_p50: i + 1, rank_p10: Math.max(1, i + 1 - s), rank_p90: i + 1 + s * 2, voi: Math.round(pri * (1 - c.ci)) } })
}

/** Rule-based next step from the PRI components (§8.2). */
export function recommendedAction(c: Cell) {
  if (c.ci_band === 'Low' && c.pri >= 55) return 'Verify first: install a sensor kit'
  if (c.decline_p50 >= 1.3) return 'Inspect commercial extraction and filling points'
  if (c.components.H >= 0.75 && c.components.U >= 0.7) return 'Pre-position tankers; advise staggered pumping'
  if (c.components.A >= 0.55) return 'Fund recharge and demand-reduction bundles'
  if (c.components.E >= 0.9) return 'Prioritise municipal supply allocation'
  if (c.pri >= 50) return 'Advise staggered pumping; check RWA tank levels'
  return 'Monitor; promote rainwater harvesting'
}

function exportCsv(rows: Cell[], custom: boolean) {
  const out = [['rank_p50', 'rank_p10', 'rank_p90', 'h3', 'locality', 'division', 'pri', 'confidence', 'population', 'dtw_p50_m', 'decline_m_per_month', 'recommended_action', 'weights_version', 'run_id'].join(',')]
  rows.forEach((c) => out.push([c.rank_p50, c.rank_p10, c.rank_p90, c.h3, c.locality, c.division, c.pri, c.ci_band, c.pop, c.dtw_p50, c.decline_p50, `"${recommendedAction(c)}"`, custom ? 'custom' : 'v1-default', DEMO_RUN_ID].join(',')))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/csv' }))
  a.download = 'ngdt-priority-list-2027-03-08.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function BoardPriorities() {
  const { area } = useStore()
  const [weights, setWeights] = useState(DEFAULT_W)
  const [showW, setShowW] = useState(false)
  const [selected, setSelected] = useState<string | null>(GM_HEX)
  const [division, setDivision] = useState('all')
  const [conf, setConf] = useState<'all' | 'High' | 'Medium' | 'Low'>('all')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(15)
  const cells = useMemo(() => rerank(weights), [weights])
  const custom = cells !== CELLS
  const ranked = useMemo(() => [...cells].sort((a, b) => a.rank_p50 - b.rank_p50), [cells])
  const rows = ranked.filter((c) => (division === 'all' || c.division === division) && (conf === 'all' || c.ci_band === conf) && (!q || c.locality.toLowerCase().includes(q.toLowerCase())))
  const sel = selected ? cells.find((c) => c.h3 === selected) : null
  const gaps = DIVISION_FORECASTS.filter((d) => d.gap_72h > 0)
  const alerts = alertsFor('board').slice(0, 4)

  return (
    <div>
      <PageHeader
        eyebrow="Water Board · Action Priorities"
        title="Where do we act first this week?"
        meta={<><Fresh iso={DEMO_RUN_ID} label="Model run" /><span className="text-[13px] text-muted">Weights {custom ? 'custom (not saved)' : 'v1 · default'}</span></>}
        actions={<>
          <Button icon={SlidersHorizontal} variant={showW ? 'subtle' : 'secondary'} onClick={() => setShowW(!showW)}>Priority weights</Button>
          <Button icon={Download} variant="primary" onClick={() => exportCsv(rows, custom)}>Export CSV</Button>
        </>}
      >
        About 900 hexes ranked by the Action Priority Index. Rank ranges come from 100 model runs. Treat hexes with heavily overlapping ranges as tied.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={AlertTriangle} tone="alert" label="Hexes with PRI 70+" value={CELLS.filter((c) => c.pri >= 70).length} context="Highest-priority neighbourhoods this week" />
        <Kpi icon={Waves} label="Borewell failure clusters" value={CELLS.filter((c) => c.components.H >= 0.6).length} context="Hexes where hazard (failure probability) is 0.6 or more" />
        <Kpi icon={Users} label="People in top 20 hexes" value={ranked.slice(0, 20).reduce((s, c) => s + c.pop, 0)} context="Estimated population (synthetic demo data)" />
        <Kpi icon={Gauge} label="Divisions short of tankers" value={`${gaps.length} of ${DIVISION_FORECASTS.length}`} context="Forecast 72-hour delivery gap" />
      </div>

      {showW && (
        <Card className="mt-5 animate-fadeUp" title="Priority weights" subtitle="A policy choice agreed at the stakeholder workshop. Every change is versioned and printed on exports." action={<Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setWeights(DEFAULT_W)}>Reset to v1</Button>}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(DEFAULT_W) as (keyof W)[]).map((k) => (
              <label key={k} className="text-sm">
                <span className="flex justify-between gap-2"><span className="font-medium text-slate">{W_LABEL[k]}</span><span className="num font-semibold text-emerald">{weights[k].toFixed(2)}</span></span>
                <input id={`w-${k}`} type="range" min={0} max={0.6} step={0.05} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: +e.target.value })} className="mt-2 w-full" />
              </label>
            ))}
          </div>
        </Card>
      )}

      <SectionTitle sub="Coloured by priority, hatched by confidence. Click a hexagon for detail.">Priority map</SectionTitle>
      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <HexMap cells={cells} metric="pri" selected={selected} onSelect={setSelected} area={area} className="h-[600px]" />
        {sel ? <HexPanel cell={sel} onClose={() => setSelected(null)} /> : <Explain>Select a hexagon on the map to see its components and range.</Explain>}
      </div>

      <SectionTitle sub={`${rows.length} hexes match`} action={<span className="text-[13px] text-muted">Recommended actions are rule-based suggestions from the index components</span>}>Ranked priority zones</SectionTitle>
      <Card bodyClass="!px-0 !pb-2" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-6 pb-4">
          <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input id="zone-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by locality" aria-label="Filter by locality" className="h-10 w-full rounded-ctl border border-line pl-9 pr-3 text-sm focus:border-emerald/50 focus:outline-none" />
          </label>
          <select id="division-filter" aria-label="Division" value={division} onChange={(e) => setDivision(e.target.value)} className="h-10 rounded-ctl border border-line bg-surface px-3 text-sm text-slate focus:border-emerald/50 focus:outline-none">
            <option value="all">All divisions</option>
            {DIVISIONS.map((d) => <option key={d.name}>{d.name}</option>)}
          </select>
          <Segmented label="Confidence" value={conf} onChange={setConf} options={[{ value: 'all', label: 'All' }, { value: 'High', label: 'High' }, { value: 'Medium', label: 'Medium' }, { value: 'Low', label: 'Low' }]} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px]">
            <thead className="border-y border-line bg-soft/60">
              <tr><th className={clsx(th, 'pl-6')}>Rank</th><th className={th}>Location</th><th className={th}>PRI</th><th className={th}>Confidence</th><th className={th}>Estimated impact</th><th className={clsx(th, 'pr-6')}>Recommended action</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.slice(0, limit).map((c) => (
                <tr key={c.h3} onClick={() => { setSelected(c.h3); window.scrollTo({ top: 420, behavior: 'smooth' }) }} className={clsx('cursor-pointer transition-colors hover:bg-canvas', selected === c.h3 && 'bg-emerald-50/50')}>
                  <td className={clsx(td, 'pl-6')}><span className="num text-md font-semibold">#{c.rank_p50}</span><span className="num block text-[13px] text-muted">{c.rank_p10}–{c.rank_p90}</span></td>
                  <td className={td}><span className="font-medium">{c.locality}</span>{c.h3 === GM_HEX && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-forest">GM-014</span>}<span className="block text-[13px] text-muted">{c.division}</span></td>
                  <td className={td}>
                    <div className="flex items-center gap-3"><span className="num w-7 text-md font-semibold">{c.pri}</span><span className="h-2 w-24 rounded-full bg-line"><span className="block h-2 rounded-full bg-[#D88B5A]" style={{ width: `${c.pri}%` }} /></span></div>
                  </td>
                  <td className={td}><ConfidenceBadge band={c.ci_band} short /></td>
                  <td className={td}><span className="num">{c.pop.toLocaleString('en-IN')}</span> people<span className="block text-[13px] text-muted">falling {c.decline_p50} m/mo</span></td>
                  <td className={clsx(td, 'pr-6')}>{recommendedAction(c)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > limit && <div className="px-6 pt-3"><Button size="sm" variant="ghost" onClick={() => setLimit(limit + 25)}>Show 25 more</Button></div>}
      </Card>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <Card title="Tanker capacity gaps" subtitle="Forecast shortfall over the next 72 hours" action={<Link to="/board/tankers" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">Tanker Intelligence <ArrowRight size={15} /></Link>}>
          <ul className="space-y-3">
            {gaps.map((d) => (
              <li key={d.division} className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-medium text-slate">{d.division}</span>
                <span className="num text-[15px] font-semibold text-risk-high">{d.gap_72h} bookings short <span className="font-normal text-muted">· p {Math.round(d.p_gap * 100)}%</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Open alerts" action={<Link to="/alerts" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">All alerts <ArrowRight size={15} /></Link>}>
          <ul className="divide-y divide-line">
            {alerts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><LevelBadge level={a.level} /><div className="min-w-0"><p className="text-[15px] font-medium text-slate">{a.title}</p><p className="text-sm text-muted">{a.scope}</p></div></li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
