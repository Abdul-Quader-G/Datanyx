import { cellsToMultiPolygon } from 'h3-js'
import maplibregl, { type ExpressionSpecification } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CELLS, CELL_BY_ID, DIVISIONS, cellsGeoJSON } from '../../data/city'
import { DIVISION_FORECASTS } from '../../data/operations'
import { ASSUMPTIONS, expectedShortfall, weekSummary, type Move } from '../../lib/procurement'
import { useStore, type Area } from '../../lib/store'
import HexPanel from '../HexPanel'
import { VIEWS, hexValue } from '../HexMap'
import { canHover, createBaseMap, moveCamera, reducedMotion, zoomBy } from './base'
import { BarDivider, BottomLeft, DetailSheet, GlassBar, LegendCard, LegendRamp, LegendRow, MapFrame, MapTooltip, Pill, TopRight, ZoomPill, type TooltipHandle } from './chrome'
import { MAP_INK, MAP_INK2, MAP_NIGHT, MOVE_COLOR, OPS_CLASS_COLORS, OPS_CLASS_OPACITY, OPS_COLORS, OPS_DIVISION_LINE, OPS_HEX_OUTLINE, opsStops } from './palettes'

/*
 * Water Board map, "operations heat".
 * Priority: the Action Priority Index in 5 quantile classes on the ops ramp; the two lowest classes nearly vanish so
 *   only hotspots read, and the grid fades out towards its outer edge instead of ending in a hard rectangle.
 * Tanker shortfall: one solid area per division (72 h shortfall), hairline boundaries, and this week's rebalance
 *   moves fanned out by destination, each ending at the destination's edge with one arrowhead and one label; a
 *   badge per division sums its moves ("+14 tankers in", "−4 out"). The dash flow is slow and subtle, pauses
 *   off-screen and in hidden tabs, and is static under reduced motion.
 * Moves and shortfall come from src/lib/procurement.ts, the same as Command.
 */

type Mode = 'priority' | 'shortfall'
const DASH_SEQ: number[][] = [
  [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
  [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
]
const STEP_MS = 150 // slow, subtle flow
const FONT = ['Montserrat SemiBold', 'Open Sans Bold', 'Noto Sans Regular', 'Noto Sans CJK JP Regular'] // CARTO glyph stack
const n0 = (v: number) => Math.round(v).toLocaleString('en-IN')
const COS_LAT = Math.cos((17.4 * Math.PI) / 180)
const R_END = 0.011 // arrows stop ~1.2 km from the destination centre (its edge), fanned around it
const R_START = 0.004 // and start just off the source dot
const MIN_SEP = 0.5 // radians (~29°) between neighbouring arrivals at one destination

/** Quadratic Bézier from a to b, bowed by k (fraction of length; sign = side), sampled in lng/lat. */
function curve(a: [number, number], b: [number, number], k: number, n = 40) {
  const [ax, ay] = a, [bx, by] = b
  const dx = bx - ax, dy = by - ay
  const len = Math.hypot(dx, dy) || 1
  const cx = (ax + bx) / 2 - (dy / len) * k * len, cy = (ay + by) / 2 + (dx / len) * k * len
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]) }
  return pts
}
/** Screen angle (degrees clockwise from east); Mercator is conformal, so it holds at any zoom. */
function angle(p: [number, number], q: [number, number]) {
  const a = maplibregl.MercatorCoordinate.fromLngLat(p), b = maplibregl.MercatorCoordinate.fromLngLat(q)
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}
function arrowImage() {
  const s = 24
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = MOVE_COLOR
  g.beginPath(); g.moveTo(s - 3, s / 2); g.lineTo(5, 4); g.lineTo(9, s / 2); g.lineTo(5, s - 4); g.closePath(); g.fill()
  return g.getImageData(0, 0, s, s)
}

/**
 * Arrow geometry for the moves: grouped by destination, arrivals are spread around the destination's edge (sorted by
 * the direction they come from, at least MIN_SEP apart), and each curve bows a little differently, so lines fan out.
 */
