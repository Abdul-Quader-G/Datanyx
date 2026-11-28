import { useMemo, useState } from 'react'
import { CiHistogram, FanChart } from '../../components/charts'
import HexMap, { type Metric } from '../../components/HexMap'
import HexPanel from '../../components/HexPanel'
import { Card, ConfidenceBadge, DataKind, Details, Explain, Fresh, PageHeader, SectionTitle } from '../../components/ui'
import { CELLS, CELL_BY_ID, DEMO_RUN_ID, OBS_WELLS } from '../../data/city'
import { useStore } from '../../lib/store'

const CI_PARTS = [
  ['Observation support', '0.35', 'How much good nearby data the hex has had in the last 30 days, weighted by distance (instruments count fully, citizen levels 0.3).'],
  ['Freshness', '0.20', 'exp(−age / 30 days) of the newest reading in the hex or its six neighbours.'],
  ['Variance reduction', '0.30', '1 − posterior spread ÷ prior spread of depth to water: how much the data narrowed the forecast.'],
  ['Filter health', '0.15', '1 when the zone passes its daily checks, 0.5 when spread–skill is out of range, 0 when quarantined.'],
]

export default function ResearchInsights() {
  const { area } = useStore()
  const [metric, setMetric] = useState<Metric>('voi')
  const [sel, setSel] = useState<string | null>(null)
  const top = useMemo(() => [...CELLS].sort((a, b) => b.voi - a.voi).slice(0, 8), [])
  const bands = { High: 0, Medium: 0, Low: 0 }
  CELLS.forEach((c) => bands[c.ci_band]++)
  const cell = sel ? CELL_BY_ID.get(sel) : null

  return (
    <div>
      <PageHeader eyebrow="Research & Insights" title="Where is the evidence weakest?" meta={<><Fresh iso={DEMO_RUN_ID} label="Model run" /><DataKind kind="Model estimate" /></>}>
        Value of information = priority × (1 − confidence). It points to stressed areas where a new monitoring well would improve decisions most.
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
        <HexMap cells={CELLS} metric={metric} onMetricChange={setMetric} metricOptions={['voi', 'ci', 'decline', 'dtw']} selected={sel} onSelect={setSel} area={area} className="h-[600px]" showConfidence={metric !== 'voi'} />
        {cell ? <HexPanel cell={cell} onClose={() => setSel(null)} /> : (
          <Card title="Best places for the next monitoring wells" subtitle="Ranked by value of information" bodyClass="!px-3">
            <ol>
              {top.map((c, i) => (
                <li key={c.h3}>
                  <button onClick={() => setSel(c.h3)} className="grid w-full grid-cols-[28px_1fr_auto] items-center gap-3 rounded-ctl px-3 py-2.5 text-left hover:bg-canvas">
                    <span className="num text-sm font-semibold text-muted">{i + 1}</span>
                    <span className="min-w-0"><span className="block truncate text-[15px] font-medium text-slate">{c.locality}</span><span className="num block text-[13px] text-muted">priority {c.pri} · nearest data {c.nearest_obs_km} km · <span className="font-mono">…{c.h3.slice(5, 10)}</span></span></span>
                    <span className="num text-lg font-semibold text-[#5E4B92]">{c.voi}</span>
                  </button>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>

      <SectionTitle sub="Bands must mean something: interval coverage is checked separately in each band">Confidence diagnostics</SectionTitle>
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Confidence Index across hexes" subtitle={`${OBS_WELLS.length} monitoring wells feed this demo`}>
          <CiHistogram values={CELLS.map((c) => c.ci)} />
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            {(['High', 'Medium', 'Low'] as const).map((b) => <span key={b} className="flex items-center gap-2"><ConfidenceBadge band={b} short /><span className="num text-slate-2">{bands[b]} hexes ({Math.round((bands[b] / CELLS.length) * 100)}%)</span></span>)}
          </div>
        </Card>
        <Card title="How the index is built" subtitle="Spec §8.1">
          <p className="rounded-ctl bg-canvas px-4 py-3 font-mono text-[13px] text-slate-2">CI = obs^0.35 · fresh^0.20 · var^0.30 · health^0.15</p>
          <p className="mt-3 text-[15px] text-slate-2">Components are multiplied, so any one near zero pulls the whole index down. Hexes with no data within 3 km in 90 days are capped at Low.</p>
          <div className="mt-4 space-y-2">
            {CI_PARTS.map(([n, w, d]) => (
              <Details key={n} summary={<span>{n} <span className="num ml-1 text-sm font-normal text-muted">weight {w}</span></span>}>
                <p className="text-[15px] text-slate-2">{d}</p>
              </Details>
            ))}
          </div>
        </Card>
      </div>

      <SectionTitle sub="Analysis, observations and the 182-day forecast for the worked-example hex">Groundwater forecast · Kondapur</SectionTitle>
      <Card title="Depth-to-water fan chart" subtitle="P5/P25/P50/P75/P95 from 100 ensemble members" action={<><ConfidenceBadge band="Medium" /><DataKind kind="Forecast" /></>}>
        <FanChart intakes={[{ label: 'Borewell 2', depth: 46 }]} />
        <Explain className="mt-4">Spread grows with lead time and widens again after the median monsoon onset, because each member samples its own onset date between 25 May and 25 June.</Explain>
      </Card>
    </div>
  )
}
