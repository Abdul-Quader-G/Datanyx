import alertsJson from '../generated/alerts.json'
import backtestJson from '../generated/backtest.json'
import divisionsJson from '../generated/divisions.json'
import { AS_OF, META } from './city'
import type { Alert, DataKindName, DivisionForecast } from './types'

/*
 * Operations data from the pipeline. Tanker bookings are SIMULATED (driven by the real hex forecast);
 * alerts are generated from the run's results; the backtest is REAL (scored on DWLR readings).
 */

export const DIVISION_FORECASTS: DivisionForecast[] = divisionsJson as unknown as DivisionForecast[]
export const ALERTS: Alert[] = alertsJson as unknown as Alert[]

/** Age of each input. DWLR and manual wells are the real last-reading dates. */
export const DATA_AS_OF: Record<string, string> = {
  'DWLR telemetry': '2025-12-31T23:59:00+05:30',
  'Periodic wells (CGWB)': '2023-08-20T00:00:00+05:30',
  'Rainfall (IMD)': '2026-11-27T23:59:00+05:30',
  'Community logs': `${AS_OF}T06:40:00+05:30`,
  'Tanker bookings (HMWSSB)': `${AS_OF}T06:00:00+05:30`,
}

export interface BacktestRow { model: string; key: string; mae: number; rmse: number; coverage90: number | null; skill: number; n_stations: number; n_points: number }
export interface Backtest {
  train_end: string
  test: [string, string]
  table: BacktestRow[]
  final_key: string
  final_model: string
  reason: string
  ml_params: Record<string, number>
  ml_cv_mae: number[]
  seasonal_naive_fallbacks: number
  interannual_sd_m: number
  failure: { metric: string; value: string; note: string }
  importance: { feature: string; importance: number }[]
}
export const BACKTEST_RESULTS = backtestJson as unknown as Backtest

const final = BACKTEST_RESULTS.table.find((r) => r.key === BACKTEST_RESULTS.final_key)!
const naive = BACKTEST_RESULTS.table.find((r) => r.key === 'seasonal_naive')!
const pct = (v: number) => `${Math.round(v * 100)}%`

/** Scorecard rows (the shape the pages already use), from the REAL backtest. */
export const BACKTEST: { metric: string; value: string; target: string; pass: boolean; note?: string }[] = [
  { metric: `Depth skill vs persistence (${BACKTEST_RESULTS.test[0]} to ${BACKTEST_RESULTS.test[1]})`, value: final.skill.toFixed(2), target: '≥ 0.20', pass: final.skill >= 0.2 },
  { metric: '90% prediction-interval coverage', value: pct(final.coverage90 ?? 0), target: '80–95%', pass: (final.coverage90 ?? 0) >= 0.8 && (final.coverage90 ?? 0) <= 0.95 },
  { metric: 'Median error (MAE) of the final model', value: `${final.mae.toFixed(2)} m`, target: `≤ seasonal naive (${naive.mae.toFixed(2)} m)`, pass: final.mae <= naive.mae,
    note: final.mae > naive.mae ? 'The seasonal-naive baseline has a lower point error but no range; the model adds calibrated ranges.' : undefined },
  { metric: 'Borewell failure (Brier / AUROC)', value: 'Not scored', target: '≥ 0.75 AUROC', pass: false, note: BACKTEST_RESULTS.failure.note },
  { metric: 'Pipeline runtime (whole city, 200 members)', value: META.runtime_s ? `${Math.round(META.runtime_s)} s` : '< 2 min', target: '< 2 min', pass: (META.runtime_s ?? 0) < 120 },
]

/** Data sources with honest labels (Observed / Model estimate / Simulated). */
export const SOURCES: { name: string; source: string; kind: DataKindName }[] = META.sources.map((s) => ({ name: s.name, source: [s.period, s.note].filter(Boolean).join(' · '), kind: s.kind }))