function fanOut(moves: Move[], pos: Map<string, { lng: number; lat: number }>) {
  const out: { move: Move; pts: [number, number][] }[] = []
  const byDest = new Map<string, Move[]>()
  for (const m of moves) byDest.set(m.to, [...(byDest.get(m.to) ?? []), m])
  for (const [to, list] of byDest) {
    const d = pos.get(to)
    if (!d) continue
    // direction each move arrives from, in a locally metric frame
    const arr = list.filter((m) => pos.has(m.from)).map((m) => { const s = pos.get(m.from)!; return { m, s, a: Math.atan2(s.lat - d.lat, (s.lng - d.lng) * COS_LAT) } }).sort((x, y) => x.a - y.a)
    if (!arr.length) continue
    const orig = arr.map((x) => x.a)
    for (let i = 1; i < arr.length; i++) arr[i].a = Math.max(arr[i].a, arr[i - 1].a + MIN_SEP)
    // re-centre the spread on the original mean direction
    const shift = orig.reduce((s, v) => s + v, 0) / orig.length - arr.reduce((s, x) => s + x.a, 0) / arr.length
    arr.forEach((x, i) => {
      const a = x.a + shift
      const end: [number, number] = [d.lng + (Math.cos(a) * R_END) / COS_LAT, d.lat + Math.sin(a) * R_END]
      const vx = (end[0] - x.s.lng) * COS_LAT, vy = end[1] - x.s.lat, vl = Math.hypot(vx, vy) || 1
      const start: [number, number] = [x.s.lng + ((vx / vl) * R_START) / COS_LAT, x.s.lat + (vy / vl) * R_START]
      const k = (i % 2 === 0 ? 1 : -1) * (0.1 + 0.05 * Math.floor(i / 2)) // alternate sides, growing bow
      out.push({ move: x.m, pts: curve(start, end, k) })
    })
  }
  return out
}

