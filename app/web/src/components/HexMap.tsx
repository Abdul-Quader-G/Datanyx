import maplibregl, { type ExpressionSpecification } from 'maplibre-gl'
import { Crosshair } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CELL_BY_ID, OBS_WELLS, cellsGeoJSON, pilotOutline } from '../data/city'
import type { Cell } from '../data/types'
import type { Area } from '../lib/store'
import { useDark } from '../lib/theme'
import { STORY } from '../lib/tokens'
import { canHover, createBaseMap, moveCamera, zoomBy } from './map/base'
import { BarDivider, BottomLeft, DetailSheet, GlassBar, LegendCard, LegendRamp, LegendRow, MapFrame, MapTooltip, Pill, RoundButton, TopRight, ZoomPill, type TooltipHandle } from './map/chrome'
import { RESIDENT_RAMPS, type HexMetric } from './map/palettes'

export { loadStyle } from './map/base'

export type Metric = HexMetric

export const METRICS: Record<Metric, { label: string; short: string; unit: string; stops: [number, string][]; describe: string; low: string; high: string }> = {
  pri: { label: 'Action Priority Index', short: 'Priority', unit: '', describe: 'Where acting first protects the most people', low: 'Lower priority', high: 'Act first', stops: RESIDENT_RAMPS.pri },
  dtw: { label: 'Depth to water', short: 'Depth', unit: ' m', describe: 'Metres below ground today (median)', low: 'Shallow', high: 'Deep', stops: RESIDENT_RAMPS.dtw },
  decline: { label: 'Decline rate', short: 'Decline', unit: ' m/mo', describe: 'How fast the water table is falling, last 30 days', low: 'Stable', high: 'Falling fast', stops: RESIDENT_RAMPS.decline },
  ci: { label: 'Confidence Index', short: 'Confidence', unit: '', describe: 'How much recent, nearby data supports each hex', low: 'Little data', high: 'Well observed', stops: RESIDENT_RAMPS.ci },
  voi: { label: 'Value of a new monitoring well', short: 'Evidence gap', unit: '', describe: 'Priority × (1 − confidence): stressed areas with weak evidence', low: 'Well covered', high: 'Monitor here', stops: RESIDENT_RAMPS.voi },
}

/** Three tick labels for a metric's legend: first, middle and last stop, with the unit on the last. */
export function metricTicks(m: Metric): [string, string, string] {
  const s = METRICS[m].stops
  const f = (v: number) => (m === 'ci' || m === 'decline' ? String(v) : String(Math.round(v)))
  return [f(s[0][0]), f(s[Math.floor(s.length / 2)][0]), `${f(s[s.length - 1][0])}${METRICS[m].unit}`]
}

/** The tooltip's value line (+ range) for a hex under the current metric. */
export function hexValue(c: Cell, m: Metric): [string, string?] {
  switch (m) {
    case 'pri': return [`Priority ${c.pri} · rank ${c.rank_p50}`, `likely rank ${c.rank_p10}–${c.rank_p90}`]
    case 'dtw': return [`Depth ${c.dtw_p50} m (median)`, `P5–P95 ${c.dtw_p05}–${c.dtw_p95} m`]
    case 'decline': return [`Falling ${c.decline_p50} m/month`, `range ${c.decline_p10}–${c.decline_p90}`]
    case 'ci': return [`Confidence ${c.ci.toFixed(2)} · ${c.ci_band}`]
    case 'voi': return [`Value of a new well ${c.voi}`, `priority ${c.pri} · confidence ${c.ci.toFixed(2)}`]
  }
}

function hatchImage(dark: boolean) {
  const s = 8
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.strokeStyle = dark ? 'rgba(255,255,255,0.5)' : 'rgba(37,58,56,0.55)'
  g.lineWidth = 1.1
  g.beginPath()
  g.moveTo(0, s); g.lineTo(s, 0)
  g.moveTo(-2, 2); g.lineTo(2, -2)
  g.moveTo(s - 2, s + 2); g.lineTo(s + 2, s - 2)
  g.stroke()
  return g.getImageData(0, 0, s, s)
}

const colorExpr = (m: Metric) => ['interpolate', ['linear'], ['get', m], ...METRICS[m].stops.flat()] as unknown as ExpressionSpecification
// Same hex colours on both basemaps; on dark only the opacity drops a little so the light ramps don't glare.
const confOpacity = (dark: boolean) => (dark
  ? ['match', ['get', 'band'], 'High', 0.7, 'Medium', 0.58, 0.26]
  : ['match', ['get', 'band'], 'High', 0.9, 'Medium', 0.82, 0.38]) as unknown as ExpressionSpecification

