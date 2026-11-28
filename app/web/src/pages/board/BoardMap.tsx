import clsx from 'clsx'
import { Download, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import HexMap, { MapLegend, type Metric } from '../../components/HexMap'
import { Card, ConfidenceBadge, Explain, PageHeader, RangeBar, Segmented, Stat } from '../../components/ui'
import { CELLS, CELL_BY_ID, GM_HEX } from '../../data/city'
import type { Cell } from '../../data/types'

const DEFAULT_W = { H: 0.35, E: 0.25, U: 0.15, V: 0.15, A: 0.1 }
const W_LABEL: Record<keyof typeof DEFAULT_W, string> = { H: 'Hazard: failure probability', E: 'Exposure: people on groundwater', U: 'Urgency: how soon', V: 'Coping deficit', A: 'Actionability: days per ₹' }

function rerank(weights: typeof DEFAULT_W): Cell[] {
  const same = Object.entries(weights).every(([k, v]) => Math.abs(v - DEFAULT_W[k as keyof typeof DEFAULT_W]) < 1e-6)
  if (same) return CELLS
  const sum = Object.values(weights).reduce((a, b) => a + b, 0) || 1
  const scored = CELLS.map((c) => {
    const s = (weights.H * c.components.H + weights.E * c.components.E + weights.U * c.components.U + weights.V * c.components.V + weights.A * c.components.A) / sum
    return { c, pri: Math.round(s * 100) }
  }).sort((a, b) => b.pri - a.pri)
  return scored.map(({ c, pri }, i) => {
    const spread = c.rank_p50 - c.rank_p10
    return { ...c, pri, rank_p50: i + 1, rank_p10: Math.max(1, i + 1 - spread), rank_p90: i + 1 + spread * 2, voi: Math.round(pri * (1 - c.ci)) }
  })
}

function exportCsv(cells: Cell[], custom: boolean) {
  const rows = [['rank_p50', 'rank_p10', 'rank_p90', 'h3', 'locality', 'division', 'pri', 'confidence', 'dtw_p50_m', 'decline_m_per_month', 'weights_version'].join(',')]
  cells.slice(0, 50).forEach((c) => rows.push([c.rank_p50, c.rank_p10, c.rank_p90, c.h3, c.locality, c.division, c.pri, c.ci_band, c.dtw_p50, c.decline_p50, custom ? 'custom' : 'v1-default'].join(',')))
  const blob = new Blob([rows.join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'ngdt-priority-list-2027-03-08.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function BoardMap() {
  const [metric, setMetric] = useState<Metric>('pri')
  const [selected, setSelected] = useState<string | null>(GM_HEX)
  const [weights, setWeights] = useState(DEFAULT_W)
  const [showWeights, setShowWeights] = useState(false)
  const cells = useMemo(() => rerank(weights), [weights])
  const ranked = useMemo(() => [...cells].sort((a, b) => a.rank_p50 - b.rank_p50), [cells])
  const custom = cells !== CELLS
  const sel = selected ? cells.find((c) => c.h3 === selected) ?? CELL_BY_ID.get(selected) : null
  const pilot = CELLS.filter((c) => c.pilot)

  return (
    <div>
      <PageHeader eyebrow="Water Board · HMWSSB and Groundwater Department" title="Where do we act first this week?" right={
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowWeights(!showWeights)} className={clsx('flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium', showWeights ? 'border-aqua-500 bg-aqua-50 text-aqua-700' : 'border-paper-line bg-white text-ink hover:border-aqua-300')}><SlidersHorizontal size={15} /> Priority weights</button>
          <button onClick={() => exportCsv(ranked, custom)} className="flex items-center gap-2 rounded-lg bg-aqua-700 px-3 py-2 text-sm font-semibold text-white hover:bg-aqua-600"><Download size={15} /> Export priority list</button>
        </div>
      }>
        About 900 hexes across GHMC, ranked by the Action Priority Index. Rank ranges come from 100 model runs; hatched and faded hexes have less data behind them.
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-4 rounded-xl border border-paper-line bg-white p-4 sm:grid-cols-4">
        <Stat label="GHMC average depth to water" value={`${(CELLS.reduce((s, c) => s + c.dtw_p50, 0) / CELLS.length).toFixed(1)} m`} sub="Hyderabad district alone: 11.1 m (4.8 m a year ago)" />
        <Stat label="Hexes falling > 1 m a month" value={CELLS.filter((c) => c.decline_p50 > 1).length} sub="mostly west of Mehdipatnam" />
        <Stat label="Pilot cluster" value={`${pilot.length} hexes`} sub="full data: registry, logs, sensors" />
        <Stat label="Low-confidence hexes" value={`${Math.round((CELLS.filter((c) => c.ci_band === 'Low').length / CELLS.length) * 100)}%`} sub="no data within 3 km in 90 days" />
      </div>

      {showWeights && (
        <Card className="mb-5" title="Priority weights" subtitle="A policy choice, agreed at the stakeholder workshop. Every change is versioned and printed on exports." action={<button onClick={() => setWeights(DEFAULT_W)} className="flex items-center gap-1 text-xs font-semibold text-aqua-700"><RotateCcw size={13} /> Reset to v1</button>}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(DEFAULT_W) as (keyof typeof DEFAULT_W)[]).map((k) => (
              <label key={k} className="text-xs">
                <span className="flex justify-between"><span className="font-medium text-ink">{W_LABEL[k]}</span><span className="font-mono text-aqua-700">{weights[k].toFixed(2)}</span></span>
                <input id={`w-${k}`} type="range" min={0} max={0.6} step={0.05} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: +e.target.value })} className="mt-2 w-full accent-aqua-600" />
              </label>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segmented label="Map layer" value={metric} onChange={setMetric} options={[
              { value: 'pri', label: 'Priority' }, { value: 'dtw', label: 'Depth to water' }, { value: 'decline', label: 'Decline rate' }, { value: 'ci', label: 'Confidence' },
            ]} />
            <span className="text-xs text-ink-mute">Click a hex for details</span>
          </div>
          <HexMap cells={cells} metric={metric} selected={selected} onSelect={setSelected} className="h-[560px]" />
          <MapLegend metric={metric} />
        </div>

        <div className="space-y-5">
          {sel && (
            <Card title={<span className="flex items-center gap-2">{sel.locality}<span className="font-mono text-[11px] font-normal text-ink-mute">{sel.h3.slice(0, 9)}…</span></span>} subtitle={`${sel.division} division · ${sel.pop.toLocaleString('en-IN')} people`} action={<button onClick={() => setSelected(null)} aria-label="Close" className="text-ink-mute hover:text-ink"><X size={16} /></button>}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-ink-mute">Action Priority Index</p>
                  <p className="font-display text-4xl font-bold tabular-nums text-ink">{sel.pri}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-ink-mute">City rank</p>
                  <p className="font-display text-xl font-semibold tabular-nums">#{sel.rank_p50}</p>
                  <p className="font-mono text-[11px] text-ink-mute">likely {sel.rank_p10}–{sel.rank_p90}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2"><ConfidenceBadge band={sel.ci_band} />{sel.pri >= 60 && sel.ci_band === 'Low' && <span className="rounded-full bg-risk-medbg px-2 py-0.5 text-[11px] font-semibold text-risk-med">Verify first</span>}</div>
              <div className="mt-4 space-y-1.5">
                {(Object.keys(DEFAULT_W) as (keyof typeof DEFAULT_W)[]).map((k) => (
                  <div key={k} className="grid grid-cols-[1fr_90px_30px] items-center gap-2 text-xs">
                    <span className="truncate text-ink-soft">{W_LABEL[k]}</span>
                    <div className="h-1.5 rounded-full bg-paper-sunk"><div className="h-1.5 rounded-full bg-[#c4561c]" style={{ width: `${sel.components[k] * 100}%` }} /></div>
                    <span className="text-right font-mono text-ink-mute">{sel.components[k].toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-3 border-t border-paper-line pt-4 text-xs">
                <div><p className="mb-1 text-ink-mute">Depth to water today (P10–P90)</p><RangeBar lo={sel.dtw_p10} mid={sel.dtw_p50} hi={sel.dtw_p90} max={60} unit=" m" /></div>
                <div className="grid grid-cols-3 gap-2">
                  <div><p className="text-ink-mute">Falling</p><p className="font-mono font-semibold">{sel.decline_p50} m/mo</p><p className="font-mono text-[10px] text-ink-mute">{sel.decline_p10}–{sel.decline_p90}</p></div>
                  <div><p className="text-ink-mute">Since last year</p><p className="font-mono font-semibold">+{sel.annual_change} m</p></div>
                  <div><p className="text-ink-mute">Nearest data</p><p className="font-mono font-semibold">{sel.nearest_obs_km} km</p></div>
                </div>
              </div>
            </Card>
          )}

          <Card title="Top 12 this week" subtitle={custom ? 'Custom weights (not saved)' : 'Weights v1 · default'}>
            <ol className="space-y-1">
              {ranked.slice(0, 12).map((c) => (
                <li key={c.h3}>
                  <button onClick={() => setSelected(c.h3)} className={clsx('grid w-full grid-cols-[28px_1fr_auto] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-paper', selected === c.h3 && 'bg-aqua-50')}>
                    <span className="font-mono text-xs font-semibold text-ink-mute">#{c.rank_p50}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{c.locality}{c.h3 === GM_HEX && <span className="ml-1.5 rounded bg-aqua-50 px-1 text-[10px] font-semibold text-aqua-700">GM-014</span>}</span>
                      <span className="block font-mono text-[10px] text-ink-mute">likely rank {c.rank_p10}–{c.rank_p90}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={clsx('h-2 w-2 rounded-full', c.ci_band === 'High' ? 'bg-aqua-600' : c.ci_band === 'Medium' ? 'bg-ink-mute' : 'border border-ink-mute')} title={`${c.ci_band} confidence`} />
                      <span className="w-8 text-right font-mono text-sm font-semibold tabular-nums">{c.pri}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-3"><Explain>Hexes whose rank ranges overlap a lot should be treated as tied. A high priority with Low confidence is flagged "verify first", not demoted: a data gap in a stressed area is itself a reason to act.</Explain></div>
          </Card>
        </div>
      </div>
    </div>
  )
}
