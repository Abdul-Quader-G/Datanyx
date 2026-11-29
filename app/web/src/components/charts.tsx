import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import { ONSET_DAY, buildFanChart, buildStorage, resilienceOf } from '../data/community'
import { AS_OF } from '../data/city'
import type { Borewell, Bundle, DivisionForecast } from '../data/types'
import { formatProb, shortDate } from '../lib/format'
import { useDark } from '../lib/theme'
import { STORY } from '../lib/tokens'

// Chart tokens: readable 12–13px labels, subtle grid, consistent palette. Two themes: light (HowItWorks and
// any light surface) and dark (every workspace): transparent background, glass-line grid, ink-3 axis text,
// water in aqua, risk lines in amber/ember (DESIGN.md §5, §11).
const LIGHT = {
  C: { forest: '#174D3A', emerald: '#347A61', teal: '#6DABA4', sage: '#A5BBA8', slate: '#253A38', muted: '#64736E', line: '#E4EAE5', coral: '#B54A36', amber: '#C98B2B' },
  grid: '#EDF1EE', tipBg: '#FFFFFF', tipShadow: 'box-shadow:0 12px 28px -10px rgba(37,58,56,.25);border-radius:10px;',
  band: { f95: 'rgba(109,171,164,0.18)', f95i: 'rgba(109,171,164,0.35)', f50: 'rgba(52,122,97,0.26)', f50i: 'rgba(52,122,97,0.5)', risk: 'rgba(181,74,54,0.12)', riski: 'rgba(181,74,54,0.3)', water: 'rgba(109,171,164,0.22)', wateri: 'rgba(109,171,164,0.45)', range: 'rgba(109,171,164,0.35)' },
}
const DARK = {
  C: { forest: STORY.aqua, emerald: STORY.aqua, teal: STORY.aquaDeep, sage: STORY.ink3, slate: STORY.ink2, muted: STORY.ink3, line: STORY.glassLine, coral: STORY.ember, amber: STORY.amber },
  grid: 'rgba(255,255,255,0.06)', tipBg: STORY.night2, tipShadow: 'border-radius:14px;backdrop-filter:blur(12px);',
  band: { f95: 'rgba(63,214,203,0.14)', f95i: 'rgba(63,214,203,0.3)', f50: 'rgba(63,214,203,0.28)', f50i: 'rgba(63,214,203,0.5)', risk: 'rgba(232,105,46,0.16)', riski: 'rgba(232,105,46,0.35)', water: 'rgba(63,214,203,0.2)', wateri: 'rgba(63,214,203,0.4)', range: 'rgba(63,214,203,0.3)' },
}
function chartTheme(dark: boolean) {
  const t = dark ? DARK : LIGHT
  const C = t.C
  const AX = { color: C.muted, fontFamily: 'Inter, sans-serif', fontSize: 12 }
  const GRID = { lineStyle: { color: t.grid } }
  const TIP = {
    backgroundColor: t.tipBg, borderColor: C.line, borderWidth: 1, padding: [10, 12],
    textStyle: { color: dark ? STORY.ink : C.slate, fontFamily: 'Inter, sans-serif', fontSize: 13 },
    extraCssText: t.tipShadow,
  }
  const LABEL = (color: string = C.slate) => ({ ...AX, color, fontSize: 12, fontWeight: 500 as const })
  return { C, AX, GRID, TIP, LABEL, BAND: t.band }
}
export const useChartTheme = () => chartTheme(useDark())