export default function BoardOpsMap({ className }: { className?: string }) {
  const { area, setArea } = useStore()
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const tip = useRef<TooltipHandle>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState<Mode>('priority')
  const [hex, setHex] = useState<string | null>(null)
  const [division, setDivision] = useState<string | null>(null)
  const modeRef = useRef(mode); modeRef.current = mode

  const w = useMemo(() => weekSummary(), [])
  const forecasts = useMemo(() => new Map(DIVISION_FORECASTS.map((d) => [d.division, d])), [])
  const divisions = useMemo(() => DIVISIONS.filter((d) => forecasts.has(d.name)).map((d) => ({ ...d, shortfall: expectedShortfall(forecasts.get(d.name)!, 3) })), [forecasts])
  const byName = useMemo(() => new Map(divisions.map((d) => [d.name, d])), [divisions])
  const maxShort = Math.max(1, ...divisions.map((d) => d.shortfall))

  // Action Priority Index in 5 quantile classes
  const classes = useMemo(() => {
    const v = CELLS.map((c) => c.pri).sort((a, b) => a - b)
    const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))]
    const breaks = [q(0.2), q(0.4), q(0.6), q(0.8)]
    const cls = (x: number) => breaks.filter((b) => x >= b).length
    const ranges = [0, 1, 2, 3, 4].map((i) => [i === 0 ? v[0] : breaks[i - 1], i === 4 ? v[v.length - 1] : breaks[i] - 1] as const)
    return { cls, ranges }
  }, [])

  const geo = useMemo(() => {
    // Fade towards the outer edge of the grid (distance to its bounding box, ~5 km ramp): no hard rectangle
    const lng = CELLS.map((c) => c.lng), lat = CELLS.map((c) => c.lat)
    const [x0, x1, y0, y1] = [Math.min(...lng), Math.max(...lng), Math.min(...lat), Math.max(...lat)]
    const fade = (c: { lng: number; lat: number }) => Math.max(0.1, Math.min(1, Math.min((c.lng - x0) * COS_LAT, (x1 - c.lng) * COS_LAT, c.lat - y0, y1 - c.lat) / 0.045 + 0.08))
    const g = cellsGeoJSON(CELLS)
    const hexes = { type: 'FeatureCollection' as const, features: g.features.map((f, i) => { const c = CELLS[i]; return { ...f, properties: { h3: c.h3, division: c.division, pri: c.pri, cls: classes.cls(c.pri), fade: +fade(c).toFixed(3) } } }) }
    // One solid area per division (+ its boundary)
    const groups = new Map<string, string[]>()
    for (const c of CELLS) groups.set(c.division, [...(groups.get(c.division) ?? []), c.h3])
    const areas: GeoJSON.Feature[] = [], outlines: GeoJSON.Feature[] = []
    for (const [name, ids] of groups) {
      const mp = cellsToMultiPolygon(ids, true)
      areas.push({ type: 'Feature', properties: { division: name, short: byName.get(name)?.shortfall ?? 0 }, geometry: { type: 'MultiPolygon', coordinates: mp } })
      outlines.push({ type: 'Feature', properties: { division: name }, geometry: { type: 'MultiLineString', coordinates: mp.flatMap((poly) => poly) } })
    }
    const lines: GeoJSON.Feature[] = [], heads: GeoJSON.Feature[] = [], mids: GeoJSON.Feature[] = []
    const ends: [number, number][] = []
    for (const { move, pts } of fanOut(w.moves, byName)) {
      const n = pts.length - 1
      const label = `${move.tankers} tanker${move.tankers === 1 ? '' : 's'}`
      lines.push({ type: 'Feature', properties: { tankers: move.tankers }, geometry: { type: 'LineString', coordinates: pts } })
      heads.push({ type: 'Feature', properties: { tankers: move.tankers, rot: angle(pts[n - 1], pts[n]) }, geometry: { type: 'Point', coordinates: pts[n] } })
      mids.push({ type: 'Feature', properties: { label, tankers: move.tankers }, geometry: { type: 'Point', coordinates: pts[Math.round(n / 2)] } })
      ends.push(pts[0], pts[n])
    }
    // Camera frame for the moves (sources and destinations), used when switching to the shortfall layer
    const frame: [[number, number], [number, number]] | null = ends.length
      ? [[Math.min(...ends.map((p) => p[0])), Math.min(...ends.map((p) => p[1]))], [Math.max(...ends.map((p) => p[0])), Math.max(...ends.map((p) => p[1]))]]
      : null
    const fc = (features: GeoJSON.Feature[]) => ({ type: 'FeatureCollection', features }) as GeoJSON.FeatureCollection
    return { hexes, areas: fc(areas), outlines: fc(outlines), lines: fc(lines), heads: fc(heads), mids: fc(mids), frame }
  }, [w, byName, classes])

  // Per-division totals for the badges
  const flows = useMemo(() => {
    const inn = new Map<string, number>(), out = new Map<string, number>()
    for (const m of w.moves) { inn.set(m.to, (inn.get(m.to) ?? 0) + m.tankers); out.set(m.from, (out.get(m.from) ?? 0) + m.tankers) }
    return { inn, out }
  }, [w])

  // Map and layers (once)
  useEffect(() => {
    let cancelled = false
    if (!box.current) return
    createBaseMap(box.current, { ...VIEWS[area], maxZoom: 14 }, () => cancelled).then((m) => {
      if (!m) return
      m.addImage('arrow-head', arrowImage())
      m.addSource('hex', { type: 'geojson', data: geo.hexes })
      m.addSource('div-area', { type: 'geojson', data: geo.areas })
      m.addSource('div-outline', { type: 'geojson', data: geo.outlines })
      m.addSource('moves', { type: 'geojson', data: geo.lines })
      m.addSource('heads', { type: 'geojson', data: geo.heads })
      m.addSource('move-mid', { type: 'geojson', data: geo.mids })
      const cls = (vals: readonly (string | number)[]) => ['match', ['get', 'cls'], ...vals.flatMap((v, i) => [i, v]), vals[0]] as unknown as ExpressionSpecification
      // Priority
      m.addLayer({ id: 'hex-fill', type: 'fill', source: 'hex', paint: { 'fill-color': cls(OPS_CLASS_COLORS), 'fill-opacity': ['*', cls(OPS_CLASS_OPACITY), ['get', 'fade']] as unknown as ExpressionSpecification } })
      m.addLayer({ id: 'hex-line', type: 'line', source: 'hex', paint: { 'line-color': OPS_HEX_OUTLINE, 'line-width': 0.6 } })
      // Shortfall
      m.addLayer({ id: 'div-area', type: 'fill', source: 'div-area', layout: { visibility: 'none' }, paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'short'], ...opsStops(0, maxShort).flat()] as unknown as ExpressionSpecification, 'fill-opacity': 0.5 } })
      m.addLayer({ id: 'div-outline', type: 'line', source: 'div-outline', layout: { visibility: 'none' }, paint: { 'line-color': OPS_DIVISION_LINE, 'line-width': 1 } })
      // Hover + selection
      m.addLayer({ id: 'hex-hover', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': MAP_INK2, 'line-width': 1.4 } })
      m.addLayer({ id: 'div-hover', type: 'line', source: 'div-outline', layout: { visibility: 'none' }, filter: ['==', ['get', 'division'], ''], paint: { 'line-color': MAP_INK2, 'line-width': 1.4 } })
      m.addLayer({ id: 'hex-selected', type: 'line', source: 'hex', filter: ['==', ['get', 'h3'], ''], paint: { 'line-color': MAP_INK, 'line-width': 2.5 } })
      m.addLayer({ id: 'div-selected', type: 'line', source: 'div-outline', layout: { visibility: 'none' }, filter: ['==', ['get', 'division'], ''], paint: { 'line-color': MAP_INK, 'line-width': 2 } })
      // Moves
      const width = ['interpolate', ['linear'], ['get', 'tankers'], 1, 1.6, 4, 3.6, 40, 8] as unknown as ExpressionSpecification
      m.addLayer({ id: 'move-casing', type: 'line', source: 'moves', layout: { visibility: 'none', 'line-cap': 'round' }, paint: { 'line-color': MAP_NIGHT, 'line-width': ['+', width, 2.5] as unknown as ExpressionSpecification, 'line-opacity': 0.45 } })
      m.addLayer({ id: 'move-base', type: 'line', source: 'moves', layout: { visibility: 'none', 'line-cap': 'round' }, paint: { 'line-color': MOVE_COLOR, 'line-width': width, 'line-opacity': 0.3 } })
      m.addLayer({ id: 'move-flow', type: 'line', source: 'moves', layout: { visibility: 'none' }, paint: { 'line-color': MOVE_COLOR, 'line-width': width, 'line-opacity': 0.6, 'line-dasharray': [2, 2] } })
      m.addLayer({ id: 'move-head', type: 'symbol', source: 'heads', layout: {
        visibility: 'none', 'icon-image': 'arrow-head', 'icon-rotate': ['get', 'rot'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
        'icon-size': ['interpolate', ['linear'], ['get', 'tankers'], 1, 0.7, 4, 0.95, 40, 1.3],
      } })
      // One label per line at its midpoint; variable anchors + no overlap let labels dodge each other (needs glyphs)
      if (m.getStyle().glyphs) {
        m.addLayer({ id: 'move-label', type: 'symbol', source: 'move-mid', layout: {
          visibility: 'none', 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 11,
          'text-variable-anchor': ['bottom', 'top', 'left', 'right', 'bottom-left', 'top-right'], 'text-radial-offset': 0.7, 'text-justify': 'auto',
          'text-allow-overlap': false, 'text-ignore-placement': false, 'text-padding': 3, 'symbol-sort-key': ['-', 0, ['get', 'tankers']],
        }, paint: { 'text-color': MOVE_COLOR, 'text-halo-color': MAP_NIGHT, 'text-halo-width': 1.6 } })
      }

      let hovered = ''
      const clearHover = () => { hovered = ''; m.setFilter('hex-hover', ['==', ['get', 'h3'], '']); m.setFilter('div-hover', ['==', ['get', 'division'], '']); m.getCanvas().style.cursor = ''; tip.current?.hide() }
      if (canHover()) {
        m.on('mousemove', (e) => {
          const layer = modeRef.current === 'priority' ? 'hex-fill' : 'div-area'
          const p = m.queryRenderedFeatures(e.point, { layers: [layer] })[0]?.properties as { h3?: string; division: string } | undefined
          if (!p) { if (hovered) clearHover(); else tip.current?.hide(); return }
          m.getCanvas().style.cursor = 'pointer'
          if (modeRef.current === 'priority') {
            const c = p.h3 ? CELL_BY_ID.get(p.h3) : undefined
            if (!c) return
            if (hovered !== c.h3) { hovered = c.h3; m.setFilter('hex-hover', ['==', ['get', 'h3'], c.h3]) }
            const [value, sub] = hexValue(c, 'pri')
            tip.current?.show(e.point.x, e.point.y, `${c.locality} · ${c.division}`, value, sub)
          } else {
            const d = byName.get(p.division), f = forecasts.get(p.division)
            if (!d || !f) return
            if (hovered !== p.division) { hovered = p.division; m.setFilter('div-hover', ['==', ['get', 'division'], p.division]) }
            tip.current?.show(e.point.x, e.point.y, d.name, `Shortfall ${n0(d.shortfall)} bookings · 72 h`, `capacity ${n0(f.capacity)} trips a day`)
          }
        })
        m.getCanvas().addEventListener('mouseleave', clearHover)
      }
      m.on('click', (e) => {
        const layer = modeRef.current === 'priority' ? 'hex-fill' : 'div-area'
        const p = m.queryRenderedFeatures(e.point, { layers: [layer] })[0]?.properties as { h3?: string; division: string } | undefined
        if (!p) return
        if (modeRef.current === 'priority' && p.h3) { setDivision(null); setHex(p.h3) } else if (modeRef.current === 'shortfall') { setHex(null); setDivision(p.division) }
      })
      map.current = m
      setReady(true)
    })
    return () => { cancelled = true; markers.current.forEach((mk) => mk.remove()); markers.current = []; map.current?.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Which layers show for the mode
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    const short = mode === 'shortfall'
    const set = (id: string, on: boolean) => { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none') }
    for (const id of ['hex-fill', 'hex-line', 'hex-hover', 'hex-selected']) set(id, !short)
    for (const id of ['div-area', 'div-outline', 'div-hover', 'div-selected', 'move-casing', 'move-base', 'move-flow', 'move-head', 'move-label']) set(id, short)
    tip.current?.hide()
  }, [mode, ready])
  // Shortfall: frame the moves so every label has room; back to the area view for priority (not on first load)
  const lastMode = useRef(mode)
  useEffect(() => {
    const m = map.current
    if (!ready || !m || lastMode.current === mode) return
    lastMode.current = mode
    if (mode === 'shortfall' && geo.frame) {
      const pad = { top: 90, right: 80, bottom: 150, left: 300 }
      if (reducedMotion()) m.fitBounds(geo.frame, { padding: pad, animate: false })
      else m.fitBounds(geo.frame, { padding: pad, duration: 650, essential: true })
    } else if (mode === 'priority') moveCamera(m, VIEWS[area], 650)
  }, [mode, ready, geo, area])
  // A different layer means a different kind of selection (hex vs division)
  useEffect(() => { setHex(null); setDivision(null) }, [mode])

  useEffect(() => { if (ready && map.current) map.current.setFilter('hex-selected', ['==', ['get', 'h3'], hex ?? '']) }, [hex, ready])
  useEffect(() => { if (ready && map.current) map.current.setFilter('div-selected', ['==', ['get', 'division'], division ?? '']) }, [division, ready])

  const lastArea = useRef(area)
  useEffect(() => {
    if (!ready || !map.current || lastArea.current === area) return
    lastArea.current = area
    moveCamera(map.current, VIEWS[area], 700)
  }, [area, ready])

  // Division names, with ONE badge per division in the moves: "+14 tankers in" at destinations, "−4 out" at
  // sources (HTML markers, shortfall mode only). A declutter pass on every move hides names that would collide,
  // keeping the selected division, then destinations, then sources, then the rest by shortfall.
  useEffect(() => {
    const m = map.current
    markers.current.forEach((mk) => mk.remove())
    markers.current = []
    if (!ready || !m || mode !== 'shortfall') return
    const rank = (n: string) => (n === division ? 0 : flows.inn.has(n) ? 1 : flows.out.has(n) ? 2 : 3)
    const ordered: HTMLElement[] = []
    for (const d of [...divisions].sort((x, y) => rank(x.name) - rank(y.name) || y.shortfall - x.shortfall)) {
      const inn = flows.inn.get(d.name), out = flows.out.get(d.name)
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'flex flex-col items-start gap-1 text-left'
      const name = document.createElement('span')
      name.className = 'flex items-center gap-1.5 rounded-full border border-glass-line bg-night/75 py-0.5 pl-1.5 pr-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-2 backdrop-blur-[12px] transition-colors duration-150 hover:text-ink'
      const dot = document.createElement('span')
      dot.className = 'h-1.5 w-1.5 rounded-full bg-ink'
      name.append(dot, d.name)
      if (!inn && out) {
        // sources: a small "−N out" on the same row as the name
        const o = document.createElement('span')
        o.className = 'ml-1 normal-case tracking-normal tabular-nums text-ink-3'
        o.textContent = `−${out} out`
        name.append(o)
      }
      el.append(name)
      if (inn) {
        // destinations: ONE badge for everything arriving
        const badge = document.createElement('span')
        badge.className = 'ml-3 rounded-full border border-sky/60 bg-night/85 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-sky backdrop-blur-[12px]'
        badge.textContent = `+${inn} tankers in`
        el.append(badge)
      }
      el.addEventListener('click', (ev) => { ev.stopPropagation(); setHex(null); setDivision(d.name) })
      markers.current.push(new maplibregl.Marker({ element: el, anchor: 'top-left', offset: [-5, -8] }).setLngLat([d.lng, d.lat]).addTo(m))
      el.setAttribute('aria-label', `${d.name}${inn ? `, ${inn} tankers in` : out ? `, ${out} tankers out` : ''}: open division details`) // after addTo: the Marker sets its own label
      ordered.push(el)
    }
    const declutter = () => {
      const placed: DOMRect[] = []
      for (const el of ordered) {
        el.style.visibility = 'visible'
        const r = el.getBoundingClientRect()
        if (placed.some((p) => r.left < p.right + 2 && r.right > p.left - 2 && r.top < p.bottom + 2 && r.bottom > p.top - 2)) el.style.visibility = 'hidden'
        else placed.push(r)
      }
    }
    declutter()
    m.on('move', declutter)
    return () => { m.off('move', declutter) }
  }, [ready, mode, divisions, division, flows])

  // Slow, subtle dash flow: rAF writes a paint property (no React state); only in shortfall mode, only while on
  // screen and the tab is visible; static under reduced motion.
  useEffect(() => {
    const m = map.current
    if (!ready || !m || !box.current || mode !== 'shortfall') return
    if (reducedMotion()) { m.setPaintProperty('move-flow', 'line-dasharray', [2, 2]); return }
    let raf = 0, step = -1, visible = true
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const next = Math.floor(now / STEP_MS) % DASH_SEQ.length
      if (next !== step) { step = next; m.setPaintProperty('move-flow', 'line-dasharray', DASH_SEQ[step]) }
    }
    const start = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick) }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop() })
    io.observe(box.current)
    const onVis = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVis)
    start()
    return () => { stop(); io.disconnect(); document.removeEventListener('visibilitychange', onVis) }
  }, [ready, mode])

  const cell = hex ? CELL_BY_ID.get(hex) : null
  const open = !!cell || !!division
  return (
    <MapFrame boxRef={box} ready={ready} label={mode === 'shortfall' ? `Tanker shortfall by division over the next 72 hours, with ${w.moves.length} rebalance moves` : 'Action Priority Index hotspots across Hyderabad'} className={className}>
      <GlassBar>
        <Pill<Mode> id="ops-mode" label="Map layer" value={mode} onChange={setMode} options={[{ value: 'priority', label: 'Priority' }, { value: 'shortfall', label: 'Tanker shortfall' }]} />
        <BarDivider />
        <Pill<Area> id="ops-area" label="Map area" value={area} onChange={setArea} options={[{ value: 'city', label: 'City' }, { value: 'pilot', label: 'Western pilot' }]} />
      </GlassBar>
      <TopRight shifted={open}>
        <ZoomPill onIn={() => map.current && zoomBy(map.current, 1)} onOut={() => map.current && zoomBy(map.current, -1)} />
      </TopRight>
      <BottomLeft hidden={open}>
        {mode === 'priority' ? (
          <LegendCard k="priority" title="Action Priority Index">
            <div className="grid grid-cols-5 gap-1" role="img" aria-label={`Five classes, low to act first: ${classes.ranges.map(([a, b]) => `${a} to ${b}`).join(', ')}`}>
              {classes.ranges.map(([a, b], i) => (
                <div key={i}>
                  <span className="block h-2.5 rounded-[3px]" style={{ background: OPS_CLASS_COLORS[i], opacity: i < 2 ? 0.45 : i === 4 ? 1 : 0.8 }} aria-hidden />
                  <span className="num mt-1 block text-center text-[10px] text-ink-3">{a}–{b}</span>
                </div>
              ))}
            </div>
            <p className="mt-1 flex justify-between text-[11px] text-ink-2"><span>Low</span><span>Act first</span></p>
          </LegendCard>
        ) : (
          <LegendCard k="short" title="Tanker shortfall (72 h)">
            <LegendRamp colors={OPS_COLORS} ticks={['0', n0(maxShort / 2), `${n0(maxShort)} bookings`]} />
            <LegendRow swatch={<span className="h-1 w-6 shrink-0 rounded-full bg-sky" />}>Rebalance move · width = tankers</LegendRow>
            <LegendRow swatch={<span className="h-0 w-6 shrink-0 border-t border-white/30" />}>Division boundary</LegendRow>
          </LegendCard>
        )}
      </BottomLeft>
      <MapTooltip ref={tip} />
      <DetailSheet open={open} onClose={() => { setHex(null); setDivision(null) }} label={division ? `${division} division` : 'Hex details'}>
        {cell ? <HexPanel cell={cell} /> : division ? <DivisionPanel name={division} shortfall={byName.get(division)?.shortfall ?? 0} moves={w.moves} /> : null}
      </DetailSheet>
    </MapFrame>
  )
}

