import maplibregl, { type ExpressionSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cellsGeoJSON } from '../../data/city'
import type { Cell } from '../../data/types'
import { STORY } from '../../lib/tokens'
import { loadStyle } from '../HexMap'
import { Skeleton } from '../ui'

export interface DivisionPoint { name: string; lat: number; lng: number; shortfall: number }
export interface MapMove { from: string; to: string; tankers: number }

/*
 * Water Board map: every hex takes its division's 72 h tanker shortfall (sky -> amber -> ember), so divisions
 * read as soft areas. Rebalance moves are curved sky arrows from the lending to the receiving division centre,
 * width by tankers, labelled "N tankers", with a subtle dash flowing along each line. The flow runs on
 * requestAnimationFrame (paint property only, no React state), pauses off-screen and in hidden tabs, and is
 * static under reduced motion.
 */

const DASH_SEQ: number[][] = [
  [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
  [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
]
const STEP_MS = 70

/** Quadratic Bézier from a to b, bowed to the left of travel, sampled in lng/lat. */
function curve(a: [number, number], b: [number, number], n = 40) {
  const [ax, ay] = a, [bx, by] = b
  const dx = bx - ax, dy = by - ay
  const len = Math.hypot(dx, dy)
  const k = 0.22 * len
  const cx = (ax + bx) / 2 - (dy / (len || 1)) * k, cy = (ay + by) / 2 + (dx / (len || 1)) * k
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t
    pts.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by])
  }
  return pts
}

/** Screen angle (degrees clockwise from east) between two lng/lat points; Mercator is conformal, so it holds at any zoom. */
function angle(p: [number, number], q: [number, number]) {
  const a = maplibregl.MercatorCoordinate.fromLngLat(p), b = maplibregl.MercatorCoordinate.fromLngLat(q)
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}

function arrowImage() {
  const s = 24
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = STORY.sky
  g.beginPath()
  g.moveTo(s - 3, s / 2); g.lineTo(5, 4); g.lineTo(9, s / 2); g.lineTo(5, s - 4)
  g.closePath(); g.fill()
  return g.getImageData(0, 0, s, s)
}

