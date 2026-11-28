import maplibregl, { type ExpressionSpecification, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CELL_BY_ID, cellsGeoJSON, pilotOutline } from '../data/city'
import type { Cell } from '../data/types'
import { ConfidenceBadge } from './ui'

export type Metric = 'pri' | 'dtw' | 'decline' | 'ci' | 'voi'

export const METRICS: Record<Metric, { label: string; unit: string; stops: [number, string][]; describe: string }> = {
  pri: { label: 'Action Priority Index', unit: '', describe: 'Where acting first protects the most people (0–100)', stops: [[0, '#f4f0e4'], [40, '#ecd28a'], [60, '#e19a45'], [75, '#c4561c'], [90, '#7f2a0b']] },
  dtw: { label: 'Depth to water (P50)', unit: ' m', describe: 'Metres below ground today; darker is deeper', stops: [[5, '#e3f1f4'], [15, '#9ccfd8'], [25, '#4f9fb0'], [35, '#1f6b80'], [50, '#0b3346']] },
  decline: { label: 'Decline rate (P50)', unit: ' m/mo', describe: 'How fast the water table is falling, trailing 30 days', stops: [[0, '#eef3e8'], [0.5, '#e7d58e'], [1, '#df8f43'], [1.5, '#b5461a']] },
  ci: { label: 'Confidence Index', unit: '', describe: 'How much data supports each hex (0–1)', stops: [[0, '#f1f1ef'], [0.3, '#c9d9dc'], [0.6, '#6fb0ba'], [0.9, '#0f6872']] },
  voi: { label: 'Value of a new monitoring well', unit: '', describe: 'PRI × (1 − CI): stressed areas with weak evidence', stops: [[0, '#f2eff7'], [20, '#cbbce6'], [40, '#8e6cc9'], [60, '#5a2f99']] },
}

const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eaf0f0' } }],
}

async function loadStyle(): Promise<StyleSpecification | string> {
  const url = 'https://tiles.openfreemap.org/styles/positron'
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 4000)
    const res = await fetch(url, { signal: ctrl.signal })
    clearTimeout(t)
    if (!res.ok) throw new Error('style')
    return url
  } catch {
    return FALLBACK_STYLE
  }
}

function hatchImage() {
  const size = 8
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.strokeStyle = 'rgba(16,35,43,0.55)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(0, size); g.lineTo(size, 0)
  g.moveTo(-2, 2); g.lineTo(2, -2)
  g.moveTo(size - 2, size + 2); g.lineTo(size + 2, size - 2)
  g.stroke()
  return g.getImageData(0, 0, size, size)
}

function colorExpr(metric: Metric): ExpressionSpecification {
  const stops = METRICS[metric].stops.flatMap(([v, c]) => [v, c])
  return ['interpolate', ['linear'], ['get', metric], ...stops] as unknown as ExpressionSpecification
}

interface Props {
  cells: Cell[]
  metric: Metric
  selected?: string | null
  onSelect?: (h3: string) => void
  view?: 'city' | 'pilot'
  className?: string
  showConfidence?: boolean
}

