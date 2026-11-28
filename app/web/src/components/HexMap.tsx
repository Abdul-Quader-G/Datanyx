import clsx from 'clsx'
import maplibregl, { type ExpressionSpecification, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { ChevronDown, Layers } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CELL_BY_ID, OBS_WELLS, cellsGeoJSON, pilotOutline } from '../data/city'
import type { Cell } from '../data/types'
import type { Area } from '../lib/store'
import { ConfidenceBadge, Skeleton } from './ui'

export type Metric = 'pri' | 'dtw' | 'decline' | 'ci' | 'voi'

export const METRICS: Record<Metric, { label: string; short: string; unit: string; stops: [number, string][]; describe: string; low: string; high: string }> = {
  pri: { label: 'Action Priority Index', short: 'Priority', unit: '', describe: 'Where acting first protects the most people', low: 'Lower priority', high: 'Act first', stops: [[0, '#EEF2EA'], [35, '#D8DFB9'], [55, '#E6C27E'], [70, '#D88B5A'], [85, '#B24F3B']] },
  dtw: { label: 'Depth to water', short: 'Depth', unit: ' m', describe: 'Metres below ground today (median)', low: 'Shallow', high: 'Deep', stops: [[4, '#EAF3F1'], [12, '#B5D7D0'], [20, '#6DABA4'], [30, '#347A61'], [40, '#174D3A']] },
  decline: { label: 'Decline rate', short: 'Decline', unit: ' m/mo', describe: 'How fast the water table is falling, last 30 days', low: 'Stable', high: 'Falling fast', stops: [[0, '#EEF2EA'], [0.4, '#E3DBA6'], [0.8, '#DDA163'], [1.3, '#B85A40']] },
  ci: { label: 'Confidence Index', short: 'Confidence', unit: '', describe: 'How much recent, nearby data supports each hex', low: 'Little data', high: 'Well observed', stops: [[0, '#F2F4F0'], [0.3, '#CFDCD1'], [0.6, '#84B3A0'], [0.9, '#174D3A']] },
  voi: { label: 'Value of a new monitoring well', short: 'Evidence gap', unit: '', describe: 'Priority × (1 − confidence): stressed areas with weak evidence', low: 'Well covered', high: 'Monitor here', stops: [[0, '#F2F0F5'], [20, '#D3CAE2'], [40, '#9887BF'], [60, '#5E4B92']] },
}

const FALLBACK_STYLE: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#EEF2EE' } }] }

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
  const s = 8
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.strokeStyle = 'rgba(37,58,56,0.55)'
  g.lineWidth = 1.1
  g.beginPath()
  g.moveTo(0, s); g.lineTo(s, 0)
  g.moveTo(-2, 2); g.lineTo(2, -2)
  g.moveTo(s - 2, s + 2); g.lineTo(s + 2, s - 2)
  g.stroke()
  return g.getImageData(0, 0, s, s)
}

const colorExpr = (m: Metric) => ['interpolate', ['linear'], ['get', m], ...METRICS[m].stops.flat()] as unknown as ExpressionSpecification
const CONF_OPACITY = ['match', ['get', 'band'], 'High', 0.9, 'Medium', 0.82, 0.38] as unknown as ExpressionSpecification

const VIEWS: Record<Area, { center: [number, number]; zoom: number }> = {
  city: { center: [78.425, 17.42], zoom: 10.6 },
  pilot: { center: [78.362, 17.455], zoom: 12.5 },
}

interface Props {
  cells: Cell[]
  metric: Metric
  onMetricChange?: (m: Metric) => void
  metricOptions?: Metric[]
  selected?: string | null
  onSelect?: (h3: string) => void
  area?: Area
  className?: string
  showConfidence?: boolean
  showWells?: boolean
  legend?: boolean
}

