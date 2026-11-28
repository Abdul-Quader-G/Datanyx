import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { StorageChart } from '../../components/charts'
import { Card, ConfidenceBadge, DataKind, Explain, Fresh, PageHeader, RangeBar, RiskBadge, Switch } from '../../components/ui'
import { DEMO_RUN_ID } from '../../data/city'
import { runWhatIf, type WhatIfInput } from '../../data/community'
import { inr, pct } from '../../lib/format'
import { useCountUp } from '../../lib/motion'

const PRESETS: { id: string; label: string; x: WhatIfInput }[] = [
  { id: 'none', label: 'Do nothing', x: { stagger: false, demandCut: 0, pits: 0, tankers: false } },
  { id: 'A', label: 'A · Stagger pumps', x: { stagger: true, demandCut: 0, pits: 0, tankers: false } },
  { id: 'B', label: 'B · Stagger + cut 20%', x: { stagger: true, demandCut: 0.2, pits: 0, tankers: false } },
  { id: 'C', label: 'C · Three recharge pits', x: { stagger: false, demandCut: 0, pits: 3, tankers: false } },
]

function Slider({ id, label, value, display, min, max, step, onChange, hint }: { id: string; label: string; value: number; display: string; min: number; max: number; step: number; onChange: (v: number) => void; hint: string }) {
  return (
    <div className="rounded-ctl border border-line p-4">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-md font-medium text-slate">{label}</label>
        <span className="num text-lg font-semibold text-forest">{display}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="mt-2 w-full" />
      <p className="text-sm text-muted">{hint}</p>
    </div>
  )
}

export default function RwaWhatIf() {
  const [x, setX] = useState<WhatIfInput>(PRESETS[2].x)
  const res = useMemo(() => runWhatIf(x), [x])
  const base = useMemo(() => runWhatIf(PRESETS[0].x), [])
  const active = PRESETS.find((p) => JSON.stringify(p.x) === JSON.stringify(x))?.id
  const gain = useCountUp(res.days_p50)
  const cost = useCountUp(res.cost_inr)

  return (
    <div>
      <PageHeader
        eyebrow="Scenario Simulator · Green Meadows"
        title="What if we change how we use water?"
        meta={<><Fresh iso={DEMO_RUN_ID} label="Baseline run" /><DataKind kind="Model estimate" /><ConfidenceBadge band="Medium" /></>}
      >
        Move the controls and the twin re-runs the same 100 futures with your changes, so every gain shown is a real difference rather than luck of the draw.
      </PageHeader>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Start from a recommended bundle">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => setX(p.x)} aria-pressed={active === p.id} className={clsx('rounded-full border px-4 py-2 text-sm font-medium transition-colors', active === p.id ? 'border-forest bg-forest text-white' : 'border-line bg-surface text-slate-2 hover:border-emerald/40')}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
        <Card title="Your changes" subtitle="Combine any of these">
          <div className="space-y-3">
            <Switch id="stagger" on={x.stagger} onChange={(v) => setX({ ...x, stagger: v })} label="Stagger Borewells 2 and 3" sub="06:00–09:00 and 17:00–20:00 · same daily volume · free" />
            <Slider id="cut" label="Cut demand" value={x.demandCut} display={`${Math.round(x.demandCut * 100)}%`} min={0} max={0.4} step={0.05} onChange={(v) => setX({ ...x, demandCut: v })} hint="Tap aerators, dual-flush retrofits, recycled water for flushing" />
            <Slider id="pits" label="Recharge pits" value={x.pits} display={`${x.pits}`} min={0} max={12} step={1} onChange={(v) => setX({ ...x, pits: v })} hint="Fed by roof runoff · helps only when it rains" />
            <Switch id="tankers" on={x.tankers} onChange={(v) => setX({ ...x, tankers: v })} label="Book 2 × 10 kL tankers now" sub="Authorised band ₹1,000–1,600 per 10 kL" />
          </div>
        </Card>

        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-[1.4fr_1fr_1fr]">
            <div className="rounded-card border border-line bg-surface p-6 shadow-card">
              <p className="text-sm font-medium text-muted">Extra days before Borewell 2 fails</p>
              <p className="mt-1 text-sm text-muted">Likely range</p>
              <p className="num text-xl font-semibold text-slate">{res.days_p10}–{res.days_p90} days</p>
              <p className="num mt-1 text-5xl font-semibold tracking-tight text-slate">{gain > 0 ? `+${gain}` : '0'} <span className="text-lg font-medium text-muted">median</span></p>
              <div className="mt-4"><RangeBar lo={res.days_p10} mid={res.days_p50} hi={res.days_p90} max={45} unit=" d" /></div>
              <p className="mt-2 text-sm text-muted">{pct(res.p_gain_14)} of paired futures gain at least 14 days</p>
            </div>
            <div className="rounded-card border border-line bg-surface p-6 shadow-card">
              <p className="text-sm font-medium text-muted">Fails before the monsoon</p>
              <div className="mt-2"><RiskBadge p={res.bw2_premonsoon} /></div>
              <p className="mt-1 text-sm text-muted">was <span className="num">{pct(base.bw2_premonsoon)}</span></p>
              <p className="mt-5 text-sm font-medium text-muted">Most likely failure day</p>
              <p className="num text-2xl font-semibold text-slate">day {res.bw2_win_p50}</p>
              <p className="text-sm text-muted">was day 41</p>
            </div>
            <div className="rounded-card border border-line bg-surface p-6 shadow-card">
              <p className="text-sm font-medium text-muted">Estimated cost</p>
              <p className="num mt-1 text-3xl font-semibold text-slate">{inr(cost)}</p>
              <p className="mt-5 text-sm font-medium text-muted">Days of water cover</p>
              <p className="num text-2xl font-semibold text-slate">{res.dwc_p50 > 30 ? '> 30' : res.dwc_p50} days</p>
              <p className="text-sm text-muted">was {base.dwc_p50} days</p>
            </div>
          </div>

          <Card title="Tank over the next 14 days" subtitle={`Shortfall ${res.net_draw} kL a day with your changes (was ${base.net_draw})`}>
            <StorageChart withTankers={x.tankers} netDraw={res.net_draw} label={active === 'none' ? 'No action' : 'With your changes'} />
          </Card>

          <div className="grid gap-3 md:grid-cols-3">
            <Explain><b>Staggering</b> keeps the same daily volume. Two pumps 70 m apart deepen each other's drawdown; running them apart cuts Borewell 2's drawdown from 4.5 m to 2.1 m.</Explain>
            <Explain><b>Recharge pits</b> add 0 days this summer and about {res.recharge_kl_next_monsoon || 465} kL of recharge next monsoon. Worth building for next year.</Explain>
            <Explain><b>Deepening a borewell</b> is never suggested automatically, because it adds drawdown on your neighbours' wells.</Explain>
          </div>
        </div>
      </div>
    </div>
  )
}