export default function DivisionShortfallMap({ cells, divisions, moves, selected, onSelect, className }: {
  cells: Cell[]; divisions: DivisionPoint[]; moves: MapMove[]; selected: string | null; onSelect: (division: string | null) => void; className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const [ready, setReady] = useState(false)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect

  const max = Math.max(1, ...divisions.map((d) => d.shortfall))
  const byName = useMemo(() => new Map(divisions.map((d) => [d.name, d])), [divisions])
  const hexes = useMemo(() => {
    // Same order as `cells`; only the division and its shortfall are needed here
    const g = cellsGeoJSON(cells)
    return {
      type: 'FeatureCollection' as const,
      features: g.features.map((f, i) => ({ ...f, properties: { h3: cells[i].h3, division: cells[i].division, short: byName.get(cells[i].division)?.shortfall ?? 0 } })),
    }
  }, [cells, byName])
  const arrows = useMemo(() => {
    const lines: GeoJSON.Feature[] = [], heads: GeoJSON.Feature[] = [], labels: { at: [number, number]; text: string; tankers: number }[] = []
    for (const m of moves) {
      const a = byName.get(m.from), b = byName.get(m.to)
      if (!a || !b) continue
      const pts = curve([a.lng, a.lat], [b.lng, b.lat])
      const end = pts.length - 3 // stop short of the centre so the head doesn't cover the division dot
      lines.push({ type: 'Feature', properties: { tankers: m.tankers }, geometry: { type: 'LineString', coordinates: pts.slice(0, end + 1) } })
      heads.push({ type: 'Feature', properties: { tankers: m.tankers, rot: angle(pts[end - 1], pts[end]) }, geometry: { type: 'Point', coordinates: pts[end] } })
      labels.push({ at: pts[Math.round(pts.length * 0.42)], text: `${m.tankers} tanker${m.tankers === 1 ? '' : 's'}`, tankers: m.tankers })
    }
    return { lines: { type: 'FeatureCollection', features: lines } as GeoJSON.FeatureCollection, heads: { type: 'FeatureCollection', features: heads } as GeoJSON.FeatureCollection, labels }
  }, [moves, byName])

  // Map + layers (once)
  useEffect(() => {
    let cancelled = false
    loadStyle(true).then((style) => {
      if (cancelled || !box.current) return
      const lngs = divisions.map((d) => d.lng), lats = divisions.map((d) => d.lat)
      const m = new maplibregl.Map({
        container: box.current, style, bounds: [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], fitBoundsOptions: { padding: { top: 60, right: 90, bottom: 130, left: 60 } },
        minZoom: 9, maxZoom: 14, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
      })
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      m.once('style.load', () => {
        if (m.getSource('div-hex')) return
        m.addImage('arrow-head', arrowImage())
        m.addSource('div-hex', { type: 'geojson', data: hexes })
        m.addSource('moves', { type: 'geojson', data: arrows.lines })
        m.addSource('heads', { type: 'geojson', data: arrows.heads })
        const color = ['interpolate', ['linear'], ['get', 'short'], 0, STORY.sky, max / 2, STORY.amber, max, STORY.ember] as unknown as ExpressionSpecification
        m.addLayer({ id: 'div-fill', type: 'fill', source: 'div-hex', paint: { 'fill-color': color, 'fill-opacity': 0.42 } })
        m.addLayer({ id: 'div-line', type: 'line', source: 'div-hex', paint: { 'line-color': STORY.night, 'line-width': 0.4, 'line-opacity': 0.35 } })
        m.addLayer({ id: 'div-selected', type: 'line', source: 'div-hex', filter: ['==', ['get', 'division'], ''], paint: { 'line-color': STORY.ink, 'line-width': 1.2, 'line-opacity': 0.8 } })
        const width = ['interpolate', ['linear'], ['get', 'tankers'], 1, 2, 4, 5, 40, 9] as unknown as ExpressionSpecification
        m.addLayer({ id: 'move-casing', type: 'line', source: 'moves', layout: { 'line-cap': 'round' }, paint: { 'line-color': STORY.night, 'line-width': ['+', width, 3] as unknown as ExpressionSpecification, 'line-opacity': 0.55 } })
        m.addLayer({ id: 'move-base', type: 'line', source: 'moves', layout: { 'line-cap': 'round' }, paint: { 'line-color': STORY.sky, 'line-width': width, 'line-opacity': 0.35 } })
        m.addLayer({ id: 'move-flow', type: 'line', source: 'moves', paint: { 'line-color': STORY.sky, 'line-width': width, 'line-dasharray': [2, 2] } })
        m.addLayer({ id: 'move-head', type: 'symbol', source: 'heads', layout: {
          'icon-image': 'arrow-head', 'icon-rotate': ['get', 'rot'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
          'icon-size': ['interpolate', ['linear'], ['get', 'tankers'], 1, 0.75, 4, 1.05, 40, 1.4],
        } })
        setReady(true)
      })
      m.on('mousemove', 'div-fill', () => { m.getCanvas().style.cursor = 'pointer' })
      m.on('mouseleave', 'div-fill', () => { m.getCanvas().style.cursor = '' })
      m.on('click', (e) => {
        const f = m.queryRenderedFeatures(e.point, { layers: ['div-fill'] })[0]
        onSelectRef.current((f?.properties?.division as string | undefined) ?? null)
      })
      map.current = m
    })
    return () => { cancelled = true; markers.current.forEach((mk) => mk.remove()); markers.current = []; map.current?.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Division dots + names, and the "N tankers" labels (HTML markers: crisp, token-styled, no glyph server needed).
  // A declutter pass on every move/zoom hides any label that would collide with a higher-priority one
  // (tanker labels first, larger moves first; then divisions by shortfall). DOM only, no React state.
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    markers.current.forEach((mk) => mk.remove())
    markers.current = []
    const ordered: HTMLElement[] = []
    for (const l of [...arrows.labels].sort((x, y) => y.tankers - x.tankers)) {
      const el = document.createElement('div')
      el.className = 'pointer-events-none rounded-full border border-sky/50 bg-night/85 px-2 py-0.5 font-mono text-[11px] font-medium text-sky backdrop-blur-[12px]'
      el.textContent = l.text
      markers.current.push(new maplibregl.Marker({ element: el }).setLngLat(l.at).addTo(m))
      el.setAttribute('aria-hidden', 'true')
      ordered.push(el)
    }
    for (const d of [...divisions].sort((x, y) => (x.name === selected ? -1 : y.name === selected ? 1 : y.shortfall - x.shortfall))) {
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'flex items-center gap-1.5 rounded-full border border-line bg-night/80 py-0.5 pl-1.5 pr-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-2 backdrop-blur-[12px] transition-colors duration-150 hover:text-ink'
      el.innerHTML = `<span class="h-1.5 w-1.5 rounded-full bg-ink"></span>${d.name}`
      el.addEventListener('click', (ev) => { ev.stopPropagation(); onSelectRef.current(d.name) })
      markers.current.push(new maplibregl.Marker({ element: el, anchor: 'left', offset: [-5, 0] }).setLngLat([d.lng, d.lat]).addTo(m))
      el.setAttribute('aria-label', `${d.name}: open division details`) // after addTo: the Marker sets its own label
      if (d.name === selected) ordered.unshift(el); else ordered.push(el) // the selected division's name always shows
    }
    const declutter = () => {
      const placed: DOMRect[] = []
      for (const el of ordered) {
        el.style.visibility = 'visible'
        const r = el.getBoundingClientRect()
        const hit = placed.some((p) => r.left < p.right + 2 && r.right > p.left - 2 && r.top < p.bottom + 2 && r.bottom > p.top - 2)
        if (hit) el.style.visibility = 'hidden'
        else placed.push(r)
      }
    }
    declutter()
    m.on('move', declutter)
    return () => { m.off('move', declutter) }
  }, [ready, divisions, arrows, selected])

  useEffect(() => {
    const m = map.current
    if (ready && m) m.setFilter('div-selected', ['==', ['get', 'division'], selected ?? ''])
  }, [selected, ready])

  // Dash flow: steps through DASH_SEQ on rAF, only while visible; static under reduced motion
  useEffect(() => {
    const m = map.current
    if (!ready || !m || !box.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { m.setPaintProperty('move-flow', 'line-dasharray', [2, 2]); return }
    let raf = 0, step = -1, visible = true, last = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (now - last < STEP_MS) return
      last = now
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
  }, [ready])

  return (
    <div className={`relative overflow-hidden rounded-[20px] border border-line ${className ?? ''}`}>
      <div ref={box} className="absolute inset-0" role="region" aria-label={`Map of tanker shortfall by division over the next 72 hours, with ${moves.length} rebalance moves drawn as arrows`} />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-canvas">
          <div className="w-64 space-y-3 text-center"><Skeleton className="mx-auto h-24 w-24 rounded-2xl" /><p className="text-sm text-muted">Loading the division map…</p></div>
        </div>
      )}
      <div className="absolute bottom-3 left-3 z-10 w-[240px] rounded-[14px] border border-line bg-night/80 px-4 py-3 backdrop-blur-[12px]">
        <p className="text-sm font-medium text-slate">Tanker shortfall (72 h)</p>
        <span className="mt-2 block h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${STORY.sky}, ${STORY.amber}, ${STORY.ember})` }} aria-hidden />
        <p className="num mt-1 flex justify-between text-[12px] text-muted"><span>0</span><span>{Math.round(max)} bookings</span></p>
        <p className="mt-2 flex items-center gap-2 text-[12px] text-muted"><span className="h-1 w-6 rounded-full bg-sky" aria-hidden />Rebalance move · width = tankers</p>
      </div>
    </div>
  )
}
