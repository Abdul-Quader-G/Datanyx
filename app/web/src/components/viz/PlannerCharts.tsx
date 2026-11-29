import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import { useMemo } from 'react'
import type { Cell, Station } from '../../data/types'
import { CI_CUT, PRI_CUT, quadrantOf, type Cluster, type Quadrant, type RainMonth } from '../../lib/planning'
import { useChartTheme } from '../charts'

/*
 * Charts for the Urban Planners workspace. All share the app's chart theme (charts.tsx) so light/dark and the
 * palette stay consistent. Depth axes point down (deeper = lower), like a borehole log.
 */

const monthShort = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' })
const title = (s: string) => s.toLowerCase().replace(/(^|[\s.])\w/g, (c) => c.toUpperCase())

/** IMD 2026: actual vs normal rain per district and month. Partial months (fewer days reported) are hatched. */
export function RainBars({ months, height = 300 }: { months: RainMonth[]; height?: number }) {
  const { C, AX, GRID, TIP } = useChartTheme()
  const option = useMemo<EChartsOption>(() => {
    const ms = [...new Set(months.map((m) => m.month))].sort()
    const ds = [...new Set(months.map((m) => m.district))]
    const cats = ds.flatMap((d) => ms.map((m) => `${title(d)}|${m}`))
    const row = (k: string) => { const [d, m] = k.split('|'); return months.find((x) => title(x.district) === d && x.month === m) }
    const hatch = { image: undefined, decal: { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [3, 3], rotation: -Math.PI / 4, color: 'rgba(255,255,255,0.35)' } }
    return {
      animationDuration: 500,
      grid: { left: 48, right: 12, top: 30, bottom: 56 },
      legend: { top: 0, right: 0, textStyle: AX, itemWidth: 12, itemHeight: 8, data: ['Normal', 'Actual'] },
      tooltip: {
        ...TIP, trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (ps: unknown) => {
          const r = row(cats[(ps as { dataIndex: number }[])[0].dataIndex])
          if (!r) return ''
          return `<b>${title(r.district)} · ${monthShort(r.month)} 2026</b><br/>Actual ${r.actual_mm} mm · normal ${r.normal_mm} mm<br/>${r.departure_pct <= -95 ? '<b>Almost no rain</b> vs normal' : `<b>${Math.round(r.departure_pct)}%</b> vs normal`}${r.partial_month ? `<br/>Partial month: ${r.days} days reported` : ''}`
        },
      },
      xAxis: {
        type: 'category', data: cats, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } },
        axisLabel: { ...AX, fontSize: 11, interval: 0, formatter: (v: string) => { const [d, m] = v.split('|'); return m === ms[0] ? `${monthShort(m)}\n${d}` : monthShort(m) } },
      },
      yAxis: { type: 'value', name: 'mm', nameTextStyle: { ...AX, align: 'right' }, axisLabel: AX, splitLine: GRID },
      series: [
        { name: 'Normal', type: 'bar', barGap: '-100%', barWidth: '62%', data: cats.map((k) => row(k)?.normal_mm ?? 0), itemStyle: { color: 'transparent', borderColor: C.muted, borderType: 'dashed', borderWidth: 1, borderRadius: [3, 3, 0, 0] }, z: 1 },
        {
          name: 'Actual', type: 'bar', barWidth: '62%', z: 2, itemStyle: { color: C.forest },
          data: cats.map((k) => { const r = row(k); return { value: r?.actual_mm ?? 0, itemStyle: { color: C.forest, borderRadius: [3, 3, 0, 0], ...(r?.partial_month ? hatch : {}) } } }),
        },
      ],
    } as EChartsOption
  }, [months, C, AX, GRID, TIP])
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** DWLR stations on a lat/lon scatter, coloured by year-on-year change (deeper = amber) or by cluster. */
export function StationMap({ stations, colorBy, clusters, height = 360 }: { stations: Station[]; colorBy: 'change' | 'cluster'; clusters: Cluster[]; height?: number }) {
  const { C, AX, GRID, TIP } = useChartTheme()
  const palette = [C.forest, C.amber, C.coral, C.sage, C.teal]
  const option = useMemo<EChartsOption>(() => {
    const pts = stations.filter((s) => (colorBy === 'change' ? s.yoy_change_m != null : s.cluster != null))
    // Colour scale spans the 10th–90th percentile of |change| so a few extreme stations don't wash everything out
    const abs = pts.map((s) => Math.abs(s.yoy_change_m ?? 0)).sort((a, b) => a - b)
    const ext = Math.max(1, Math.round(abs[Math.floor(abs.length * 0.9)] ?? 1))
    const lims = (k: 'lat' | 'lng') => { const v = stations.map((s) => s[k]); return [Math.min(...v) - 0.02, Math.max(...v) + 0.02] }
    const [x0, x1] = lims('lng'), [y0, y1] = lims('lat')
    const tip = (s: Station) => `<b>${s.name}</b><br/>${s.yoy_change_m != null ? `${s.yoy_change_m > 0 ? '+' : ''}${s.yoy_change_m.toFixed(1)} m vs a year earlier<br/>` : ''}median depth ${s.median_depth_m.toFixed(1)} m${s.cluster != null ? `<br/>${clusters[s.cluster]?.name ?? ''}` : ''}`
    const base = { type: 'scatter' as const, symbolSize: 11, itemStyle: { borderColor: 'rgba(0,0,0,0.25)', borderWidth: 1 } }
    const series = colorBy === 'change'
      ? [{ ...base, name: 'Stations', data: pts.map((s) => ({ value: [s.lng, s.lat, s.yoy_change_m!], s })) }]
      : clusters.map((c, i) => ({ ...base, name: `${c.name} (${c.n_stations})`, itemStyle: { ...base.itemStyle, color: palette[i % palette.length] }, data: pts.filter((s) => s.cluster === c.id).map((s) => ({ value: [s.lng, s.lat], s })) }))
    return {
      animationDuration: 400,
      grid: { left: 56, right: colorBy === 'change' ? 70 : 12, top: colorBy === 'cluster' ? 34 : 12, bottom: 36 },
      tooltip: { ...TIP, trigger: 'item', formatter: (p: unknown) => tip((p as { data: { s: Station } }).data.s) },
      legend: colorBy === 'cluster' ? { top: 0, left: 0, textStyle: AX, itemWidth: 10, itemHeight: 10 } : undefined,
      visualMap: colorBy === 'change' ? {
        type: 'continuous', dimension: 2, min: -ext, max: ext, right: 0, top: 'middle', itemHeight: 180, itemWidth: 10, calculable: false,
        text: [`≥ +${ext} m deeper`, `≤ −${ext} m shallower`], textStyle: AX, inRange: { color: [C.forest, C.sage, C.coral] },
      } : undefined,
      xAxis: { type: 'value', min: x0, max: x1, name: 'Longitude', nameLocation: 'middle', nameGap: 24, nameTextStyle: AX, axisLabel: { ...AX, formatter: (v: number) => v.toFixed(2) }, splitLine: GRID },
      yAxis: { type: 'value', min: y0, max: y1, name: 'Latitude', nameLocation: 'middle', nameGap: 44, nameTextStyle: AX, axisLabel: { ...AX, formatter: (v: number) => v.toFixed(2) }, splitLine: GRID },
      series,
    } as EChartsOption
  }, [stations, colorBy, clusters, C, AX, GRID, TIP]) // eslint-disable-line react-hooks/exhaustive-deps
  return <ReactECharts option={option} style={{ height }} notMerge />
}

