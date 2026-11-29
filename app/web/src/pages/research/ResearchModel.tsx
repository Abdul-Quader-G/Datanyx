import clsx from 'clsx'
import { CheckCircle2, CircleDashed, Download } from 'lucide-react'
import { Button, Card, DataKind, Details, Explain, PageHeader, SectionTitle, td, th } from '../../components/ui'
import { CoverageChart, ImportanceBars, featureLabel } from '../../components/viz/PlannerCharts'
import { CELLS, DEMO_RUN_ID, META, STATIONS, cellsGeoJSON } from '../../data/city'
import { BACKTEST, BACKTEST_RESULTS, DATA_AS_OF } from '../../data/operations'
import coverageJson from '../../generated/coverage.json'
import crosscheckJson from '../../generated/crosscheck.json'
import { CLUSTERS, RAINFALL } from '../../lib/planning'
import { timeAgo } from '../../lib/format'

/*
 * Urban Planners · Model & data (merged). Sources -> network coverage -> data quality -> model card (4 methods,
 * scores, final choice and why) -> feature importance -> full backtest -> downloads. All numbers come from the
 * pipeline's exports (src/generated/*.json).
 */

type Pair = { manual_station: string; dwlr_station: string; distance_m: number; manual_last_date: string; manual_depth_m: number; dwlr_first_month: string; dwlr_depth_m: number; difference_m: number }
const CROSS = crosscheckJson as { pairs: Pair[]; median_abs_diff_m: number }
const COVERAGE = coverageJson as { month: string; CGWB_manual: number; DWLR_telemetry: number; total_stations: number; stations_in_core_grid: number }[]