export default function HexMap({ cells, metric, selected, onSelect, view = 'city', className, showConfidence = true }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const [ready, setReady] = useState(false)
  const [hover, setHover] = useState<{ x: number; y: number; h3: string } | null>(null)
  const data = useMemo(() => cellsGeoJSON(cells), [cells])
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  useEffect(() => {
    let cancelled = false
    loadStyle().then((style) => {
      if (cancelled || !box.current) return
      const m = new maplibregl.Map({
        container: box.current,
        style,
        center: view === 'pilot' ? [78.362, 17.458] : [78.455, 17.415],
        zoom: view === 'pilot' ? 12.4 : 10.55,
        minZoom: 9,
        maxZoom: 15,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      })
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      m.on('load', () => {
        m.addImage('hatch', hatchImage())
        m.addSource('hex', { type: 'geojson', data })
        m.addSource('pilot', { type: 'geojson', data: pilotOutline() })
        m.addLayer({
          id: 'hex-fill', type: 'fill', source: 'hex',
          paint: { 'fill-color': colorExpr(metric), 'fill-opacity': ['match', ['get', 'band'], 'High', 0.86, 'Medium', 0.78, 0.42] },
        })
        m.addLayer({ id: 'hex-hatch', type: 'fill', source: 'hex', filter: ['in', ['get', 'band'], ['literal', ['Medium', 'Low']]], paint: { 'fill-pattern': 'hatch', 'fill-opacity': ['match', ['get', 'band'], 'Medium', 0.35, 0.18] } })
        m.addLayer({ id: 'hex-line', type: 'line', source: 'hex', paint: { 'line-color': '#ffffff', 'line-width': 0.5, 'line-opacity': 0.7 } })
        m.addLayer({ id: 'pilot-line', type: 'line', source: 'pilot', paint: { 'line-color': '#10232b', 'line-width': 1.6, 'line-dasharray': [2, 1.5], 'line-opacity': 0.55 } })
        m.addLayer({ id: 'hex-hover', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': '#10232b', 'line-width': 1.5 } })
        m.addLayer({ id: 'hex-selected', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': '#10232b', 'line-width': 3 } })
        setReady(true)
      })
      m.on('mousemove', 'hex-fill', (e) => {
        const f = e.features?.[0]
        if (!f) return
        m.getCanvas().style.cursor = 'pointer'
        const h3 = f.properties?.h3 as string
        m.setFilter('hex-hover', ['==', ['get', 'h3'], h3])
        setHover({ x: e.point.x, y: e.point.y, h3 })
      })
      m.on('mouseleave', 'hex-fill', () => {
        m.getCanvas().style.cursor = ''
        m.setFilter('hex-hover', ['==', ['get', 'h3'], ''])
        setHover(null)
      })
      m.on('click', 'hex-fill', (e) => {
        const h3 = e.features?.[0]?.properties?.h3 as string | undefined
        if (h3) onSelectRef.current?.(h3)
      })
      map.current = m
    })
    return () => {
      cancelled = true
      map.current?.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    m.setPaintProperty('hex-fill', 'fill-color', colorExpr(metric))
    const hideConf = metric === 'ci' || !showConfidence
    m.setLayoutProperty('hex-hatch', 'visibility', hideConf ? 'none' : 'visible')
    m.setPaintProperty('hex-fill', 'fill-opacity', hideConf ? 0.84 : ['match', ['get', 'band'], 'High', 0.86, 'Medium', 0.78, 0.42])
  }, [metric, ready, showConfidence])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    ;(m.getSource('hex') as maplibregl.GeoJSONSource).setData(data)
  }, [data, ready])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    m.setFilter('hex-selected', ['==', ['get', 'h3'], selected ?? ''])
    if (selected) {
      const c = CELL_BY_ID.get(selected)
      if (c && !m.getBounds().contains([c.lng, c.lat])) m.easeTo({ center: [c.lng, c.lat], duration: 600 })
    }
  }, [selected, ready])

  const hc = hover ? CELL_BY_ID.get(hover.h3) : null
  return (
    <div className={`relative overflow-hidden rounded-xl border border-paper-line bg-[#eaf0f0] ${className ?? 'h-[520px]'}`}>
      <div ref={box} className="absolute inset-0" aria-label="Map of Hyderabad hexagons" />
      {!ready && <div className="absolute inset-0 grid place-items-center text-xs text-ink-mute">Loading map…</div>}
      {hc && hover && (
        <div className="pointer-events-none absolute z-10 w-56 rounded-lg border border-paper-line bg-white/95 p-3 text-xs shadow-lg backdrop-blur" style={{ left: Math.min(hover.x + 14, (box.current?.clientWidth ?? 400) - 236), top: Math.max(hover.y - 10, 8) }}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink">{hc.locality}</span>
            <ConfidenceBadge band={hc.ci_band} short />
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
            <dt className="text-ink-mute">Priority</dt><dd className="text-right font-mono">{hc.pri} · #{hc.rank_p50}</dd>
            <dt className="text-ink-mute">Depth to water</dt><dd className="text-right font-mono">{hc.dtw_p10}–{hc.dtw_p90} m</dd>
            <dt className="text-ink-mute">Falling</dt><dd className="text-right font-mono">{hc.decline_p50} m/mo</dd>
            <dt className="text-ink-mute">Nearest data</dt><dd className="text-right font-mono">{hc.nearest_obs_km} km</dd>
          </dl>
          {hc.ci_band === 'Low' && <p className="mt-2 text-[11px] text-ink-mute">Limited local data: treat as a range.</p>}
        </div>
      )}
    </div>
  )
}

export function MapLegend({ metric, showConfidence = true }: { metric: Metric; showConfidence?: boolean }) {
  const m = METRICS[metric]
  const stops = m.stops
  const grad = `linear-gradient(90deg, ${stops.map(([, c]) => c).join(', ')})`
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3 text-xs">
      <div className="min-w-[200px] flex-1">
        <p className="font-medium text-ink">{m.label}</p>
        <p className="text-[11px] text-ink-mute">{m.describe}</p>
        <div className="mt-1.5 h-2.5 rounded-full" style={{ background: grad }} />
        <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-mute">
          <span>{stops[0][0]}{m.unit}</span><span>{stops[stops.length - 1][0]}{m.unit}+</span>
        </div>
      </div>
      {showConfidence && metric !== 'ci' && (
        <div>
          <p className="mb-1.5 font-medium text-ink">Confidence</p>
          <div className="flex gap-3 text-[11px] text-ink-soft">
            <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm bg-[#c4561c]" />High</span>
            <span className="flex items-center gap-1.5"><span className="hatch h-3 w-4 rounded-sm bg-[#c4561c]/80" />Medium</span>
            <span className="flex items-center gap-1.5"><span className="hatch h-3 w-4 rounded-sm bg-[#c4561c]/35" />Low</span>
          </div>
        </div>
      )}
      <div className="flex items-center gap-1.5 text-[11px] text-ink-soft">
        <span className="h-0 w-5 border-t-2 border-dashed border-ink/60" /> Pilot cluster (full data)
      </div>
    </div>
  )
}
