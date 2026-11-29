import type { EChartsOption } from 'echarts'
import ReactECharts from 'echarts-for-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CurvePoint } from '../../lib/procurement'
import { rupees } from '../../lib/procurement'
import { STORY } from '../../lib/tokens'

/** The workspace accent (sky for the Water Board) as an ECharts colour, read from the `--accent` variable. */
function useAccent(ref: React.RefObject<HTMLElement>) {
  const [c, setC] = useState<string>(STORY.aqua)
  useLayoutEffect(() => {
    if (!ref.current) return
    const v = getComputedStyle(ref.current).getPropertyValue('--accent').trim()
    if (v) setC(`rgb(${v.split(/\s+/).join(',')})`)
  }, [ref])
  return c
}

/**
 * Total expected cost by fleet size: contract cost (accent) stacked with expected emergency cost (ember).
 * Vertical markers at the recommended and the current fleet; the minimum is labelled "Sweet spot".
 */
export default function CostCurve({ curve, recommended, current, sweetSpot, height = 340 }: { curve: CurvePoint[]; recommended: number; current: number; sweetSpot: CurvePoint; height?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const accent = useAccent(box)
  const option = useMemo<EChartsOption>(() => {
    const ax = { color: STORY.ink3, fontFamily: '"JetBrains Mono", monospace', fontSize: 11 }
    const xs = curve.map((p) => Math.round(p.tankers))
    const nearest = (v: number) => curve.reduce((bi, p, i) => (Math.abs(p.tankers - v) < Math.abs(curve[bi].tankers - v) ? i : bi), 0)
    const iRec = nearest(recommended)
    const iSweet = curve.reduce((bi, p, i) => (p.total < curve[bi].total ? i : bi), 0) // the minimum, by value
    const currentInRange = current >= curve[0].tankers && current <= curve[curve.length - 1].tankers
    const iCur = nearest(current)
    return {
      animationDuration: 500,
      grid: { left: 70, right: 24, top: 36, bottom: 56 },
      tooltip: {
        trigger: 'axis', backgroundColor: STORY.night2, borderColor: STORY.glassLine, textStyle: { color: STORY.ink, fontSize: 13 },
        formatter: (ps: unknown) => {
          const i = (ps as { dataIndex: number }[])[0].dataIndex
          const p = curve[i]
          return `<b>${Math.round(p.tankers).toLocaleString('en-IN')} tankers</b><br/>Contract: ${rupees(p.contractCost)}<br/>Emergency (expected): ${rupees(p.emergencyCost)}<br/><b>Total: ${rupees(p.total)}</b> · estimate`
        },
      },
      legend: { bottom: 0, left: 0, itemWidth: 14, itemHeight: 10, textStyle: { color: STORY.ink2, fontSize: 12 }, data: ['Contract cost', 'Emergency hire (expected)'] },
      xAxis: { type: 'category', data: xs, boundaryGap: false, name: 'Tankers contracted', nameLocation: 'middle', nameGap: 26, nameTextStyle: ax, axisLabel: { ...ax, interval: 'auto', hideOverlap: true, formatter: (v: string) => Number(v).toLocaleString('en-IN') }, axisLine: { lineStyle: { color: STORY.glassLine } }, axisTick: { show: false } },
      yAxis: { type: 'value', axisLabel: { ...ax, formatter: (v: number) => rupees(v).replace(' crore', ' cr').replace(' lakh', ' L') }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
      series: [
        { name: 'Contract cost', type: 'line', stack: 'c', data: curve.map((p) => Math.round(p.contractCost)), symbol: 'none', lineStyle: { width: 0 }, areaStyle: { color: accent, opacity: 0.45 }, itemStyle: { color: accent } },
        {
          name: 'Emergency hire (expected)', type: 'line', stack: 'c', data: curve.map((p) => Math.round(p.emergencyCost)), symbol: 'none', lineStyle: { color: STORY.ink2, width: 1.5 }, areaStyle: { color: STORY.ember, opacity: 0.5 }, itemStyle: { color: STORY.ember },
          markLine: {
            silent: true, symbol: 'none',
            data: [
              { xAxis: iRec, lineStyle: { color: STORY.amber, type: 'solid', width: 2 }, label: { formatter: 'Recommended', color: STORY.amber, fontSize: 11, position: 'insideStartTop' } },
              ...(currentInRange ? [{ xAxis: iCur, lineStyle: { color: STORY.ink2, type: 'dashed' as const, width: 1.5 }, label: { formatter: 'Current fleet', color: STORY.ink2, fontSize: 11, position: 'insideEndTop' as const } }] : []),
            ],
          },
          markPoint: {
            symbol: 'circle', symbolSize: 10, itemStyle: { color: STORY.ink, borderColor: STORY.night, borderWidth: 2 },
            label: { formatter: 'Sweet spot', position: 'top', color: STORY.ink, fontSize: 12, fontWeight: 600, distance: 8 },
            data: [{ name: 'Sweet spot', coord: [iSweet, Math.round(sweetSpot.total)] }],
          },
        },
      ],
    }
  }, [curve, recommended, current, sweetSpot, accent])
  return <div ref={box}><ReactECharts option={option} style={{ height }} notMerge opts={{ renderer: 'svg' }} /></div>
}