function save(name: string, body: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([body], { type }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
const csv = (rows: (string | number | boolean | null | undefined)[][]) => rows.map((r) => r.map((v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(',')).join('\n')
const stamp = META.as_of

const DOWNLOADS = [
  {
    label: 'Stations (CSV)', kind: 'Observed' as const, run: () => save(`JalRakShak-stations-${stamp}.csv`, csv([
      ['id', 'name', 'kind', 'lat', 'lng', 'in_core_grid', 'median_depth_m', 'first_time', 'last_time', 'n_valid', 'yoy_change_m', 'slope_m_per_month', 'cluster'],
      ...STATIONS.map((s) => [s.id, s.name, s.kind, s.lat, s.lng, s.in_core_grid, s.median_depth_m, s.first_time, s.last_time, s.n_valid, s.yoy_change_m, s.slope_m_per_month, s.cluster]),
    ]), 'text/csv'),
  },
  {
    label: 'Rainfall 2026 (CSV)', kind: 'Observed' as const, run: () => save(`JalRakShak-rainfall-${stamp}.csv`, csv([
      ['district', 'month', 'days_reported', 'actual_mm', 'normal_mm', 'departure_pct', 'partial_month'],
      ...RAINFALL.months.map((m) => [m.district, m.month, m.days, m.actual_mm, m.normal_mm, m.departure_pct, m.partial_month]),
    ]), 'text/csv'),
  },
  {
    label: 'Hex forecasts (CSV)', kind: 'Model estimate' as const, run: () => save(`JalRakShak-hex-aggregates-${stamp}.csv`, csv([
      ['h3', 'locality', 'division', 'dtw_p05_m', 'dtw_p50_m', 'dtw_p95_m', 'decline_m_per_month', 'ci', 'confidence', 'pri', 'voi', 'run_id'],
      ...CELLS.map((c) => [c.h3, c.locality, c.division, c.dtw_p05, c.dtw_p50, c.dtw_p95, c.decline_p50, c.ci, c.ci_band, c.pri, c.voi, DEMO_RUN_ID]),
    ]), 'text/csv'),
  },
  { label: 'Hex forecasts (GeoJSON)', kind: 'Model estimate' as const, run: () => save(`JalRakShak-hexes-${stamp}.geojson`, JSON.stringify(cellsGeoJSON(CELLS)), 'application/geo+json') },
]

const t = BACKTEST_RESULTS.table
const row = (k: string) => t.find((r) => r.key === k)
const METHODS = [
  {
    key: 'stat', name: 'Stochastic seasonal-trend ensemble', kind: 'Statistical',
    body: `Each station = its own seasonal profile + a robust trend (Theil–Sen, clipped to ±0.4 m/month) + AR(1) noise. The monsoon recharge is scaled by how much rain fell (${Math.round(META.monsoon_ratio_2026 * 100)}% of normal in 2026), and the year-to-year offset (sd ${META.interannual_sd_m.toFixed(1)} m) is sampled. ${META.n_members} members; stations are interpolated to hexes by inverse distance (4 nearest, within 5 km).`,
  },
  {
    key: 'ml', name: 'Gradient-boosted quantile regression', kind: 'Machine learning',
    body: `HistGradientBoosting predicts next month's change at the 10th, 50th and 90th percentile from ${META.ml.features.length} inputs (recent levels, time of year, station trend, rain). Tuned with 5-fold GroupKFold by station (no station in both train and test) and run forward month by month.`,
  },
  {
    key: 'cluster', name: 'KMeans behaviour clustering', kind: 'Machine learning',
    body: 'Groups stations by the shape of their year (seasonal profile scaled by its swing), the size of the swing, trend and noise. k from 3 to 5 is chosen by silhouette score and each group is named from its features.',
  },
  {
    key: 'physics', name: 'Physics-based borewell failure', kind: 'Physics',
    body: 'A borewell fails when depth to water + its pumping drawdown (plus 35% of every other running well’s) reaches within 1 m of the pump intake. Applied to every ensemble member, so it gives a probability and a date window.',
  },
]

export default function ResearchModel() {
  const top5 = BACKTEST_RESULTS.importance.slice(0, 5)
  const lastCov = COVERAGE[COVERAGE.length - 1]
  return (
    <div>
      <PageHeader
        title="Model & data"
        fresh={{ iso: DEMO_RUN_ID, label: 'Model run' }}
        actions={<Button variant="primary" icon={Download} onClick={DOWNLOADS[2].run}>Download hex forecasts</Button>}
      >
        What goes in, how it is modelled, how well it did on data it had not seen, and what it cannot tell you.
      </PageHeader>

      {/* System status */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { k: 'Telemetry stations', v: `${META.n_stations}`, d: `${META.n_stations_core} inside the model grid` },
          { k: 'Last telemetry reading', v: META.dwlr_months[1], d: `${timeAgo(DATA_AS_OF['DWLR telemetry'])}; 2026 is forecast` },
          { k: 'Ensemble', v: `${META.n_members} members`, d: `forecast to ${META.horizon_end} · seed ${META.seed}` },
          { k: 'Pipeline runtime', v: META.runtime_s ? `${Math.round(META.runtime_s)} s` : '—', d: 'whole city, from raw CSVs' },
        ].map((x) => (
          <div key={x.k} className="rounded-card border border-line bg-surface p-5 shadow-card">
            <p className="text-sm text-muted">{x.k}</p>
            <p className="num mt-2 text-2xl font-semibold text-slate">{x.v}</p>
            <p className="mt-1 text-[13px] text-muted">{x.d}</p>
          </div>
        ))}
      </div>

      {/* Sources */}
      <SectionTitle sub="Observed = real measurements. Model estimate = computed from them. Simulated = generated for the app and labelled everywhere.">Sources</SectionTitle>
      <Card bodyClass="!px-0 !pb-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Data</th><th className={th}>Period</th><th className={th}>File</th><th className={clsx(th, 'pr-6 text-right')}>Type</th></tr></thead>
            <tbody className="divide-y divide-line">
              {META.sources.map((s) => (
                <tr key={s.name}>
                  <td className={clsx(td, 'pl-6 font-medium')}>{s.name}{s.note && <span className="block text-[13px] font-normal text-muted">{s.note}</span>}</td>
                  <td className={clsx(td, 'text-slate-2')}>{s.period || '—'}</td>
                  <td className={clsx(td, 'font-mono text-[13px] text-slate-2')}>{s.file}</td>
                  <td className={clsx(td, 'pr-6 text-right')}><DataKind kind={s.kind} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Coverage + data quality */}
      <SectionTitle sub="Stations reporting each month">Network coverage</SectionTitle>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Stations reporting per month" subtitle={`${lastCov.month}: ${lastCov.DWLR_telemetry} telemetry, ${lastCov.CGWB_manual} manual`} action={<DataKind kind="Observed" />}>
          <CoverageChart rows={COVERAGE} />
          <Explain className="mt-3">Manual wells stop in 2023 and telemetry takes over from 2024. The model uses telemetry only (stations with at least 12 months); manual wells are kept for context.</Explain>
        </Card>
        <Card title="Data quality" action={<DataKind kind="Observed" />}>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-ctl bg-canvas px-3 py-3"><dt className="text-[13px] text-muted">Readings passing QC</dt><dd className="num mt-1 text-xl font-semibold text-slate">{META.qc.pass_pct}%</dd><dd className="num text-[12px] text-muted">{META.qc.valid.toLocaleString('en-IN')} / {META.qc.total.toLocaleString('en-IN')}</dd></div>
            <div className="rounded-ctl bg-canvas px-3 py-3"><dt className="text-[13px] text-muted">Manual vs telemetry</dt><dd className="num mt-1 text-xl font-semibold text-slate">{CROSS.median_abs_diff_m.toFixed(1)} m</dd><dd className="text-[12px] text-muted">median gap, {CROSS.pairs.length} pairs ≤ 500 m apart</dd></div>
          </dl>
          <p className="mt-4 text-sm font-semibold text-slate">Known limitations</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-slate-2">{META.limits.map((l) => <li key={l}>{l}</li>)}</ul>
        </Card>
      </div>
      <div className="mt-5">
        <Details summary={`Cross-check pairs (${CROSS.pairs.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-y border-line bg-soft/60"><tr><th className={th}>Manual well</th><th className={th}>Telemetry station</th><th className={clsx(th, 'text-right')}>Apart</th><th className={clsx(th, 'text-right')}>Manual (last)</th><th className={clsx(th, 'text-right')}>Telemetry (first)</th><th className={clsx(th, 'text-right')}>Gap</th></tr></thead>
              <tbody className="divide-y divide-line">
                {CROSS.pairs.map((p) => (
                  <tr key={p.manual_station + p.dwlr_station}>
                    <td className={td}>{p.manual_station}</td>
                    <td className={td}>{p.dwlr_station}</td>
                    <td className={clsx(td, 'num text-right')}>{p.distance_m} m</td>
                    <td className={clsx(td, 'num text-right')}>{p.manual_depth_m.toFixed(1)} m <span className="text-muted">{p.manual_last_date.slice(0, 7)}</span></td>
                    <td className={clsx(td, 'num text-right')}>{p.dwlr_depth_m.toFixed(1)} m <span className="text-muted">{p.dwlr_first_month}</span></td>
                    <td className={clsx(td, 'num text-right font-semibold')}>{p.difference_m > 0 ? '+' : ''}{p.difference_m.toFixed(1)} m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Details>
      </div>

      {/* Model card */}
      <SectionTitle sub={`Trained on data to ${BACKTEST_RESULTS.train_end}, scored on ${BACKTEST_RESULTS.test[0]} to ${BACKTEST_RESULTS.test[1]} (held out)`}>Model card</SectionTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        {METHODS.map((m) => {
          const r = row(m.key)
          const chosen = m.key === BACKTEST_RESULTS.final_key
          return (
            <div key={m.key} className={clsx('rounded-card border bg-surface p-5 shadow-card', chosen ? 'border-accent/60' : 'border-line')}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[15px] font-semibold text-slate">{m.name}</p>
                <span className="hud rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{m.kind}</span>
                {chosen && <span className="hud rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent">Final model</span>}
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-slate-2">{m.body}</p>
              <p className="num mt-3 text-[13px] text-muted">
                {r ? <>MAE {r.mae.toFixed(2)} m · RMSE {r.rmse.toFixed(2)} m · skill {r.skill.toFixed(2)}{r.coverage90 != null && <> · 90% coverage {Math.round(r.coverage90 * 100)}%</>}</>
                  : m.key === 'cluster' ? <>k = {CLUSTERS.k} · silhouette {CLUSTERS.silhouette.toFixed(2)} · {CLUSTERS.clusters.map((c) => `${c.name} ${c.n_stations}`).join(', ')}</>
                  : <>{BACKTEST_RESULTS.failure.value}: {BACKTEST_RESULTS.failure.note}</>}
              </p>
            </div>
          )
        })}
      </div>
      <Explain className="mt-4"><b>Why {BACKTEST_RESULTS.final_model}:</b> {BACKTEST_RESULTS.reason} The seasonal-naive baseline (same month last year) has a lower point error ({row('seasonal_naive')?.mae.toFixed(2)} m) but gives no range, so it cannot say how sure a forecast is.</Explain>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card title="What the ML model relies on" subtitle={`Permutation importance · top 5: ${top5.map((f) => featureLabel(f.feature)).join(', ')}`} action={<DataKind kind="Model estimate" />}>
          <ImportanceBars items={BACKTEST_RESULTS.importance} />
        </Card>
        <Card title="Backtest" subtitle={`${t[0].n_stations} stations · ${t[0].n_points} station-months held out`} bodyClass="!px-0 !pb-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead className="border-y border-line bg-soft/60"><tr><th className={clsx(th, 'pl-6')}>Model</th><th className={clsx(th, 'text-right')}>MAE</th><th className={clsx(th, 'text-right')}>RMSE</th><th className={clsx(th, 'text-right')}>Skill</th><th className={clsx(th, 'whitespace-nowrap pr-6 text-right')}>90% coverage</th></tr></thead>
              <tbody className="divide-y divide-line">
                {t.map((r) => (
                  <tr key={r.key} className={r.key === BACKTEST_RESULTS.final_key ? 'bg-accent/5' : undefined}>
                    <td className={clsx(td, 'pl-6 font-medium')}>{r.model}</td>
                    <td className={clsx(td, 'num whitespace-nowrap text-right')}>{r.mae.toFixed(2)} m</td>
                    <td className={clsx(td, 'num whitespace-nowrap text-right')}>{r.rmse.toFixed(2)} m</td>
                    <td className={clsx(td, 'num text-right')}>{r.skill.toFixed(2)}</td>
                    <td className={clsx(td, 'num pr-6 text-right')}>{r.coverage90 == null ? '—' : `${Math.round(r.coverage90 * 100)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-6 pt-3 text-[13px] text-muted">Skill = 1 − RMSE ÷ RMSE of persistence (“no change”). Coverage = share of actual values inside the stated 90% range; good is 80–95%.</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {BACKTEST.map((b) => (
          <div key={b.metric} className="rounded-card border border-line bg-surface p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[15px] font-medium leading-snug text-slate">{b.metric}</p>
              {b.pass ? <CheckCircle2 size={20} className="shrink-0 text-risk-low" aria-label="Meets target" /> : <CircleDashed size={20} className="shrink-0 text-risk-med" aria-label="Does not meet target" />}
            </div>
            <p className={clsx('num mt-3 text-2xl font-semibold', b.pass ? 'text-slate' : 'text-muted')}>{b.value}</p>
            <p className="mt-1 text-sm text-muted">Target {b.target}</p>
            {b.note && <p className="mt-2 text-sm text-risk-med">{b.note}</p>}
          </div>
        ))}
      </div>

      {/* Downloads */}
      <SectionTitle sub="Everything on this page, as files. Reproduce it all with: python pipeline/run.py">Downloads</SectionTitle>
      <div className="flex flex-wrap gap-3">
        {DOWNLOADS.map((d) => (
          <Button key={d.label} icon={Download} onClick={d.run}>{d.label} <span className="ml-1 text-[12px] text-muted">· {d.kind}</span></Button>
        ))}
      </div>
    </div>
  )
}
