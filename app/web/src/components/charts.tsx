import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import { buildFanChart, buildStorage } from '../data/community'
import type { DivisionForecast } from '../data/types'
import { shortDate } from '../lib/format'

const AX = { color: '#6b818a', fontFamily: 'IBM Plex Mono, monospace', fontSize: 10 }
const GRID_LINE = { lineStyle: { color: '#e4ebec' } }
const TIP = {
  backgroundColor: 'rgba(255,255,255,0.97)', borderColor: '#dde5e7', textStyle: { color: '#10232b', fontFamily: 'IBM Plex Sans', fontSize: 12 },
  extraCssText: 'box-shadow:0 4px 16px rgba(16,35,43,.12);border-radius:8px;',
}

/** Depth-to-water fan chart: depth increases downward, like a borehole log. */
export function FanChart({ narrowed = false, intakes = [] as { label: string; depth: number }[], height = 300 }) {
  const { history, forecast } = buildFanChart(narrowed)
  const dates = [...history.map((h) => h.date), ...forecast.slice(1).map((f) => f.date)]
  const nH = history.length
  const pad = (arr: (number | null)[], before: number) => [...Array(before).fill(null), ...arr]
  const f = forecast
  const lower95 = pad(f.map((p) => p.p05), nH - 1)
  const band95 = pad(f.map((p) => +(p.p95 - p.p05).toFixed(2)), nH - 1)
  const lower50 = pad(f.map((p) => p.p25), nH - 1)
  const band50 = pad(f.map((p) => +(p.p75 - p.p25).toFixed(2)), nH - 1)
  const option: EChartsOption = {
    animationDuration: 600,
    grid: { left: 44, right: 16, top: 18, bottom: 34 },
    tooltip: {
      ...TIP, trigger: 'axis',
      formatter: (ps: unknown) => {
        const arr = ps as { dataIndex: number }[]
        const i = arr[0]?.dataIndex ?? 0
        if (i < nH) {
          const h = history[i]
          return `<b>${shortDate(h.date)}</b><br/>Model: ${h.p50} m${h.obs ? `<br/>Observed: ${h.obs} m` : ''}`
        }
        const p = f[i - nH + 1]
        return `<b>${shortDate(p.date)}</b> · forecast<br/>Most likely: <b>${p.p50} m</b><br/>50% range: ${p.p25}–${p.p75} m<br/>90% range: ${p.p05}–${p.p95} m`
      },
    },
    xAxis: { type: 'category', data: dates, boundaryGap: false, axisLabel: { ...AX, formatter: (v: string) => shortDate(v), interval: 30 }, axisLine: { lineStyle: { color: '#c9d4d7' } }, axisTick: { show: false } },
    yAxis: { type: 'value', inverse: true, min: 32, max: 52, name: 'm below ground', nameTextStyle: { ...AX, align: 'left' }, axisLabel: AX, splitLine: GRID_LINE },
    series: [
      { type: 'line', data: lower95, stack: 'b95', symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
      { type: 'line', data: band95, stack: 'b95', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: 'rgba(15,116,128,0.13)' }, silent: true },
      { type: 'line', data: lower50, stack: 'b50', symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
      { type: 'line', data: band50, stack: 'b50', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: 'rgba(15,116,128,0.25)' }, silent: true },
      { name: 'Model', type: 'line', data: [...history.map((h) => h.p50), ...Array(f.length - 1).fill(null)], symbol: 'none', lineStyle: { color: '#3b5560', width: 1.5 } },
      {
        name: 'Forecast P50', type: 'line', data: pad(f.map((p) => p.p50), nH - 1), symbol: 'none', lineStyle: { color: '#084a52', width: 2.2 },
        markLine: {
          silent: true, symbol: 'none',
          data: [
            { xAxis: nH - 1, lineStyle: { color: '#10232b', type: 'solid', width: 1 }, label: { formatter: 'Today', ...AX, color: '#10232b', position: 'insideEndTop' } },
            { xAxis: nH - 1 + 92, lineStyle: { color: '#5fb3bd', type: 'dashed' }, label: { formatter: 'Monsoon onset (median)', ...AX, position: 'insideEndTop' } },
            ...intakes.map((it) => ({ yAxis: it.depth, lineStyle: { color: '#c2410c', type: 'dashed' as const, width: 1 }, label: { formatter: `${it.label} pump intake ${it.depth} m`, ...AX, color: '#c2410c', position: 'insideStartTop' as const } })),
          ],
        },
      },
      { name: 'Observed', type: 'scatter', data: [...history.map((h) => h.obs), ...Array(f.length - 1).fill(null)], symbolSize: 5, itemStyle: { color: '#10232b' } },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Storage simulation (CWRS, §6.7): stored water over 14 days, with and without booking tankers. */
export function StorageChart({ withTankers, netDraw = 17.1, height = 230 }: { withTankers: boolean; netDraw?: number; height?: number }) {
  const base = buildStorage(netDraw, false)
  const alt = buildStorage(netDraw, true)
  const dates = base.map((r) => shortDate(r.date))
  const option: EChartsOption = {
    animationDuration: 500,
    grid: { left: 40, right: 12, top: 16, bottom: 28 },
    tooltip: { ...TIP, trigger: 'axis', valueFormatter: (v) => (v == null ? '' : `${v} kL`) },
    xAxis: { type: 'category', data: dates, boundaryGap: false, axisLabel: { ...AX, interval: 2 }, axisTick: { show: false }, axisLine: { lineStyle: { color: '#c9d4d7' } } },
    yAxis: { type: 'value', min: 0, max: 180, name: 'kL stored', nameTextStyle: { ...AX, align: 'left' }, axisLabel: AX, splitLine: GRID_LINE },
    series: [
      { type: 'line', data: base.map((r) => r.p10), stack: 'r', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
      { type: 'line', data: base.map((r) => +(r.p90 - r.p10).toFixed(1)), stack: 'r', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: 'rgba(194,65,12,0.12)' }, tooltip: { show: false } },
      {
        name: 'No action (P50)', type: 'line', data: base.map((r) => r.p50), symbol: 'none', lineStyle: { color: '#c2410c', width: 2 },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: 4, lineStyle: { color: '#10232b', type: 'dashed' }, label: { formatter: 'Order by 12 Mar', ...AX, color: '#10232b', position: 'insideEndTop' } }] },
        markArea: { silent: true, itemStyle: { color: 'rgba(194,65,12,0.06)' }, data: [[{ yAxis: 0 }, { yAxis: 10 }]] },
      },
      ...(withTankers ? [{ name: 'Tankers booked by 12 Mar (P50)', type: 'line' as const, data: alt.map((r) => r.p50), symbol: 'circle', symbolSize: 4, lineStyle: { color: '#0f7480', width: 2 }, itemStyle: { color: '#0f7480' } }] : []),
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** Tanker demand forecast with P10–P90 band and delivery capacity (§6.8). */
export function DemandChart({ d, height = 280 }: { d: DivisionForecast; height?: number }) {
  const hist = d.history.slice(-28)
  const dates = [...hist.map((h) => h.date), ...d.forecast.map((f) => f.date)]
  const n = hist.length
  const nul = (k: number) => Array(k).fill(null)
  const option: EChartsOption = {
    animationDuration: 500,
    grid: { left: 46, right: 14, top: 20, bottom: 28 },
    tooltip: { ...TIP, trigger: 'axis', valueFormatter: (v) => (v == null ? '' : `${v} bookings`) },
    legend: { show: false },
    xAxis: { type: 'category', data: dates, boundaryGap: false, axisLabel: { ...AX, formatter: (v: string) => shortDate(v), interval: 7 }, axisTick: { show: false }, axisLine: { lineStyle: { color: '#c9d4d7' } } },
    yAxis: { type: 'value', scale: true, axisLabel: AX, splitLine: GRID_LINE },
    series: [
      { type: 'line', data: [...nul(n), ...d.forecast.map((f) => f.p10)], stack: 'q', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
      { type: 'line', data: [...nul(n), ...d.forecast.map((f) => f.p90 - f.p10)], stack: 'q', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: 'rgba(15,116,128,0.18)' }, tooltip: { show: false } },
      { name: 'Booked', type: 'line', data: [...hist.map((h) => h.bookings), ...nul(d.forecast.length)], symbol: 'none', lineStyle: { color: '#3b5560', width: 1.5 } },
      {
        name: 'Forecast P50', type: 'line', data: [...nul(n), ...d.forecast.map((f) => f.p50)], symbol: 'none', lineStyle: { color: '#084a52', width: 2 },
        markLine: { silent: true, symbol: 'none', data: [
          { yAxis: d.capacity, lineStyle: { color: '#c2410c', type: 'dashed' }, label: { formatter: `Delivery capacity ${d.capacity}/day`, ...AX, color: '#c2410c', position: 'insideStartTop' } },
          { xAxis: n, lineStyle: { color: '#10232b' }, label: { formatter: 'Today', ...AX, color: '#10232b', position: 'insideEndTop' } },
        ] },
      },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

export function Sparkline({ values, color = '#0f7480', height = 34 }: { values: number[]; color?: string; height?: number }) {
  const option: EChartsOption = {
    animation: false,
    grid: { left: 0, right: 0, top: 2, bottom: 2 },
    xAxis: { type: 'category', show: false, data: values.map((_, i) => i) },
    yAxis: { type: 'value', show: false, scale: true },
    series: [{ type: 'line', data: values, symbol: 'none', lineStyle: { color, width: 1.5 }, areaStyle: { color, opacity: 0.08 } }],
  }
  return <ReactECharts option={option} style={{ height, width: '100%' }} />
}