/** One small chart per cluster: the typical depth through the year relative to the station mean. */
export function ClusterProfile({ c, i, height = 150 }: { c: Cluster; i: number; height?: number }) {
  const { C, AX, GRID, TIP } = useChartTheme()
  const color = [C.forest, C.amber, C.coral, C.sage, C.teal][i % 5]
  const option: EChartsOption = {
    animationDuration: 400,
    grid: { left: 40, right: 8, top: 8, bottom: 22 },
    tooltip: { ...TIP, trigger: 'axis', valueFormatter: (v) => `${(+(v as number)).toFixed(1)} m vs mean` },
    xAxis: { type: 'category', data: c.months, boundaryGap: false, axisLabel: { ...AX, fontSize: 11, interval: 2 }, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    yAxis: { type: 'value', inverse: true, axisLabel: { ...AX, fontSize: 11, formatter: (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)}` }, splitLine: GRID },
    series: [{ type: 'line', data: c.profile, smooth: 0.3, symbol: 'none', lineStyle: { color, width: 2 }, areaStyle: { color, opacity: 0.12 } }],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

const QCOL = (C: ReturnType<typeof useChartTheme>['C']): Record<Quadrant, string> => ({ 'Act now': C.coral, 'Measure first': C.amber, Watch: C.sage, 'Low concern': C.forest })

/** Priority against confidence for every hex. Split lines at PRI 60 and CI 0.5. */
export function QuadrantScatter({ cells, height = 360, onSelect }: { cells: Cell[]; height?: number; onSelect?: (h3: string) => void }) {
  const { C, AX, GRID, TIP, LABEL } = useChartTheme()
  const option = useMemo<EChartsOption>(() => {
    const col = QCOL(C)
    const qs: Quadrant[] = ['Act now', 'Measure first', 'Watch', 'Low concern']
    return {
      animationDuration: 400,
      grid: { left: 52, right: 16, top: 30, bottom: 40 },
      legend: { top: 0, left: 0, textStyle: AX, itemWidth: 10, itemHeight: 10 },
      tooltip: { ...TIP, trigger: 'item', formatter: (p: unknown) => { const c = (p as { data: { c: Cell } }).data.c; return `<b>${c.locality}</b> · ${c.division}<br/>Priority ${c.pri} · confidence ${c.ci.toFixed(2)}<br/>${quadrantOf(c)}` } },
      xAxis: { type: 'value', min: 0, max: 1, name: 'Confidence Index', nameLocation: 'middle', nameGap: 26, nameTextStyle: AX, axisLabel: AX, splitLine: GRID },
      yAxis: { type: 'value', min: 0, max: 100, name: 'Priority (PRI)', nameLocation: 'middle', nameGap: 36, nameTextStyle: AX, axisLabel: AX, splitLine: GRID },
      series: qs.map((q, i) => ({
        type: 'scatter', name: q, symbolSize: 6, itemStyle: { color: col[q], opacity: 0.8 },
        data: cells.filter((c) => quadrantOf(c) === q).map((c) => ({ value: [c.ci, c.pri], c })),
        markLine: i === 0 ? { silent: true, symbol: 'none', lineStyle: { color: C.muted, type: 'dashed' }, label: { ...LABEL(C.muted), fontSize: 11 }, data: [{ xAxis: CI_CUT, label: { formatter: `CI ${CI_CUT}` } }, { yAxis: PRI_CUT, label: { formatter: `PRI ${PRI_CUT}` } }] } : undefined,
      })),
    } as EChartsOption
  }, [cells, C, AX, GRID, TIP, LABEL])
  return <ReactECharts option={option} style={{ height }} notMerge onEvents={onSelect ? { click: (p: { data?: { c?: Cell } }) => p.data?.c && onSelect(p.data.c.h3) } : undefined} />
}
export const quadrantColor = QCOL

/** Stations reporting per month, by source. */
export function CoverageChart({ rows, height = 240 }: { rows: { month: string; CGWB_manual: number; DWLR_telemetry: number; stations_in_core_grid: number }[]; height?: number }) {
  const { C, AX, GRID, TIP } = useChartTheme()
  const option: EChartsOption = {
    animationDuration: 400,
    grid: { left: 40, right: 12, top: 30, bottom: 28 },
    legend: { top: 0, right: 0, textStyle: AX, itemWidth: 12, itemHeight: 8 },
    tooltip: { ...TIP, trigger: 'axis' },
    xAxis: { type: 'category', data: rows.map((r) => r.month), axisLabel: { ...AX, interval: 11, formatter: (v: string) => v.slice(0, 4) }, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    yAxis: { type: 'value', name: 'Stations', nameTextStyle: { ...AX, align: 'left' }, axisLabel: AX, splitLine: GRID },
    series: [
      { name: 'DWLR telemetry', type: 'line', data: rows.map((r) => r.DWLR_telemetry), symbol: 'none', lineStyle: { color: C.forest, width: 2 }, itemStyle: { color: C.forest } },
      { name: 'Manual wells', type: 'line', data: rows.map((r) => r.CGWB_manual), symbol: 'none', lineStyle: { color: C.amber, width: 2 }, itemStyle: { color: C.amber } },
      { name: 'In the model grid', type: 'line', data: rows.map((r) => r.stations_in_core_grid), symbol: 'none', lineStyle: { color: C.muted, width: 1.5, type: 'dashed' }, itemStyle: { color: C.muted } },
    ],
  }
  return <ReactECharts option={option} style={{ height }} notMerge />
}

const FEATURE_LABEL: Record<string, string> = {
  seasonal_step: 'Typical change for this month',
  lag1: 'Last month’s level', lag2: 'Level two months ago', lag3: 'Level three months ago', lag12: 'Level a year ago',
  station_slope: 'Station’s long-term trend', months_since_first: 'Months since first reading', station_mean: 'Station mean depth',
  month_sin: 'Time of year (sine)', month_cos: 'Time of year (cosine)', monsoon_ratio: 'Monsoon rain vs normal', lat: 'Latitude', lon: 'Longitude',
}
export const featureLabel = (f: string) => FEATURE_LABEL[f] ?? f.replace(/_/g, ' ')

/** Permutation importance: how much the ML model's error grows when one input is shuffled. */
export function ImportanceBars({ items, height }: { items: { feature: string; importance: number }[]; height?: number }) {
  const { C, AX, GRID, TIP } = useChartTheme()
  const rows = [...items].sort((a, b) => a.importance - b.importance)
  const option: EChartsOption = {
    animationDuration: 400,
    grid: { left: 190, right: 40, top: 8, bottom: 28 },
    tooltip: { ...TIP, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => `+${(+(v as number)).toFixed(2)} m error when shuffled` },
    xAxis: { type: 'value', name: 'm of added error', nameLocation: 'middle', nameGap: 22, nameTextStyle: AX, axisLabel: AX, splitLine: GRID },
    yAxis: { type: 'category', data: rows.map((r) => featureLabel(r.feature)), axisLabel: AX, axisTick: { show: false }, axisLine: { lineStyle: { color: C.line } } },
    series: [{ type: 'bar', data: rows.map((r) => Math.max(0, r.importance)), barWidth: '58%', itemStyle: { color: C.forest, borderRadius: [0, 3, 3, 0] }, label: { show: true, position: 'right', ...AX, fontSize: 11, formatter: (p) => (+(p.value as number)).toFixed(2) } }],
  }
  return <ReactECharts option={option} style={{ height: height ?? Math.max(200, rows.length * 26 + 40) }} notMerge />
}
