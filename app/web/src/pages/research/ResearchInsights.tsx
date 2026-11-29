import clsx from 'clsx'
import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import HexMap from '../../components/HexMap'
import { Card, DataKind, Explain, PageHeader, Segmented, SectionTitle, td, th } from '../../components/ui'
import { ClusterProfile, QuadrantScatter, RainBars, StationMap, quadrantColor } from '../../components/viz/PlannerCharts'
import { useChartTheme } from '../../components/charts'
import { CELLS, DEMO_RUN_ID, META } from '../../data/city'
import { BACKTEST_RESULTS } from '../../data/operations'
import crosscheckJson from '../../generated/crosscheck.json'
import { CLUSTERS, RAINFALL, nextWells, quadrants, rainfallHeadline, stationSpread, type Quadrant } from '../../lib/planning'
import { useStore } from '../../lib/store'
import { shareOf } from '../../lib/format'

/*
 * Urban Planners · Insights. Reads top to bottom as an argument:
 * 1 the monsoon failed (IMD, Observed) -> 2 stations moved apart (DWLR, Observed) -> 3 they behave in a few
 * distinct ways (ML clustering) -> 4 where to act and where to measure first (Model estimate) -> 5 where the
 * next monitoring wells should go -> 6 how far to trust all of this (backtest). Every number is computed.
 */

