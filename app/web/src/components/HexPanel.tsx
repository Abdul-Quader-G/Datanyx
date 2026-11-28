import { Copy, Waves, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DEMO_RUN_ID, GM_HEX } from '../data/city'
import { BOREWELLS } from '../data/community'
import type { Cell } from '../data/types'
import { ConfidenceBadge, DataKind, EmptyState, Fresh, RangeBar, RiskBadge } from './ui'

const COMP: [keyof Cell['components'], string][] = [['H', 'Hazard'], ['E', 'Exposure'], ['U', 'Urgency'], ['V', 'Coping deficit'], ['A', 'Actionability']]

export default function HexPanel({ cell, onClose }: { cell: Cell; onClose?: () => void }) {
  const [copied, setCopied] = useState(false)
  // 13-week outlook: median continues the current decline; the range widens with horizon (model estimate).
  const f50 = +(cell.dtw_p50 + cell.decline_p50 * 3).toFixed(1)
  const spread = (cell.dtw_p95 - cell.dtw_p05) * 0.8
  const f05 = +Math.max(0.5, f50 - spread).toFixed(1)
  const f95 = +(f50 + spread).toFixed(1)
  const wells = cell.h3 === GM_HEX ? BOREWELLS : []
  const copy = () => {
    navigator.clipboard?.writeText(cell.h3).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {})
  }

  return (
    <aside className="flex animate-fadeUp flex-col rounded-card border border-line bg-surface shadow-card" aria-label={`Details for ${cell.locality}`}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
        <div className="min-w-0">
          <p className="eyebrow">{cell.division} division</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate">{cell.locality}</h2>
          <button onClick={copy} className="mt-1 inline-flex items-center gap-1.5 font-mono text-[13px] text-muted hover:text-slate" title="Copy H3 cell ID">
            {cell.h3} <Copy size={13} /> {copied && <span className="font-sans text-xs text-emerald">Copied</span>}
          </button>
        </div>
        {onClose && <button onClick={onClose} aria-label="Close details" className="rounded-lg p-1.5 text-muted hover:bg-soft hover:text-slate"><X size={20} /></button>}
      </div>

      <div className="space-y-6 px-6 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <ConfidenceBadge band={cell.ci_band} />
          {cell.pilot && <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[13px] font-medium text-forest">Pilot cluster</span>}
          {cell.pri >= 60 && cell.ci_band === 'Low' && <span className="rounded-md bg-risk-medbg px-2 py-0.5 text-[13px] font-semibold text-risk-med">Verify first</span>}
        </div>

        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-md font-semibold text-slate">Depth to water today</h3>
            <DataKind kind="Model estimate" />
          </div>
          <p className="mt-1 text-sm text-muted">P5–P95 range</p>
          <p className="num text-2xl font-semibold text-slate">{cell.dtw_p05}–{cell.dtw_p95} m <span className="text-md font-normal text-muted">median {cell.dtw_p50} m</span></p>
          <div className="mt-3"><RangeBar lo={cell.dtw_p05} mid={cell.dtw_p50} hi={cell.dtw_p95} max={60} unit=" m" /></div>
        </section>

        <section className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted">Falling</p>
            <p className="num text-xl font-semibold text-slate">{cell.decline_p50} <span className="text-sm font-normal text-muted">m/month</span></p>
            <p className="num text-[13px] text-muted">range {cell.decline_p10}–{cell.decline_p90}</p>
          </div>
          <div>
            <p className="text-sm text-muted">In 13 weeks</p>
            <p className="num text-xl font-semibold text-slate">{f05}–{f95} <span className="text-sm font-normal text-muted">m</span></p>
            <p className="num text-[13px] text-muted">median {f50} m · forecast</p>
          </div>
          <div>
            <p className="text-sm text-muted">Since last year</p>
            <p className="num text-xl font-semibold text-slate">+{cell.annual_change} <span className="text-sm font-normal text-muted">m deeper</span></p>
          </div>
          <div>
            <p className="text-sm text-muted">Nearest data</p>
            <p className="num text-xl font-semibold text-slate">{cell.nearest_obs_km} <span className="text-sm font-normal text-muted">km</span></p>
            <p className="num text-[13px] text-muted">Confidence Index {cell.ci}</p>
          </div>
        </section>

        <section className="rounded-ctl bg-canvas p-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted">Action Priority Index</p>
              <p className="num text-4xl font-semibold text-slate">{cell.pri}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted">City rank</p>
              <p className="num text-xl font-semibold text-slate">#{cell.rank_p50}</p>
              <p className="num text-[13px] text-muted">likely {cell.rank_p10}–{cell.rank_p90}</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {COMP.map(([k, label]) => (
              <div key={k} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-sm">
                <span className="text-slate-2">{label}</span>
                <div className="h-2 rounded-full bg-line"><div className="h-2 rounded-full bg-[#D88B5A] transition-all duration-500 ease-calm" style={{ width: `${cell.components[k] * 100}%` }} /></div>
                <span className="num text-right text-muted">{cell.components[k].toFixed(2)}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-md font-semibold text-slate">Registered borewells</h3>
          {wells.length > 0 ? (
            <ul className="mt-2 divide-y divide-line">
              {wells.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div><p className="text-sm font-medium text-slate">{w.name} · Green Meadows</p><p className="text-[13px] text-muted">pump intake {w.intake_m} m</p></div>
                  <RiskBadge p={w.p_premonsoon} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-2"><EmptyState icon={Waves} title="No registered borewells here">The borewell registry in this demo covers pilot communities only.</EmptyState></div>
          )}
          {wells.length > 0 && <Link to="/rwa/borewells" className="mt-2 inline-block text-sm font-medium text-emerald hover:underline">Open Borewell Monitoring →</Link>}
        </section>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-3">
        <Fresh iso={DEMO_RUN_ID} label="Model run" />
        <span className="text-[13px] text-muted">Forecast horizon 26 weeks</span>
      </div>
    </aside>
  )
}