export const VIEWS: Record<Area, { center: [number, number]; zoom: number }> = {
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
  /** Shows the City / Western pilot pill in the top-left bar */
  onAreaChange?: (a: Area) => void
  className?: string
  showConfidence?: boolean
  showWells?: boolean
  legend?: boolean
  /** Freshness line under the legend (full map pages) */
  fresh?: boolean
  /** Open centred here instead of the area view (e.g. a resident's own hex), with a "My area" button to fly back. */
  focus?: { lng: number; lat: number; zoom: number }
  /** Details sheet content; the sheet is open while this is set */
  panel?: ReactNode
  panelLabel?: string
  onPanelClose?: () => void
}

/**
 * The hex map (Residents' language, also used for page previews): the original hex ramps and confidence
 * treatment, with glass controls floating on the map, a crossfading legend, a cursor tooltip and a details sheet.
 */
export default function HexMap({ cells, metric, onMetricChange, metricOptions = ['pri', 'dtw', 'decline', 'ci'], selected, onSelect, area = 'city', onAreaChange, className, showConfidence = true, showWells = true, legend = true, fresh = false, focus, panel, panelLabel = 'Hex details', onPanelClose }: Props) {
  const dark = useDark()
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const tip = useRef<TooltipHandle>(null)
  const [ready, setReady] = useState(false)
  const data = useMemo(() => cellsGeoJSON(cells), [cells])
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const metricRef = useRef(metric)
  metricRef.current = metric

  useEffect(() => {
    let cancelled = false
    if (!box.current) return
    const v = focus ? { center: [focus.lng, focus.lat] as [number, number], zoom: focus.zoom } : VIEWS[area]
    createBaseMap(box.current, { ...v, dark }, () => cancelled).then((m) => {
      if (!m) return
      m.addImage('hatch', hatchImage(dark))
      const ink = dark ? STORY.ink : '#174D3A'
      m.addSource('hex', { type: 'geojson', data })
      m.addSource('pilot', { type: 'geojson', data: pilotOutline() })
      m.addSource('wells', { type: 'geojson', data: { type: 'FeatureCollection', features: OBS_WELLS.map((w) => ({ type: 'Feature', properties: { id: w.id, kind: w.kind }, geometry: { type: 'Point', coordinates: [w.lng, w.lat] } })) } })
      m.addLayer({ id: 'hex-fill', type: 'fill', source: 'hex', paint: { 'fill-color': colorExpr(metric), 'fill-opacity': confOpacity(dark) } })
      // Spec §8.1: Medium = hatched, Low = faded (fill opacity), High = solid.
      m.addLayer({ id: 'hex-hatch', type: 'fill', source: 'hex', filter: ['==', ['get', 'band'], 'Medium'], paint: { 'fill-pattern': 'hatch', 'fill-opacity': 0.32 } })
      m.addLayer({ id: 'hex-line', type: 'line', source: 'hex', paint: { 'line-color': dark ? STORY.night : '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.4, 13, 1.2], 'line-opacity': dark ? 0.6 : 0.8 } })
      m.addLayer({ id: 'pilot-line', type: 'line', source: 'pilot', paint: { 'line-color': dark ? STORY.aqua : '#174D3A', 'line-width': 1.8, 'line-dasharray': [2.2, 1.6], 'line-opacity': 0.75 } })
      m.addLayer({ id: 'hex-hover', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': dark ? STORY.ink2 : '#253A38', 'line-width': 1.6 } })
      m.addLayer({ id: 'hex-selected-glow', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': dark ? STORY.night : '#FFFFFF', 'line-width': 7, 'line-opacity': 0.9, 'line-blur': 1 } })
      m.addLayer({ id: 'hex-selected', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': ink, 'line-width': 3 } })
      m.addLayer({ id: 'wells', type: 'circle', source: 'wells', paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4.5, 14, 8],
        'circle-color': dark
          ? ['match', ['get', 'kind'], 'DWLR', STORY.aqua, 'Sensor kit', STORY.aquaDeep, STORY.night]
          : ['match', ['get', 'kind'], 'DWLR', '#174D3A', 'Sensor kit', '#347A61', '#FFFFFF'],
        'circle-stroke-color': dark
          ? ['match', ['get', 'kind'], 'Periodic', STORY.aqua, STORY.night]
          : ['match', ['get', 'kind'], 'Periodic', '#174D3A', '#FFFFFF'], 'circle-stroke-width': 2,
      } })

      // Hover: outline + cursor tooltip (hover-capable devices only). Only the map and the tooltip's own DOM change.
      let hovered = ''
      const clearHover = () => { if (hovered) { hovered = ''; m.setFilter('hex-hover', ['==', ['get', 'h3'], '']) } m.getCanvas().style.cursor = ''; tip.current?.hide() }
      if (canHover()) {
        m.on('mousemove', (e) => {
          const well = m.queryRenderedFeatures(e.point, { layers: ['wells'] })[0]
          if (well) {
            const w = OBS_WELLS.find((x) => x.id === well.properties?.id)
            if (w) { m.getCanvas().style.cursor = 'default'; tip.current?.show(e.point.x, e.point.y, w.name ?? w.id, w.kind === 'DWLR' ? 'Telemetry station (DWLR)' : 'Periodic well (CGWB)', 'Observed') }
            return
          }
          const h3 = m.queryRenderedFeatures(e.point, { layers: ['hex-fill'] })[0]?.properties?.h3 as string | undefined
          const c = h3 ? CELL_BY_ID.get(h3) : undefined
          if (!c) { clearHover(); return }
          m.getCanvas().style.cursor = 'pointer'
          if (h3 !== hovered) { hovered = h3!; m.setFilter('hex-hover', ['==', ['get', 'h3'], hovered]) }
          const [value, sub] = hexValue(c, metricRef.current)
          tip.current?.show(e.point.x, e.point.y, c.locality, value, sub)
        })
        m.getCanvas().addEventListener('mouseleave', clearHover)
      }
      m.on('click', 'hex-fill', (e) => { const h3 = e.features?.[0]?.properties?.h3 as string | undefined; if (h3) onSelectRef.current?.(h3) })
      map.current = m
      setReady(true)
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
    m.setPaintProperty('hex-fill', 'fill-opacity', hideConf ? (dark ? 0.7 : 0.86) : confOpacity(dark))
  }, [metric, ready, showConfidence, dark])

  useEffect(() => { if (ready && map.current) map.current.setLayoutProperty('wells', 'visibility', showWells ? 'visible' : 'none') }, [showWells, ready])
  useEffect(() => { if (ready && map.current) (map.current.getSource('hex') as maplibregl.GeoJSONSource).setData(data) }, [data, ready])
  // Move only when the area actually changes (not on first load, which would undo `focus`).
  const lastArea = useRef(area)
  useEffect(() => {
    if (!ready || !map.current || lastArea.current === area) return
    lastArea.current = area
    moveCamera(map.current, VIEWS[area], 700)
  }, [area, ready])
  const flyHome = () => { if (focus && map.current) moveCamera(map.current, { center: [focus.lng, focus.lat], zoom: focus.zoom }, 700) }

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    const f = ['==', ['get', 'h3'], selected ?? ''] as ExpressionSpecification
    m.setFilter('hex-selected', f)
    m.setFilter('hex-selected-glow', f)
    if (selected) {
      const c = CELL_BY_ID.get(selected)
      if (c && !m.getBounds().contains([c.lng, c.lat])) moveCamera(m, { center: [c.lng, c.lat] }, 600)
    }
  }, [selected, ready])

  const bar = onMetricChange && metricOptions.length > 1
  const sheetOpen = !!panel
  return (
    <MapFrame boxRef={box} ready={ready} label="Interactive map of Hyderabad groundwater hexagons" className={className ?? 'h-[560px] rounded-[20px]'}>
      {bar && (
        <GlassBar>
          <Pill<Metric> id="hex-metric" label="Map metric" value={metric} onChange={onMetricChange!} options={metricOptions.map((m) => ({ value: m, label: METRICS[m].label }))} />
          {onAreaChange && <><BarDivider /><Pill<Area> id="hex-area" label="Map area" value={area} onChange={onAreaChange} options={[{ value: 'city', label: 'City' }, { value: 'pilot', label: 'Western pilot' }]} /></>}
        </GlassBar>
      )}
      <TopRight shifted={sheetOpen}>
        {focus && <RoundButton label="My area" onClick={flyHome}><Crosshair size={16} strokeWidth={1.75} /></RoundButton>}
        <ZoomPill onIn={() => map.current && zoomBy(map.current, 1)} onOut={() => map.current && zoomBy(map.current, -1)} />
      </TopRight>
      {(legend || fresh) && (
        <BottomLeft hidden={sheetOpen} fresh={fresh}>
          {legend && (
            <LegendCard k={metric} title={METRICS[metric].label}>
              <LegendRamp colors={METRICS[metric].stops.map(([, c]) => c)} ticks={metricTicks(metric)} />
              {showConfidence && metric !== 'ci' && (
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-2">
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3.5 rounded-[3px] bg-pri" />High</span>
                  <span className="flex items-center gap-1.5"><span className="hatch h-3 w-3.5 rounded-[3px] bg-pri/80" />Medium</span>
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3.5 rounded-[3px] bg-pri/35" />Low confidence</span>
                </p>
              )}
              {showWells && <LegendRow swatch={<span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-night bg-aqua" />}>Monitoring well (Observed)</LegendRow>}
            </LegendCard>
          )}
        </BottomLeft>
      )}
      <MapTooltip ref={tip} />
      <DetailSheet open={sheetOpen} onClose={() => onPanelClose?.()} label={panelLabel}>{panel}</DetailSheet>
    </MapFrame>
  )
}