const signed = (v: number, d = 1) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`
const QUAD_TEXT: Record<Quadrant, string> = {
  'Act now': 'High priority and well measured: act on these first.',
  'Measure first': 'High priority but thin evidence: add a monitoring well before spending big.',
  Watch: 'Lower priority and thin evidence: keep an eye on them.',
  'Low concern': 'Lower priority and well measured.',
}

export default function ResearchInsights() {
  const { area } = useStore()
  const { C } = useChartTheme()
  const rain = useMemo(() => rainfallHeadline(), [])
  const spread = useMemo(() => stationSpread(), [])
  const quads = useMemo(() => quadrants(), [])
  const next = useMemo(() => nextWells(5), [])
  const [colorBy, setColorBy] = useState<'change' | 'cluster'>('change')
  const [sel, setSel] = useState<string | null>(next[0]?.cell.h3 ?? null)
  const final = BACKTEST_RESULTS.table.find((r) => r.key === BACKTEST_RESULTS.final_key)!
  const persistence = BACKTEST_RESULTS.table.find((r) => r.key === 'persistence')!
  const cross = crosscheckJson as { pairs: unknown[]; median_abs_diff_m: number }
  const qcol = quadrantColor(C)
  const selCell = CELLS.find((c) => c.h3 === sel)

  return (
    <div>
      {/* The map comes first: where a new monitoring well is worth most */}
      <div className="mb-10">
        <Card title={selCell ? `${selCell.locality} · ${selCell.division}` : 'Map'} subtitle="Value of information by hex" bodyClass="!p-0 overflow-hidden" action={<Link to={sel ? `/map?h3=${sel}` : '/map'} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">Open map <ArrowRight size={14} /></Link>}>
          <HexMap
            key={sel ?? 'none'}
            cells={CELLS}
            metric="voi"
            metricOptions={['voi']}
            selected={sel}
            onSelect={setSel}
            area={area}
            focus={selCell ? { lng: selCell.lng, lat: selCell.lat, zoom: 12.5 } : undefined}
            className="h-[46vh] min-h-[320px]"
            showConfidence={false}
          />
        </Card>
      </div>

      <PageHeader title="What the data says about Hyderabad's groundwater" fresh={{ iso: DEMO_RUN_ID, kind: 'Observed' }}>
        Real CGWB telemetry from {META.n_stations} stations ({META.dwlr_months[0]} to {META.dwlr_months[1]}) and IMD rainfall for 2026. Forecasts and priorities below are model estimates built from them.
      </PageHeader>

      {/* 1. Rainfall headline */}
      <section aria-labelledby="rain-h">
        <p className="eyebrow">IMD district rainfall · {RAINFALL.covers}</p>
        <h2 id="rain-h" className="mt-2 font-display text-[clamp(36px,6vw,72px)] font-bold uppercase leading-[0.95] tracking-[-0.03em] text-slate">{rain.title}</h2>
        <p className="mt-4 max-w-[70ch] text-lg leading-relaxed text-slate-2">{rain.sentence}</p>
        <Card className="mt-6" title="Actual vs normal rain, by district and month" subtitle="Hatched bars are partial months (fewer days reported); dashed outline is the normal" action={<DataKind kind="Observed" />}>
          <RainBars months={RAINFALL.months} />
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-2">
            {rain.districts.map((d) => <span key={d.district}><b className="text-slate">{d.name}</b> <span className="num">{Math.round(d.ratio * 100)}%</span> of normal</span>)}
          </div>
        </Card>
      </section>

      {/* 2. Station spread */}
      <SectionTitle sub={`Median change between the same calendar months of 2024 and 2025, at ${spread.n} telemetry stations. Positive = the water is deeper.`}>The stations moved apart</SectionTitle>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card
          title={colorBy === 'change' ? 'Year-on-year change by station' : 'Aquifer behaviour clusters'}
          subtitle={colorBy === 'change' ? `${shareOf(spread.shareDeeper, 'stations')} got deeper` : `KMeans on seasonal shape, trend and noise · k = ${CLUSTERS.k}, silhouette ${CLUSTERS.silhouette.toFixed(2)}`}
          action={<><Segmented label="Colour stations by" value={colorBy} onChange={setColorBy} options={[{ value: 'change', label: 'Change' }, { value: 'cluster', label: 'Cluster' }]} /><DataKind kind={colorBy === 'change' ? 'Observed' : 'Model estimate'} /></>}
        >
          <StationMap stations={spread.stations} colorBy={colorBy} clusters={CLUSTERS.clusters} />
        </Card>
        <div className="space-y-5">
          <Card title="Spread across stations" action={<DataKind kind="Observed" />}>
            <dl className="grid grid-cols-3 gap-3 text-center">
              {([['10th pct', spread.p10], ['Median', spread.p50], ['90th pct', spread.p90]] as const).map(([k, v]) => (
                <div key={k} className="rounded-ctl bg-canvas px-2 py-3"><dt className="text-[13px] text-muted">{k}</dt><dd className="num mt-1 text-xl font-semibold text-slate">{signed(v)} m</dd></div>
              ))}
            </dl>
            <Explain className="mt-3">The typical station moved {Math.abs(spread.p50).toFixed(1)} m {spread.p50 > 0 ? 'deeper' : 'shallower'}, but the middle 80% of stations span {(spread.p90 - spread.p10).toFixed(1)} m, from {signed(spread.p10)} to {signed(spread.p90)} m. One city-wide number would hide that.</Explain>
          </Card>
          <Card title="Deepening fastest" subtitle="Top 5 stations, 2025 vs 2024" bodyClass="!px-0 !pb-2">
            <table className="w-full">
              <tbody className="divide-y divide-line">
                {spread.deepening.map((s) => (
                  <tr key={s.id}>
                    <td className={clsx(td, 'pl-6 font-medium')}>{s.name}</td>
                    <td className={clsx(td, 'num text-slate-2')}>{s.median_depth_m.toFixed(1)} m median</td>
                    <td className={clsx(td, 'num pr-6 text-right font-semibold text-risk-med')}>{signed(s.yoy_change_m!)} m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>

      {/* 3. Cluster small multiples */}
      <SectionTitle sub="Typical depth through the year relative to each station's mean (down = deeper). Observed data · ML clustering.">Three ways the aquifer behaves</SectionTitle>
      <div className="grid gap-5 md:grid-cols-3">
        {CLUSTERS.clusters.map((c, i) => (
          <Card key={c.id} title={c.name} subtitle={`${c.n_stations} stations`} action={<DataKind kind="Model estimate" />}>
            <ClusterProfile c={c} i={i} />
            <p className="num mt-2 text-[13px] text-muted">swing {c.amplitude_m.toFixed(1)} m · trend {signed(c.slope_m_per_month * 12)} m/yr · noise {c.sigma_m.toFixed(1)} m</p>
          </Card>
        ))}
      </div>

      {/* 4. Quadrants */}
      <SectionTitle sub={`${CELLS.length.toLocaleString('en-IN')} hexes (H3 res 8). Priority from the forecast; confidence from distance to real stations and how much they disagree.`}>Where to act, and where to measure first</SectionTitle>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card title="Priority vs confidence" subtitle="Click a hex to see it on the map below" action={<DataKind kind="Model estimate" />}>
          <QuadrantScatter cells={CELLS} onSelect={setSel} />
        </Card>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          {(Object.keys(quads) as Quadrant[]).map((q) => (
            <div key={q} className="rounded-card border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: qcol[q] }} aria-hidden /><p className="font-semibold text-slate">{q}</p></div>
              <p className="num mt-1 text-2xl font-semibold text-slate">{quads[q].hexes} <span className="text-sm font-normal text-muted">hexes · ≈ {(quads[q].people / 1e5).toFixed(1)} lakh people (simulated)</span></p>
              <p className="mt-1 text-sm text-slate-2">{QUAD_TEXT[q]}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Next monitoring wells */}
      <SectionTitle sub="Value of information = priority × (1 − confidence): stressed places where one new well would change decisions most.">Where the next monitoring wells should go</SectionTitle>
      <div>
        <Card title="Top 5 sites" bodyClass="!px-0 !pb-2" action={<DataKind kind="Model estimate" />}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px]">
              <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>#</th><th className={th}>Locality</th><th className={th}>Nearest station</th><th className={clsx(th, 'pr-6 text-right')}>Value</th></tr></thead>
              <tbody className="divide-y divide-line">
                {next.map((n, i) => (
                  <tr key={n.cell.h3} onClick={() => setSel(n.cell.h3)} className={clsx('cursor-pointer transition-colors duration-150 hover:bg-canvas', sel === n.cell.h3 && 'bg-canvas')}>
                    <td className={clsx(td, 'num pl-6 text-muted')}>{i + 1}</td>
                    <td className={td}><span className="font-medium">{n.cell.locality}</span><span className="num block text-[13px] text-muted">priority {n.cell.pri} · confidence {n.cell.ci.toFixed(2)}</span></td>
                    <td className={clsx(td, 'text-slate-2')}>{n.nearest.name}<span className="num block text-[13px] text-muted">{n.km.toFixed(1)} km away</span></td>
                    <td className={clsx(td, 'num pr-6 text-right text-lg font-semibold text-voi')}>{n.cell.voi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

      </div>

      {/* 6. Evidence scorecard */}
      <SectionTitle sub="How far to trust the numbers above">Evidence</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { k: 'Readings passing quality checks', v: `${META.qc.pass_pct}%`, d: `${META.qc.valid.toLocaleString('en-IN')} of ${META.qc.total.toLocaleString('en-IN')} DWLR readings` },
          { k: `Forecast error (${BACKTEST_RESULTS.test[0]} to ${BACKTEST_RESULTS.test[1]})`, v: `${final.mae.toFixed(1)} m`, d: `median absolute error vs ${persistence.mae.toFixed(1)} m for "no change"` },
          { k: '90% ranges that held', v: `${Math.round((final.coverage90 ?? 0) * 100)}%`, d: 'target 80–95% in the backtest' },
          { k: 'Manual vs telemetry gap', v: `${cross.median_abs_diff_m.toFixed(1)} m`, d: `median difference at ${cross.pairs.length} nearby pairs, so the sources are kept apart` },
        ].map((x) => (
          <div key={x.k} className="rounded-card border border-line bg-surface p-5 shadow-card">
            <p className="text-sm text-muted">{x.k}</p>
            <p className="num mt-2 text-3xl font-semibold text-slate">{x.v}</p>
            <p className="mt-1 text-[13px] text-muted">{x.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">Full method, scores and downloads: <Link to="/research/model" className="font-medium text-accent hover:underline">Model & data</Link>.</p>
    </div>
  )
}