export default function HexMap({ cells, metric, onMetricChange, metricOptions = ['pri', 'dtw', 'decline', 'ci'], selected, onSelect, area = 'city', className, showConfidence = true, showWells = true, legend = true }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const [ready, setReady] = useState(false)
  const [hover, setHover] = useState<{ x: number; y: number; h3?: string; well?: string } | null>(null)
  const [layersOpen, setLayersOpen] = useState(false)
  const data = useMemo(() => cellsGeoJSON(cells), [cells])
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  useEffect(() => {
    let cancelled = false
    loadStyle().then((style) => {
      if (cancelled || !box.current) return
      const v = VIEWS[area]
      const m = new maplibregl.Map({
        container: box.current, style, center: v.center, zoom: v.zoom, minZoom: 9, maxZoom: 15.5,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
      })
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      // Add layers as soon as the style is parsed; 'load' would also wait for every basemap tile.
      m.once('style.load', () => {
        if (m.getSource('hex')) return
        m.addImage('hatch', hatchImage())
        m.addSource('hex', { type: 'geojson', data })
        m.addSource('pilot', { type: 'geojson', data: pilotOutline() })
        m.addSource('wells', { type: 'geojson', data: { type: 'FeatureCollection', features: OBS_WELLS.map((w) => ({ type: 'Feature', properties: { id: w.id, kind: w.kind }, geometry: { type: 'Point', coordinates: [w.lng, w.lat] } })) } })
        m.addLayer({ id: 'hex-fill', type: 'fill', source: 'hex', paint: { 'fill-color': colorExpr(metric), 'fill-opacity': CONF_OPACITY } })
        // Spec §8.1: Medium = hatched, Low = faded (fill opacity), High = solid.
        m.addLayer({ id: 'hex-hatch', type: 'fill', source: 'hex', filter: ['==', ['get', 'band'], 'Medium'], paint: { 'fill-pattern': 'hatch', 'fill-opacity': 0.32 } })
        m.addLayer({ id: 'hex-line', type: 'line', source: 'hex', paint: { 'line-color': '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.4, 13, 1.2], 'line-opacity': 0.8 } })
        m.addLayer({ id: 'pilot-line', type: 'line', source: 'pilot', paint: { 'line-color': '#174D3A', 'line-width': 1.8, 'line-dasharray': [2.2, 1.6], 'line-opacity': 0.75 } })
        m.addLayer({ id: 'hex-hover', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': '#253A38', 'line-width': 1.6 } })
        m.addLayer({ id: 'hex-selected-glow', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': '#FFFFFF', 'line-width': 7, 'line-opacity': 0.9, 'line-blur': 1 } })
        m.addLayer({ id: 'hex-selected', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': '#174D3A', 'line-width': 3 } })
        m.addLayer({ id: 'wells', type: 'circle', source: 'wells', paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4.5, 14, 8],
          'circle-color': ['match', ['get', 'kind'], 'DWLR', '#174D3A', 'Sensor kit', '#347A61', '#FFFFFF'],
          'circle-stroke-color': ['match', ['get', 'kind'], 'Periodic', '#174D3A', '#FFFFFF'], 'circle-stroke-width': 2,
        } })
        setReady(true)
      })
      m.on('mousemove', 'hex-fill', (e) => {
        const h3 = e.features?.[0]?.properties?.h3 as string | undefined
        if (!h3) return
        m.getCanvas().style.cursor = 'pointer'
        m.setFilter('hex-hover', ['==', ['get', 'h3'], h3])
        setHover((prev) => (prev?.well ? prev : { x: e.point.x, y: e.point.y, h3 }))
      })
      m.on('mouseleave', 'hex-fill', () => { m.getCanvas().style.cursor = ''; m.setFilter('hex-hover', ['==', ['get', 'h3'], '']); setHover(null) })
      m.on('mousemove', 'wells', (e) => { const id = e.features?.[0]?.properties?.id as string; setHover({ x: e.point.x, y: e.point.y, well: id }) })
      m.on('mouseleave', 'wells', () => setHover(null))
      m.on('click', 'hex-fill', (e) => { const h3 = e.features?.[0]?.properties?.h3 as string | undefined; if (h3) onSelectRef.current?.(h3) })
      map.current = m
    })
    return () => { cancelled = true; map.current?.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    m.setPaintProperty('hex-fill', 'fill-color', colorExpr(metric))
    const hideConf = metric === 'ci' || !showConfidence
    m.setLayoutProperty('hex-hatch', 'visibility', hideConf ? 'none' : 'visible')
    m.setPaintProperty('hex-fill', 'fill-opacity', hideConf ? 0.86 : CONF_OPACITY)
  }, [metric, ready, showConfidence])

  useEffect(() => { if (ready && map.current) map.current.setLayoutProperty('wells', 'visibility', showWells ? 'visible' : 'none') }, [showWells, ready])
  useEffect(() => { if (ready && map.current) (map.current.getSource('hex') as maplibregl.GeoJSONSource).setData(data) }, [data, ready])
  useEffect(() => { if (ready && map.current) map.current.flyTo({ ...VIEWS[area], duration: 900, essential: true }) }, [area, ready])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    const f = ['==', ['get', 'h3'], selected ?? ''] as ExpressionSpecification
    m.setFilter('hex-selected', f)
    m.setFilter('hex-selected-glow', f)
    if (selected) {
      const c = CELL_BY_ID.get(selected)
      if (c && !m.getBounds().contains([c.lng, c.lat])) m.easeTo({ center: [c.lng, c.lat], duration: 700 })
    }
  }, [selected, ready])

  const hc = hover?.h3 ? CELL_BY_ID.get(hover.h3) : null
  const hw = hover?.well ? OBS_WELLS.find((w) => w.id === hover.well) : null
  const boxW = box.current?.clientWidth ?? 600
  return (
    <div className={clsx('relative overflow-hidden rounded-card border border-line bg-[#EEF2EE]', className ?? 'h-[560px]')}>
      <div ref={box} className="absolute inset-0" role="region" aria-label="Interactive map of Hyderabad groundwater hexagons" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-canvas">
          <div className="w-64 space-y-3 text-center"><Skeleton className="mx-auto h-24 w-24 rounded-2xl" /><p className="text-sm text-muted">Loading the groundwater map…</p></div>
        </div>
      )}

      {onMetricChange && ready && (
        <div className="absolute left-3 top-3 z-10">
          <button onClick={() => setLayersOpen(!layersOpen)} aria-expanded={layersOpen} className="flex items-center gap-2.5 rounded-ctl border border-line bg-surface/95 px-3 py-2 text-sm font-medium text-slate shadow-lift backdrop-blur hover:border-emerald/40">
            <Layers size={16} className="text-emerald" />
            <span className="h-3 w-5 rounded-sm" style={{ background: `linear-gradient(90deg, ${METRICS[metric].stops.map((s) => s[1]).join(',')})` }} aria-hidden />
            {METRICS[metric].short}
            <ChevronDown size={15} className={clsx('text-muted transition-transform', layersOpen && 'rotate-180')} />
          </button>
          {layersOpen && (
            <div className="mt-1.5 w-[250px] animate-scaleIn rounded-card border border-line bg-surface p-1.5 shadow-pop">
              {metricOptions.map((k) => (
                <button key={k} onClick={() => { onMetricChange(k); setLayersOpen(false) }} aria-pressed={metric === k} className={clsx('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors', metric === k ? 'bg-emerald-50 font-semibold text-forest' : 'text-slate-2 hover:bg-canvas')}>
                  <span className="h-3 w-5 shrink-0 rounded-sm" style={{ background: `linear-gradient(90deg, ${METRICS[k].stops.map((s) => s[1]).join(',')})` }} aria-hidden />
                  {METRICS[k].label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {legend && ready && (
        <div className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-24px)] rounded-card border border-line bg-surface/95 px-4 py-3 shadow-lift backdrop-blur">
          <MapLegend metric={metric} showConfidence={showConfidence} showWells={showWells} />
        </div>
      )}

      {(hc || hw) && hover && (
        <div className="pointer-events-none absolute z-20 w-64 animate-fadeIn rounded-card border border-line bg-surface p-3.5 shadow-pop" style={{ left: Math.min(hover.x + 16, boxW - 272), top: Math.max(hover.y - 12, 8) }}>
          {hc && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-md font-semibold text-slate">{hc.locality}</span>
                <ConfidenceBadge band={hc.ci_band} short />
              </div>
              <dl className="mt-2.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
                <dt className="text-muted">Priority</dt><dd className="num text-right font-medium text-slate">{hc.pri} · rank {hc.rank_p50}</dd>
                <dt className="text-muted">Depth (P5–P95)</dt><dd className="num text-right font-medium text-slate">{hc.dtw_p05}–{hc.dtw_p95} m</dd>
                <dt className="text-muted">Falling</dt><dd className="num text-right font-medium text-slate">{hc.decline_p50} m/mo</dd>
              </dl>
              <p className="mt-2 text-xs text-muted">Click for details</p>
            </>
          )}
          {hw && (
            <>
              <p className="text-md font-semibold text-slate">{hw.id}</p>
              <p className="text-sm text-muted">{hw.kind === 'DWLR' ? 'Digital water-level recorder' : hw.kind === 'Sensor kit' ? 'Low-cost sensor kit in a community well' : 'Periodic observation well (CGWB)'}</p>
              <p className="mt-1.5 text-xs text-muted">Synthetic in this demo</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function MapLegend({ metric, showConfidence = true, showWells = true }: { metric: Metric; showConfidence?: boolean; showWells?: boolean }) {
  const m = METRICS[metric]
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div className="w-[200px]">
        <p className="text-sm font-semibold text-slate">{m.label}</p>
        <div className="mt-2 h-2.5 rounded-full" style={{ background: `linear-gradient(90deg, ${m.stops.map(([, c]) => c).join(', ')})` }} />
        <div className="mt-1 flex justify-between text-xs text-muted"><span>{m.low}</span><span>{m.high}</span></div>
      </div>
      {showConfidence && metric !== 'ci' && (
        <div>
          <p className="mb-1.5 text-sm font-semibold text-slate">Confidence</p>
          <div className="flex gap-3 text-xs text-slate-2">
            <span className="flex items-center gap-1.5"><span className="h-3.5 w-4 rounded-[3px] bg-[#D88B5A]" />High</span>
            <span className="flex items-center gap-1.5"><span className="hatch h-3.5 w-4 rounded-[3px] bg-[#D88B5A]/80" />Medium</span>
            <span className="flex items-center gap-1.5"><span className="h-3.5 w-4 rounded-[3px] bg-[#D88B5A]/35" />Low (faded)</span>
          </div>
        </div>
      )}
      <div className="space-y-1 text-xs text-slate-2">
        <span className="flex items-center gap-2"><span className="h-0 w-5 border-t-2 border-dashed border-forest" />Pilot cluster</span>
        {showWells && <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-forest ring-1 ring-forest/30" />Monitoring well</span>}
      </div>
    </div>
  )
}
