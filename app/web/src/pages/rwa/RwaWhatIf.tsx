import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { StorageChart } from '../../components/charts'
import { Card, ConfidenceBadge, Explain, PageHeader, RangeBar, RiskPill } from '../../components/ui'
import { runWhatIf, type WhatIfInput } from '../../data/community'
import { inr, pct } from '../../lib/format'

const PRESETS: { id: string; label: string; x: WhatIfInput }[] = [
  { id: 'none', label: 'Do nothing', x: { stagger: false, demandCut: 0, pits: 0, tankers: false } },
  { id: 'A', label: 'A · Stagger pumps', x: { stagger: true, demandCut: 0, pits: 0, tankers: false } },
  { id: 'B', label: 'B · Stagger + cut 20%', x: { stagger: true, demandCut: 0.2, pits: 0, tankers: false } },
  { id: 'C', label: 'C · Three recharge pits', x: { stagger: false, demandCut: 0, pits: 3, tankers: false } },
]

function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start justify-between gap-3 rounded-lg border border-paper-line p-3 text-left hover:border-aqua-300">
      <span><span className="block text-sm font-medium text-ink">{label}</span><span className="block text-xs text-ink-mute">{sub}</span></span>
      <span className={clsx('mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition', on ? 'bg-aqua-600' : 'bg-paper-line')}>
        <span className={clsx('h-4 w-4 rounded-full bg-white shadow transition', on && 'translate-x-4')} />
      </span>
    </button>
  )
}

export default function RwaWhatIf() {
  const [x, setX] = useState<WhatIfInput>(PRESETS[2].x)
  const res = useMemo(() => runWhatIf(x), [x])
  const base = useMemo(() => runWhatIf(PRESETS[0].x), [])
  const active = PRESETS.find((p) => JSON.stringify(p.x) === JSON.stringify(x))?.id

  return (
    <div>
      <PageHeader eyebrow="Scenario engine · Green Meadows" title="What if we change how we use water?">
        Move the controls and the twin re-runs the same 100 futures with your changes, so every gain shown is a real difference, not luck of the draw.
      </PageHeader>

      <div className="mb-5 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => setX(p.x)} className={clsx('rounded-full border px-3.5 py-1.5 text-xs font-semibold', active === p.id ? 'border-aqua-600 bg-aqua-700 text-white' : 'border-paper-line bg-white text-ink-soft hover:border-aqua-300')}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <Card title="Your changes">
          <div className="space-y-4">
            <Toggle on={x.stagger} onChange={(v) => setX({ ...x, stagger: v })} label="Stagger Borewells 2 and 3" sub="06:00–09:00 and 17:00–20:00 · same daily volume, free" />
            <div className="rounded-lg border border-paper-line p-3">
              <div className="flex items-baseline justify-between">
                <label htmlFor="cut" className="text-sm font-medium text-ink">Cut demand</label>
                <span className="font-mono text-sm font-semibold tabular-nums text-aqua-700">{Math.round(x.demandCut * 100)}%</span>
              </div>
              <input id="cut" type="range" min={0} max={0.4} step={0.05} value={x.demandCut} onChange={(e) => setX({ ...x, demandCut: +e.target.value })} className="mt-2 w-full accent-aqua-600" />
              <p className="text-xs text-ink-mute">Tap aerators, dual-flush retrofits, recycled water for flushing</p>
            </div>
            <div className="rounded-lg border border-paper-line p-3">
              <div className="flex items-baseline justify-between">
                <label htmlFor="pits" className="text-sm font-medium text-ink">Recharge pits</label>
                <span className="font-mono text-sm font-semibold tabular-nums text-aqua-700">{x.pits}</span>
              </div>
              <input id="pits" type="range" min={0} max={12} step={1} value={x.pits} onChange={(e) => setX({ ...x, pits: +e.target.value })} className="mt-2 w-full accent-aqua-600" />
              <p className="text-xs text-ink-mute">Fed by roof runoff · only helps when it rains</p>
            </div>
            <Toggle on={x.tankers} onChange={(v) => setX({ ...x, tankers: v })} label="Book 2 × 10 kL tankers now" sub="Authorised band ₹1,000–1,600 per 10 kL" />
          </div>
        </Card>

        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-paper-line bg-white p-4 sm:col-span-2">
              <p className="text-xs text-ink-mute">Extra days before Borewell 2 fails</p>
              <p className="mt-1 font-display text-4xl font-bold tabular-nums text-ink">{res.days_p50 > 0 ? `+${res.days_p50}` : '0'} <span className="text-lg font-semibold text-ink-soft">days</span></p>
              <div className="mt-3"><RangeBar lo={res.days_p10} mid={res.days_p50} hi={res.days_p90} max={45} unit=" d" /></div>
              <p className="mt-2 text-xs text-ink-mute">{pct(res.p_gain_14)} of paired futures gain at least 14 days</p>
            </div>
            <div className="rounded-xl border border-paper-line bg-white p-4">
              <p className="text-xs text-ink-mute">Fails before the monsoon</p>
              <div className="mt-2 flex items-center gap-2"><RiskPill p={res.bw2_premonsoon} /><span className="text-xs text-ink-mute line-through">{pct(base.bw2_premonsoon)}</span></div>
              <p className="mt-3 text-xs text-ink-mute">Most likely failure day</p>
              <p className="font-mono text-sm font-semibold">day {res.bw2_win_p50} <span className="font-normal text-ink-mute">(was 41)</span></p>
            </div>
            <div className="rounded-xl border border-paper-line bg-white p-4">
              <p className="text-xs text-ink-mute">Cost</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">{inr(res.cost_inr)}</p>
              <p className="mt-2 text-xs text-ink-mute">Days of water left</p>
              <p className="font-mono text-sm font-semibold">{res.dwc_p50 > 30 ? '> 30 days' : `${res.dwc_p50} days`} <span className="font-normal text-ink-mute">(was {base.dwc_p50})</span></p>
            </div>
          </div>

          <Card title="Tank over the next 14 days" subtitle={`Net draw ${res.net_draw} kL/day with your changes (was ${base.net_draw})`} action={<ConfidenceBadge band="Medium" />}>
            <StorageChart withTankers={x.tankers} netDraw={res.net_draw} />
          </Card>

          <div className="grid gap-3 md:grid-cols-3">
            <Explain><b>Staggering</b> keeps the same daily volume. It works because two pumps 70 m apart deepen each other's drawdown cone; running them apart cuts Borewell 2's drawdown from 4.5 m to 2.1 m.</Explain>
            <Explain><b>Recharge pits</b> show 0 days this summer and about {res.recharge_kl_next_monsoon || 155 * 3} kL recharged next monsoon. Worth building for next year, tagged honestly.</Explain>
            <Explain><b>Deepening a borewell</b> is never suggested automatically: it adds drawdown on your neighbours' wells.</Explain>
          </div>
        </div>
      </div>
    </div>
  )
}