/** Depth-to-water fan chart (P5/P25/P50/P75/P95). Depth increases downward, like a borehole log. */
export function FanChart({ narrowed = false, intakes = [] as { label: string; depth: number }[], height = 340, communityId }: { narrowed?: boolean; intakes?: { label: string; depth: number }[]; height?: number; communityId?: string }) {
  const { C, AX, GRID, TIP, LABEL, BAND } = useChartTheme()
  const { history, forecast } = buildFanChart(narrowed, communityId)
  const dates = [...history.map((h) => h.date), ...forecast.slice(1).map((f) => f.date)]
  const nH = history.length
  const pad = (arr: (number | null)[]) => [...Array(nH - 1).fill(null), ...arr]
  const f = forecast
  // Axis from the data (history, 90% band, intakes), rounded out to 5 m; about six date labels whatever the length
  const vals = [...history.flatMap((h) => [h.p50, h.obs ?? h.p50]), ...f.flatMap((p) => [p.p05, p.p95]), ...intakes.map((i) => i.depth)]
  const yMin = Math.max(0, Math.floor((Math.min(...vals) - 2) / 5) * 5)
  const yMax = Math.ceil((Math.max(...vals) + 2) / 5) * 5
  const every = Math.max(1, Math.ceil(dates.length / 6))
  const option: EChartsOption = {
    animationDuration: 700,
    grid: { left: 52, right: 20, top: 30, bottom: 56 },
    legend: {
      type: 'scroll', bottom: 0, left: 0, itemWidth: 16, itemHeight: 10, textStyle: { ...AX, fontSize: 13, color: C.slate },
      data: [{ name: 'Observed' }, { name: 'Model history' }, { name: 'Median forecast (P50)' }, { name: '50% range (P25–P75)' }, { name: '90% range (P5–P95)' }],
    },
    tooltip: {
      ...TIP, trigger: 'axis',
      formatter: (ps: unknown) => {
        const i = (ps as { dataIndex: number }[])[0]?.dataIndex ?? 0
        if (i < nH) { const h = history[i]; return `<b>${shortDate(h.date)}</b><br/>Model: ${h.p50} m${h.obs ? `<br/>Observed: ${h.obs} m` : ''}` }
        const p = f[i - nH + 1]
        return `<b>${shortDate(p.date)}</b> · forecast<br/>90% range: <b>${p.p05}–${p.p95} m</b><br/>50% range: ${p.p25}–${p.p75} m<br/>Median: ${p.p50} m`
      },
    },
    xAxis: { type: 'category', data: dates, boundaryGap: false, axisLabel: { ...AX, formatter: (v: string) => shortDate(v), interval: every - 1, hideOverlap: true }, axisLine: { lineStyle: { color: C.line } }, axisTick: { show: false } },
    yAxis: { type: 'value', inverse: true, min: yMin, max: yMax, name: 'Metres below ground', nameLocation: 'start', nameGap: 12, nameTextStyle: { ...AX, align: 'left' }, axisLabel: AX, splitLine: GRID },
    series: [
      { type: 'line', data: pad(f.map((p) => p.p05)), stack: 'b95', symbol: 'none', lineStyle: { opacity: 0 }, silent: true, tooltip: { show: false } },
      { name: '90% range (P5–P95)', type: 'line', data: pad(f.map((p) => +(p.p95 - p.p05).toFixed(2))), stack: 'b95', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: BAND.f95 }, itemStyle: { color: BAND.f95i }, silent: true },
      { type: 'line', data: pad(f.map((p) => p.p25)), stack: 'b50', symbol: 'none', lineStyle: { opacity: 0 }, silent: true, tooltip: { show: false } },
      { name: '50% range (P25–P75)', type: 'line', data: pad(f.map((p) => +(p.p75 - p.p25).toFixed(2))), stack: 'b50', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: BAND.f50 }, itemStyle: { color: BAND.f50i }, silent: true },
      { name: 'Model history', type: 'line', data: [...history.map((h) => h.p50), ...Array(f.length - 1).fill(null)], symbol: 'none', lineStyle: { color: C.muted, width: 1.6 }, itemStyle: { color: C.muted } },
      {
        name: 'Median forecast (P50)', type: 'line', data: pad(f.map((p) => p.p50)), symbol: 'none', lineStyle: { color: C.forest, width: 2.4 }, itemStyle: { color: C.forest },
        markLine: {
          silent: true, symbol: 'none',
          data: [
            { xAxis: nH - 1, lineStyle: { color: C.slate, type: 'solid', width: 1 }, label: { formatter: 'Today', ...LABEL(), position: 'insideEndTop' } },
            { xAxis: nH - 1 + ONSET_DAY, lineStyle: { color: C.teal, type: 'dashed' }, label: { formatter: 'Monsoon onset (median)', ...LABEL(C.emerald), position: 'insideEndTop' } },
            ...intakes.map((it) => ({ yAxis: it.depth, lineStyle: { color: C.coral, type: 'dashed' as const, width: 1.2 }, label: { formatter: `${it.label} pump intake · ${it.depth} m`, ...LABEL(C.coral), position: 'insideStartTop' as const } })),
          ],
        },
      },
      { name: 'Observed', type: 'scatter', data: [...history.map((h) => h.obs), ...Array(f.length - 1).fill(null)], symbolSize: 6, itemStyle: { color: C.slate } },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Storage simulation (spec §6.7): stored water over 14 days, with and without booking tankers. */
/** `compact`: small inline version (no legend, axis name or marker label), e.g. inside a chat card. */
export function StorageChart({ withTankers, netDraw, height = 260, label = 'No action', compact = false, communityId }: { withTankers: boolean; netDraw?: number; height?: number; label?: string; compact?: boolean; communityId?: string }) {
  const { C, AX, GRID, TIP, LABEL, BAND } = useChartTheme()
  const base = buildStorage(netDraw, false, communityId)
  const alt = buildStorage(netDraw, true, communityId)
  const orderBy = resilienceOf(communityId).order_by
  const orderIdx = Math.max(0, Math.round((new Date(orderBy + 'T00:00:00').getTime() - new Date(AS_OF + 'T00:00:00').getTime()) / 86400000))
  const orderLabel = `Order by ${shortDate(orderBy)}`
  const option: EChartsOption = {
    animationDuration: 500,
    grid: compact ? { left: 34, right: 8, top: 10, bottom: 22 } : { left: 48, right: 16, top: 26, bottom: 54 },
    legend: compact ? { show: false } : { type: 'scroll', bottom: 0, left: 0, itemWidth: 16, itemHeight: 10, textStyle: { ...AX, fontSize: 13, color: C.slate } },
    tooltip: { ...TIP, trigger: 'axis', valueFormatter: (v) => (v == null ? '' : `${v} kL`) },
    xAxis: { type: 'category', data: base.map((r) => shortDate(r.date)), boundaryGap: false, axisLabel: { ...AX, interval: compact ? 4 : 2, fontSize: compact ? 10 : 12 }, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    yAxis: { type: 'value', min: 0, max: 180, interval: compact ? 90 : undefined, name: compact ? undefined : 'Kilolitres stored', nameTextStyle: { ...AX, align: 'left' }, axisLabel: { ...AX, fontSize: compact ? 10 : 12 }, splitLine: GRID },
    series: [
      { type: 'line', data: base.map((r) => r.p10), stack: 'r', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
      { name: `Likely range, ${label.toLowerCase()}`, type: 'line', data: base.map((r) => +(r.p90 - r.p10).toFixed(1)), stack: 'r', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: BAND.risk }, itemStyle: { color: BAND.riski }, tooltip: { show: false } },
      {
        name: `${label} (median)`, type: 'line', data: base.map((r) => r.p50), symbol: 'none', lineStyle: { color: C.coral, width: 2.2 }, itemStyle: { color: C.coral },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: orderIdx, lineStyle: { color: C.slate, type: 'dashed' }, label: compact ? { show: false } : { formatter: orderLabel, ...LABEL(), position: 'insideEndTop' } }] },
      },
      ...(withTankers ? [{ name: `Tankers booked by ${shortDate(orderBy)}`, type: 'line' as const, data: alt.map((r) => r.p50), symbol: 'circle', symbolSize: 5, lineStyle: { color: C.emerald, width: 2.2 }, itemStyle: { color: C.emerald } }] : []),
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Tanker demand with P10–P90 band and delivery capacity (spec §6.8). */
export function DemandChart({ d: div, height = 320, horizon = 28 }: { d: DivisionForecast; height?: number; horizon?: number }) {
  const { C, AX, GRID, TIP, LABEL, BAND } = useChartTheme()
  const d = { ...div, forecast: div.forecast.slice(0, horizon) }
  const hist = d.history.slice(-28)
  const dates = [...hist.map((h) => h.date), ...d.forecast.map((f) => f.date)]
  const n = hist.length
  const nul = (k: number) => Array(k).fill(null)
  const option: EChartsOption = {
    animationDuration: 500,
    grid: { left: 52, right: 16, top: 26, bottom: 54 },
    legend: { type: 'scroll', bottom: 0, left: 0, itemWidth: 16, itemHeight: 10, textStyle: { ...AX, fontSize: 13, color: C.slate } },
    tooltip: { ...TIP, trigger: 'axis', valueFormatter: (v) => (v == null ? '' : `${Number(v).toLocaleString('en-IN')} bookings`) },
    xAxis: { type: 'category', data: dates, boundaryGap: false, axisLabel: { ...AX, formatter: (v: string) => shortDate(v), interval: 7 }, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    yAxis: { type: 'value', scale: true, name: 'Bookings per day', nameTextStyle: { ...AX, align: 'left' }, axisLabel: AX, splitLine: GRID },
    series: [
      { type: 'line', data: [...nul(n), ...d.forecast.map((f) => f.p10)], stack: 'q', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
      { name: 'Forecast range (P10–P90)', type: 'line', data: [...nul(n), ...d.forecast.map((f) => f.p90 - f.p10)], stack: 'q', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: BAND.water }, itemStyle: { color: BAND.wateri }, tooltip: { show: false } },
      { name: 'Booked', type: 'line', data: [...hist.map((h) => h.bookings), ...nul(d.forecast.length)], symbol: 'none', lineStyle: { color: C.muted, width: 1.6 }, itemStyle: { color: C.muted } },
      {
        name: 'Median forecast (P50)', type: 'line', data: [...nul(n), ...d.forecast.map((f) => f.p50)], symbol: 'none', lineStyle: { color: C.forest, width: 2.2 }, itemStyle: { color: C.forest },
        markLine: { silent: true, symbol: 'none', data: [
          { yAxis: d.capacity, lineStyle: { color: C.coral, type: 'dashed' }, label: { formatter: `Delivery capacity ${d.capacity.toLocaleString('en-IN')}/day`, ...LABEL(C.coral), position: 'insideStartTop' } },
          { xAxis: n, lineStyle: { color: C.slate }, label: { formatter: 'Today', ...LABEL(), position: 'insideEndTop' } },
        ] },
      },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Failure probability by horizon for each borewell (spec §6.6). */
export function FailureChart({ wells, height = 240 }: { wells: Borewell[]; height?: number }) {
  const { C, AX, GRID, TIP } = useChartTheme()
  const option: EChartsOption = {
    animationDuration: 500,
    grid: { left: 44, right: 12, top: 20, bottom: 54 },
    legend: { type: 'scroll', bottom: 0, left: 0, itemWidth: 14, itemHeight: 10, textStyle: { ...AX, fontSize: 13, color: C.slate } },
    tooltip: { ...TIP, trigger: 'axis', valueFormatter: (v) => formatProb(Number(v)) },
    xAxis: { type: 'category', data: wells.map((w) => w.name), axisLabel: { ...AX, fontSize: 13, color: C.slate }, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    yAxis: { type: 'value', max: 1, axisLabel: { ...AX, formatter: (v: number) => (v === 0 ? 'None' : v === 1 ? 'Certain' : `${Math.round(v * 100)} in 100`) }, splitLine: GRID },
    series: [
      { name: 'Within 30 days', type: 'bar', data: wells.map((w) => w.p30), itemStyle: { color: C.sage, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 },
      { name: 'Within 60 days', type: 'bar', data: wells.map((w) => w.p60), itemStyle: { color: C.teal, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 },
      { name: 'Within 90 days', type: 'bar', data: wells.map((w) => w.p90), itemStyle: { color: C.forest, borderRadius: [4, 4, 0, 0] }, barMaxWidth: 22 },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Intervention comparison: median extra days with the P10–P90 range (spec §6.9). */
export function BundleChart({ bundles, height = 220 }: { bundles: Bundle[]; height?: number }) {
  const { C, AX, GRID, TIP, LABEL, BAND } = useChartTheme()
  const labels = bundles.map((b) => `${b.id} · ${b.title}`)
  const option: EChartsOption = {
    animationDuration: 500,
    grid: { left: 24, right: 56, top: 10, bottom: 30, containLabel: true },
    tooltip: { ...TIP, trigger: 'axis', axisPointer: { type: 'none' }, formatter: (ps: unknown) => { const i = (ps as { dataIndex: number }[])[0].dataIndex; const b = bundles[i]; return `<b>${b.title}</b><br/>Median: +${b.days_p50} days<br/>Range: ${b.days_p10}–${b.days_p90} days` } },
    xAxis: { type: 'value', name: 'Extra days before Borewell 2 fails', nameLocation: 'middle', nameGap: 26, nameTextStyle: AX, axisLabel: AX, splitLine: GRID, max: 30 },
    yAxis: { type: 'category', data: labels, inverse: true, axisLabel: { ...AX, fontSize: 13, color: C.slate }, axisTick: { show: false }, axisLine: { show: false } },
    series: [
      { type: 'bar', stack: 'r', data: bundles.map((b) => b.days_p10), itemStyle: { color: 'transparent' }, barWidth: 14, silent: true },
      { type: 'bar', stack: 'r', data: bundles.map((b) => b.days_p90 - b.days_p10), itemStyle: { color: BAND.range, borderRadius: 7 }, barWidth: 14, silent: true },
      { type: 'scatter', data: bundles.map((b) => b.days_p50), symbol: 'rect', symbolSize: [4, 22], itemStyle: { color: C.forest }, label: { show: true, position: 'right', formatter: (p) => (Number(p.value) > 0 ? `+${p.value}` : 'next monsoon'), ...LABEL(), fontSize: 13 } },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Distribution of Confidence Index values across hexes. */
export function CiHistogram({ values, height = 220 }: { values: number[]; height?: number }) {
  const { C, AX, GRID, TIP, LABEL } = useChartTheme()
  const bins = Array.from({ length: 10 }, (_, i) => ({ lo: i / 10, n: 0 }))
  values.forEach((v) => { bins[Math.min(9, Math.floor(v * 10))].n++ })
  const option: EChartsOption = {
    animationDuration: 500,
    grid: { left: 44, right: 12, top: 24, bottom: 40 },
    tooltip: { ...TIP, trigger: 'axis', formatter: (ps: unknown) => { const i = (ps as { dataIndex: number }[])[0].dataIndex; return `CI ${bins[i].lo.toFixed(1)}–${(bins[i].lo + 0.1).toFixed(1)}: <b>${bins[i].n} hexes</b>` } },
    xAxis: { type: 'category', data: bins.map((b) => b.lo.toFixed(1)), name: 'Confidence Index', nameLocation: 'middle', nameGap: 26, nameTextStyle: AX, axisLabel: AX, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    yAxis: { type: 'value', name: 'Hexes', nameTextStyle: { ...AX, align: 'left' }, axisLabel: AX, splitLine: GRID },
    series: [{
      type: 'bar', data: bins.map((b) => ({ value: b.n, itemStyle: { color: b.lo >= 0.6 ? C.forest : b.lo >= 0.3 ? C.teal : C.sage, borderRadius: [4, 4, 0, 0] } })), barCategoryGap: '18%',
      markLine: { silent: true, symbol: 'none', data: [{ xAxis: 3, label: { formatter: 'Medium', ...LABEL(C.muted) }, lineStyle: { color: C.muted, type: 'dashed' } }, { xAxis: 6, label: { formatter: 'High', ...LABEL(C.muted) }, lineStyle: { color: C.muted, type: 'dashed' } }] },
    }],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

export function Sparkline({ values, color: colorProp, height = 36 }: { values: number[]; color?: string; height?: number }) {
  const { C } = useChartTheme()
  const color = colorProp ?? C.emerald
  const option: EChartsOption = {
    animation: false,
    grid: { left: 0, right: 0, top: 3, bottom: 3 },
    xAxis: { type: 'category', show: false, data: values.map((_, i) => i) },
    yAxis: { type: 'value', show: false, scale: true },
    series: [{ type: 'line', data: values, symbol: 'none', lineStyle: { color, width: 1.6 }, areaStyle: { color, opacity: 0.08 } }],
  }
  return <ReactECharts option={option} style={{ height, width: '100%' }} />
}
