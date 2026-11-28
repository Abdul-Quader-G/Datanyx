import clsx from 'clsx'
import { CheckCircle2, CircleDashed } from 'lucide-react'
import { FanChart } from '../../components/charts'
import { Card, Details, Explain, PageHeader, SectionTitle } from '../../components/ui'
import { DEMO_RUN_ID } from '../../data/city'
import { BACKTEST } from '../../data/operations'
import ModelDataSwitch from './ModelDataSwitch'

const CARD: [string, string][] = [
  ['Model', 'Daily water balance on about 900 H3 hexes (resolution 8), run as a 100-member ensemble and corrected each morning with an Ensemble Kalman filter (3 km localisation).'],
  ['Inputs', 'Monitoring wells, rainfall (observed, 10-day forecast, then resampled historical years), abstraction from population and commercial floor area, tanker filling points, recharge structures.'],
  ['Failure engine', 'Physics first-passage. A borewell fails when water above the pump falls below 3 m, including drawdown from its own and neighbouring pumps (Theis superposition).'],
  ['Uncertainty', 'Specific yield, transmissivity, pumping, rainfall and monsoon onset (25 May–25 June) vary across members. Forecasts are reported as P5–P95 ranges.'],
  ['Version', 'twin v1.1 · weights v1 · run 2027-03-08 07:00 IST'],
]

const TECH: [string, string][] = [
  ['Recharge', 'SCS curve-number runoff → soil bucket → drainage. Annual recharge is checked to fall between 4% and 12% of rainfall in hard-rock urban hexes.'],
  ['Assimilation', 'Perturbed-observation EnKF, Gaspari–Cohn taper (3 km), innovation gate at 4σ, multiplicative inflation from 1.05, relaxation-to-prior-spread on parameters.'],
  ['Citizen reports', '"Dry" and "low yield" reports are bounds, not levels. They are applied after the EnKF as likelihood-weighted resampling with an effective-ensemble-size guard.'],
  ['Failure stacking', 'Physics probability only until there are 200 positive labels; then an XGBoost residual model is stacked and calibrated (isotonic or Platt).'],
]

const LIMITS = [
  'Fractured granite is treated as an equivalent porous medium. A well on an isolated fracture can behave unlike its hex.',
  'Pumping is estimated, not metered. It is the largest uncertainty in the dry season.',
  'Hexes are 0.74 km², so mounds under recharge pits and very local pumping cones are smoothed out.',
  'Failure labels are few (38). The ML layer stays off until there are 200, and failure outputs are capped at Low confidence.',
  'No water-quality modelling in this version.',
]

export default function ResearchModel() {
  return (
    <div>
      <PageHeader title="How good is the forecast?" actions={<ModelDataSwitch />} fresh={{ iso: DEMO_RUN_ID, label: 'Scores from run', kind: 'Simulated' }}>
        Each target names the baseline it must beat. Scores here come from a backtest on held-out wells in the simulated dataset, so treat them as illustrative.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {BACKTEST.map((b) => (
          <div key={b.metric} className="rounded-card border border-line bg-surface p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[15px] font-medium leading-snug text-slate">{b.metric}</p>
              {b.pass ? <CheckCircle2 size={20} className="shrink-0 text-risk-low" aria-label="Meets target" /> : <CircleDashed size={20} className="shrink-0 text-risk-med" aria-label="Not scored yet" />}
            </div>
            <p className={clsx('num mt-3 text-3xl font-semibold', b.pass ? 'text-slate' : 'text-muted')}>{b.value}</p>
            <p className="mt-1 text-sm text-muted">Target {b.target}</p>
            {b.note && <p className="mt-2 text-sm text-risk-med">{b.note}</p>}
          </div>
        ))}
      </div>
      <Explain className="mt-4">Persistence ("next month equals this month") is hard to beat in the dry season. An RMSE skill score of 0.27 means the forecast error is 27% smaller than that baseline. Coverage of 88% means the stated 90% range held 88% of the time.</Explain>

      <SectionTitle>Model card</SectionTitle>
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <Card title="Summary">
          <dl className="space-y-4">
            {CARD.map(([k, v]) => (
              <div key={k}><dt className="text-sm font-semibold text-slate">{k}</dt><dd className="mt-0.5 text-[15px] leading-relaxed text-slate-2">{v}</dd></div>
            ))}
          </dl>
        </Card>
        <div className="space-y-5">
          <Card title="Technical details" subtitle="Expand for method notes">
            <div className="space-y-2">
              {TECH.map(([k, v]) => <Details key={k} summary={k}><p className="text-[15px] leading-relaxed text-slate-2">{v}</p></Details>)}
            </div>
          </Card>
          <Card title="Known limitations" subtitle="Shown in the app and on every model card">
            <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-slate-2">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
          </Card>
        </div>
      </div>

      <SectionTitle sub="Analysis history, observations and the 182-day forecast bands">Example forecast · Kondapur hex</SectionTitle>
      <Card><FanChart intakes={[{ label: 'Borewell 2', depth: 46 }]} /></Card>
    </div>
  )
}
