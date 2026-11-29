import maplibregl, { type ExpressionSpecification, type GeoJSONSource } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { STATIONS } from '../../data/city'
import type { Station } from '../../data/types'
import { CLUSTERS } from '../../lib/planning'
import { useStore, type Area } from '../../lib/store'
import { VIEWS } from '../HexMap'
import { DataKind } from '../ui'
import { canHover, createBaseMap, moveCamera, zoomBy } from './base'
import { BarDivider, BottomLeft, DetailSheet, GlassBar, LegendCard, LegendRamp, LegendRow, MapFrame, MapTooltip, Pill, TopRight, ZoomPill, type TooltipHandle } from './chrome'
import { CLUSTER_COLORS, DEPTH_COLORS, MAP_NIGHT, YOY_COLORS } from './palettes'

/*
 * Urban Planners map, "proportional circles": no hexes, only the real DWLR monitoring stations. A clustered GeoJSON
 * source merges stations into larger circles at city zoom (radius by station count, with the count and the
 * average year-on-year change inside); zooming in splits them into single stations (radius by readings).
 * Colour by ML aquifer cluster, year-on-year change (diverging) or latest depth.
 */

type PMetric = 'aquifer' | 'yoy' | 'depth'
const METRIC_LABEL: Record<PMetric, string> = { aquifer: 'Aquifer type', yoy: 'Year-on-year change', depth: 'Latest depth' }
const n1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1)
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${n1(Math.abs(v))}`

export default function StationClusterMap({ className }: { className?: string }) {
  const { area, setArea } = useStore()
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const tip = useRef<TooltipHandle>(null)
  const counts = useRef(new Map<number, { marker: maplibregl.Marker; el: HTMLDivElement }>())
  const [ready, setReady] = useState(false)
  const [metric, setMetric] = useState<PMetric>(CLUSTERS.clusters.length ? 'aquifer' : 'yoy')
  const [sel, setSel] = useState<string | null>(null)
  const metricRef = useRef(metric); metricRef.current = metric

  const stations = useMemo(() => STATIONS.filter((s) => s.kind === 'DWLR'), [])
  const byId = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations])
  const K = Math.min(CLUSTERS.clusters.length, CLUSTER_COLORS.length)
  // Diverging scale spans the 90th percentile of |change|; depth scale uses fixed, readable stops
  const yoyExt = useMemo(() => {
    const a = stations.map((s) => Math.abs(s.yoy_change_m ?? 0)).filter((v) => v > 0).sort((x, y) => x - y)
    return Math.max(1, Math.round(a[Math.floor(a.length * 0.9)] ?? 1))
  }, [stations])
  const nRange = useMemo(() => [Math.min(...stations.map((s) => s.n_valid)), Math.max(...stations.map((s) => s.n_valid))] as const, [stations])
  const DEPTH_STOPS: [number, string][] = [[2, DEPTH_COLORS[0]], [15, DEPTH_COLORS[1]], [40, DEPTH_COLORS[2]]]

  const data = useMemo<GeoJSON.FeatureCollection>(() => ({
    type: 'FeatureCollection',
    features: stations.map((s) => ({
      type: 'Feature',
      properties: { id: s.id, cl: s.cluster ?? -1, yoy: s.yoy_change_m ?? 0, hasYoy: s.yoy_change_m != null ? 1 : 0, depth: s.latest_depth_m ?? s.median_depth_m, n: s.n_valid },
      geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
    })),
  }), [stations])

  /** Colour expressions for single stations and for cluster bubbles, per metric. */
  const colors = useMemo(() => {
    const yoyStops = (v: ExpressionSpecification) => ['interpolate', ['linear'], v, -yoyExt, YOY_COLORS.recovered, 0, YOY_COLORS.stable, yoyExt, YOY_COLORS.deeper] as unknown as ExpressionSpecification
    const depthStops = (v: ExpressionSpecification) => ['interpolate', ['linear'], v, ...DEPTH_STOPS.flat()] as unknown as ExpressionSpecification
    const pointAquifer = ['match', ['get', 'cl'], ...Array.from({ length: K }, (_, i) => [i, CLUSTER_COLORS[i]]).flat(), YOY_COLORS.stable] as unknown as ExpressionSpecification
    // Cluster bubble: the dominant aquifer type among its stations
    const c = (i: number) => ['get', `c${i}`]
    const clusterAquifer = ['case', ...Array.from({ length: K }, (_, i) => [['all', ...Array.from({ length: K }, (_, j) => (j === i ? true : ['>=', c(i), c(j)]))], CLUSTER_COLORS[i]]).flat(), YOY_COLORS.stable] as unknown as ExpressionSpecification
    const avgYoy = ['/', ['get', 'yoySum'], ['max', ['get', 'yoyN'], 1]] as unknown as ExpressionSpecification
    const avgDepth = ['/', ['get', 'depthSum'], ['get', 'point_count']] as unknown as ExpressionSpecification
    return {
      point: { aquifer: pointAquifer, yoy: ['case', ['==', ['get', 'hasYoy'], 0], YOY_COLORS.stable, yoyStops(['get', 'yoy'] as unknown as ExpressionSpecification)] as unknown as ExpressionSpecification, depth: depthStops(['get', 'depth'] as unknown as ExpressionSpecification) },
      cluster: { aquifer: clusterAquifer, yoy: yoyStops(avgYoy), depth: depthStops(avgDepth) },
    }
  }, [K, yoyExt]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false
    if (!box.current) return
    createBaseMap(box.current, { ...VIEWS[area], maxZoom: 15 }, () => cancelled).then((m) => {
      if (!m) return
      m.addSource('stations', {
        type: 'geojson', data, cluster: true, clusterRadius: 50, clusterMaxZoom: 13,
        clusterProperties: {
          yoySum: ['+', ['get', 'yoy']], yoyN: ['+', ['get', 'hasYoy']], depthSum: ['+', ['get', 'depth']],
          ...Object.fromEntries(Array.from({ length: K }, (_, i) => [`c${i}`, ['+', ['case', ['==', ['get', 'cl'], i], 1, 0]]])),
        },
      })
      const radius = ['interpolate', ['linear'], ['sqrt', ['get', 'n']], Math.sqrt(nRange[0]), 6, Math.sqrt(nRange[1]), 14] as unknown as ExpressionSpecification
      m.addLayer({ id: 'clusters', type: 'circle', source: 'stations', filter: ['has', 'point_count'], paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 18, 30, 44],
        'circle-color': colors.cluster[metric], 'circle-opacity': 0.75, 'circle-stroke-color': MAP_NIGHT, 'circle-stroke-width': 1,
      } })
      m.addLayer({ id: 'station-halo', type: 'circle', source: 'stations', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': ['+', radius, 6] as unknown as ExpressionSpecification, 'circle-color': colors.point[metric], 'circle-opacity': 0.15 } })
      m.addLayer({ id: 'stations', type: 'circle', source: 'stations', filter: ['!', ['has', 'point_count']], paint: {
        'circle-radius': radius, 'circle-color': colors.point[metric], 'circle-opacity': 0.75, 'circle-stroke-color': MAP_NIGHT, 'circle-stroke-width': 1,
      } })

      // Count + average change inside each bubble: HTML markers (tabular mono), kept in sync with the clusters on screen
      const sync = () => {
        const seen = new Set<number>()
        for (const f of m.querySourceFeatures('stations', { filter: ['has', 'point_count'] })) {
          const p = f.properties as { cluster_id: number; point_count: number; yoySum: number; yoyN: number }
          if (seen.has(p.cluster_id)) continue
          seen.add(p.cluster_id)
          const avg = p.yoyN > 0 ? p.yoySum / p.yoyN : null
          let entry = counts.current.get(p.cluster_id)
          if (!entry) {
            const el = document.createElement('div')
            el.className = 'pointer-events-none text-center font-mono leading-none tabular-nums text-ink [text-shadow:0_1px_2px_rgba(5,9,11,0.8)]'
            el.setAttribute('aria-hidden', 'true')
            entry = { el, marker: new maplibregl.Marker({ element: el }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).addTo(m) }
            counts.current.set(p.cluster_id, entry)
          }
          const key = `${p.point_count}|${avg == null ? '' : signed(avg)}`
          if (entry.el.dataset.k !== key) {
            entry.el.dataset.k = key
            entry.el.innerHTML = `<span class="block text-[12px] font-semibold">${p.point_count}</span>${avg == null ? '' : `<span class="block pt-0.5 text-[10px] text-ink-2">${signed(avg)}</span>`}`
          }
        }
        for (const [id, e] of counts.current) if (!seen.has(id)) { e.marker.remove(); counts.current.delete(id) }
      }
      const trySync = () => { if (m.getSource('stations') && m.isSourceLoaded('stations')) sync() }
      m.on('render', trySync)
      m.on('idle', trySync)
      m.on('sourcedata', (e) => { if (e.sourceId === 'stations' && e.isSourceLoaded) sync() })

      if (canHover()) {
        m.on('mousemove', (e) => {
          const f = m.queryRenderedFeatures(e.point, { layers: ['stations', 'clusters'] })[0]
          if (!f) { m.getCanvas().style.cursor = ''; tip.current?.hide(); return }
          m.getCanvas().style.cursor = 'pointer'
          const p = f.properties as Record<string, number | string>
          if (p.point_count != null) {
            const avg = +p.yoyN > 0 ? +p.yoySum / +p.yoyN : null
            tip.current?.show(e.point.x, e.point.y, `${p.point_count} stations`, avg == null ? 'No year-on-year pairs' : `Average change ${signed(avg)} m a year`, `average latest depth ${n1(+p.depthSum / +p.point_count)} m · click to expand`)
          } else {
            const s = byId.get(String(p.id))
            if (s) tip.current?.show(e.point.x, e.point.y, s.name, stationValue(s, metricRef.current), `${s.n_valid.toLocaleString('en-IN')} readings · Observed`)
          }
        })
        m.getCanvas().addEventListener('mouseleave', () => tip.current?.hide())
      }
      m.on('click', 'clusters', async (e) => {
        const f = e.features?.[0]
        if (!f) return
        const zoom = await (m.getSource('stations') as GeoJSONSource).getClusterExpansionZoom(f.properties!.cluster_id as number)
        moveCamera(m, { center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom }, 500)
      })
      m.on('click', 'stations', (e) => { const id = e.features?.[0]?.properties?.id as string | undefined; if (id) setSel(id) })
      map.current = m
      setReady(true)
    })
    return () => { cancelled = true; counts.current.forEach((e) => e.marker.remove()); counts.current.clear(); map.current?.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    m.setPaintProperty('clusters', 'circle-color', colors.cluster[metric])
    m.setPaintProperty('stations', 'circle-color', colors.point[metric])
    m.setPaintProperty('station-halo', 'circle-color', colors.point[metric])
  }, [metric, ready, colors])
  useEffect(() => { if (ready && map.current) map.current.setFilter('station-halo', ['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], sel ?? '']]) }, [sel, ready])
  const lastArea = useRef(area)
  useEffect(() => {
    if (!ready || !map.current || lastArea.current === area) return
    lastArea.current = area
    moveCamera(map.current, VIEWS[area], 700)
  }, [area, ready])

  const s = sel ? byId.get(sel) : null
  return (
    <MapFrame boxRef={box} ready={ready} label={`Map of ${stations.length} groundwater monitoring stations, grouped when zoomed out`} className={className}>
      <GlassBar>
        <Pill<PMetric> id="st-metric" label="Colour stations by" value={metric} onChange={setMetric} options={(['aquifer', 'yoy', 'depth'] as PMetric[]).filter((k) => k !== 'aquifer' || K > 0).map((k) => ({ value: k, label: METRIC_LABEL[k] }))} />
        <BarDivider />
        <Pill<Area> id="st-area" label="Map area" value={area} onChange={setArea} options={[{ value: 'city', label: 'City' }, { value: 'pilot', label: 'Western pilot' }]} />
      </GlassBar>
      <TopRight shifted={!!s}>
        <ZoomPill onIn={() => map.current && zoomBy(map.current, 1)} onOut={() => map.current && zoomBy(map.current, -1)} />
      </TopRight>
      <BottomLeft hidden={!!s}>
        <LegendCard k={metric} title={METRIC_LABEL[metric]}>
          {metric === 'aquifer' && CLUSTERS.clusters.slice(0, K).map((c, i) => (
            <LegendRow key={c.id} swatch={<span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CLUSTER_COLORS[i] }} />}>{c.name} <span className="num text-ink-3">· {c.n_stations}</span></LegendRow>
          ))}
          {metric === 'yoy' && <><LegendRamp colors={[YOY_COLORS.recovered, YOY_COLORS.stable, YOY_COLORS.deeper]} ticks={[`−${yoyExt} m`, '0', `+${yoyExt} m`]} /><p className="mt-1 flex justify-between text-[11px] text-ink-3"><span>Recovered</span><span>Deeper</span></p></>}
          {metric === 'depth' && <LegendRamp colors={DEPTH_COLORS} ticks={[`${DEPTH_STOPS[0][0]}`, `${DEPTH_STOPS[1][0]}`, `${DEPTH_STOPS[2][0]}+ m`]} />}
          <p className="mt-2 border-t border-white/10 pt-2 text-[11px] leading-snug text-ink-3">Zoomed out: bubbles merge nearby stations (count and average change inside). Zoomed in: dot size = readings.</p>
        </LegendCard>
      </BottomLeft>
      <MapTooltip ref={tip} />
      <DetailSheet open={!!s} onClose={() => setSel(null)} label={s ? `${s.name} monitoring station` : 'Station'}>
        {s && <StationPanel s={s} />}
      </DetailSheet>
    </MapFrame>
  )
}

function stationValue(s: Station, m: PMetric) {
  if (m === 'aquifer') return s.cluster != null ? CLUSTERS.clusters[s.cluster]?.name ?? 'Unclassified' : 'Unclassified'
  if (m === 'yoy') return s.yoy_change_m != null ? `${signed(s.yoy_change_m)} m vs a year earlier` : 'No year-on-year pair'
  return `${n1(s.latest_depth_m ?? s.median_depth_m)} m below ground${s.latest_month ? ` · ${s.latest_month}` : ''}`
}

function StationPanel({ s }: { s: Station }) {
  const cl = s.cluster != null ? CLUSTERS.clusters[s.cluster] : null
  return (
    <div className="px-6 py-5">
      <p className="hud text-accent">Monitoring station</p>
      <h2 className="mt-1 pr-10 font-display text-2xl font-bold text-ink">{s.name}</h2>
      <p className="mt-2 flex items-center gap-2 text-[13px] text-ink-2"><DataKind kind="Observed" /> DWLR telemetry · {s.id}</p>
      <dl className="mt-5 space-y-4">
        <div>
          <dt className="text-sm text-ink-3">Latest depth to water</dt>
          <dd className="num mt-0.5 text-xl font-semibold text-ink">{n1(s.latest_depth_m ?? s.median_depth_m)} m <span className="text-[15px] font-normal text-ink-2">{s.latest_month ? `in ${s.latest_month}` : 'median'}</span></dd>
          {s.nowcast && <dd className="num text-[13px] text-ink-3">today (model estimate): {n1(s.nowcast.p50)} m · likely {n1(s.nowcast.p10)}–{n1(s.nowcast.p90)} m</dd>}
        </div>
        <div>
          <dt className="text-sm text-ink-3">Year-on-year change</dt>
          <dd className={`num mt-0.5 text-xl font-semibold ${s.yoy_change_m != null && s.yoy_change_m > 0 ? 'text-risk-high' : 'text-ink'}`}>
            {s.yoy_change_m != null ? <>{signed(s.yoy_change_m)} m <span className="text-[15px] font-normal text-ink-2">{s.yoy_change_m > 0 ? 'deeper' : s.yoy_change_m < 0 ? 'shallower' : 'no change'}{s.yoy_pairs ? ` · ${s.yoy_pairs} month pairs` : ''}</span></> : <span className="text-[15px] font-normal text-ink-2">Not enough overlapping months</span>}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-3">Aquifer type (ML clustering)</dt>
          <dd className="mt-0.5 text-[15px] font-medium text-ink">{cl ? cl.name : 'Unclassified (too few months)'}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-3">Readings</dt>
          <dd className="num mt-0.5 text-[15px] text-ink">{s.n_valid.toLocaleString('en-IN')} <span className="text-ink-2">· {s.first_time} to {s.last_time}</span></dd>
        </div>
      </dl>
    </div>
  )
}