function DivisionPanel({ name, shortfall, moves }: { name: string; shortfall: number; moves: Move[] }) {
  const f = DIVISION_FORECASTS.find((d) => d.division === name)
  if (!f) return null
  const d72 = f.forecast.slice(0, 3)
  const mean = (k: 'p10' | 'p50' | 'p90') => d72.reduce((s, x) => s + x[k], 0) / Math.max(1, d72.length)
  const movesIn = moves.filter((m) => m.to === name)
  const movesOut = moves.filter((m) => m.from === name)
  return (
    <div className="px-6 py-5">
      <p className="hud text-accent">Division</p>
      <h2 className="mt-1 pr-10 font-display text-2xl font-bold text-ink">{name}</h2>
      <dl className="mt-5 space-y-4">
        <div>
          <dt className="text-sm text-ink-3">Forecast bookings · next 72 h</dt>
          <dd className="num mt-0.5 text-xl font-semibold text-ink">{n0(mean('p50'))} <span className="text-[15px] font-normal text-ink-2">a day · likely {n0(mean('p10'))}–{n0(mean('p90'))}</span></dd>
        </div>
        <div>
          <dt className="text-sm text-ink-3">Delivery capacity</dt>
          <dd className="num mt-0.5 text-xl font-semibold text-ink">{n0(f.capacity)} <span className="text-[15px] font-normal text-ink-2">trips a day · ~{n0(f.capacity / ASSUMPTIONS.tripsPerTankerPerDay)} tankers</span></dd>
        </div>
        <div>
          <dt className="text-sm text-ink-3">Expected shortfall · 72 h</dt>
          <dd className={`num mt-0.5 text-xl font-semibold ${shortfall >= 1 ? 'text-risk-high' : 'text-ink'}`}>{n0(shortfall)} <span className="text-[15px] font-normal text-ink-2">bookings</span></dd>
        </div>
      </dl>
      <p className="hud mt-6 text-ink-3">Moves this week</p>
      {movesIn.length + movesOut.length === 0 ? (
        <p className="mt-2 text-[15px] text-ink-2">{shortfall >= 1 ? 'None: on a typical day this division is covered; the shortfall appears only if demand runs high.' : 'None: this division has the trucks it needs.'}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {movesIn.map((m) => <li key={`in-${m.from}`} className="text-[15px] text-ink"><span className="num font-semibold text-sky">+{m.tankers}</span> from {m.from} <span className="num text-ink-2">· {m.tripsCovered} trips/day</span></li>)}
          {movesOut.map((m) => <li key={`out-${m.to}`} className="text-[15px] text-ink"><span className="num font-semibold text-ink-2">−{m.tankers}</span> to {m.to} <span className="num text-ink-2">· {m.tripsCovered} trips/day</span></li>)}
        </ul>
      )}
      <p className="mt-6 text-[12px] text-ink-3">Bookings simulated · shortfall is a model estimate</p>
    </div>
  )
}
