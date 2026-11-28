import clsx from 'clsx'
import { CheckCircle2, CircleDashed } from 'lucide-react'
import { FanChart } from '../../components/charts'
import { Card, Explain, PageHeader } from '../../components/ui'
import { BACKTEST } from '../../data/operations'

const CARD = [
  ['Model', 'Daily water balance on ≈ 900 H3 hexes (res 8), 100-member ensemble, Ensemble Kalman filter with 3 km localisation'],
  ['Inputs', 'Monitoring wells, rainfall (observed + 10-day forecast + resampled historical years), abstraction from population and commercial floor area, tanker filling points, recharge structures'],
  ['Failure engine', 'Physics first-passage: a borewell fails when water above the pump falls below 3 m, including its own and neighbours\' drawdown (Theis superposition)'],
  ['Uncertainty', 'Parameters (specific yield, transmissivity, pumping), rainfall and monsoon onset (25 May–25 June) all vary across members'],
  ['Version', 'twin v1.1 · weights v1 · run 2027-03-08 07:00 IST'],
]

const LIMITS = [
  'Fractured granite is treated as an equivalent porous medium: a well on an isolated fracture can behave unlike its hex.',
  'Pumping is estimated, not metered. It is the largest uncertainty in the dry season.',
  'Hexes are 0.74 km²: mounds under recharge pits and very local pumping cones are smoothed out.',
  'Failure labels are few (38). The ML layer stays off until there are 200, and failure outputs are capped at Low confidence.',
  'No water-quality modelling in this version.',
]

export default function ResearchModel() {
  return (
    <div>
      <PageHeader eyebrow="Model card" title="How good is the forecast?">
        Every target names the baseline it must beat. Scores here come from a backtest on held-out wells in the demo dataset.
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Backtest against acceptance targets" subtitle="Spec §3.4 · held-out wells, whole hexes held out">
          <ul className="divide-y divide-paper-line">
            {BACKTEST.map((b) => (
              <li key={b.metric} className="grid grid-cols-[20px_1fr_auto] items-start gap-3 py-3 first:pt-0 last:pb-0">
                {b.pass ? <CheckCircle2 size={18} className="text-risk-low" /> : <CircleDashed size={18} className="text-risk-med" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{b.metric}</p>
                  <p className="text-xs text-ink-mute">Target {b.target}</p>
                  {b.note && <p className="mt-1 text-xs text-risk-med">{b.note}</p>}
                </div>
                <span className={clsx('font-mono text-sm font-semibold tabular-nums', b.pass ? 'text-ink' : 'text-ink-mute')}>{b.value}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4"><Explain>Persistence ("next month equals this month") is hard to beat in the dry season. A skill score of 0.27 means the forecast error is 27% smaller than that baseline.</Explain></div>
        </Card>

        <Card title="Model card">
          <dl className="space-y-3 text-sm">
            {CARD.map(([k, v]) => (
              <div key={k}><dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">{k}</dt><dd className="mt-0.5 leading-relaxed text-ink-soft">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Example forecast: Kondapur hex" subtitle="Analysis (history), observations (dots) and 182-day forecast bands">
          <FanChart intakes={[{ label: 'Borewell 2', depth: 46 }]} height={280} />
        </Card>
        <Card title="Known limitations" subtitle="Shown in the app and on every model card">
          <ul className="list-disc space-y-2 pl-4 text-sm leading-relaxed text-ink-soft">
            {LIMITS.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </Card>
      </div>
    </div>
  )
}
