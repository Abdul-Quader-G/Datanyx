import maplibregl, { type LngLatBoundsLike, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_LABEL, MAP_NIGHT } from './palettes'

/*
 * Shared MapLibre setup for every role's map: the free CARTO Dark Matter basemap (no key), basemap labels dimmed
 * to ink-3, no default controls (each map draws its own glass zoom pill), and camera helpers that jump instead of
 * fly under reduced motion.
 */

const fallbackStyle = (dark: boolean): StyleSpecification => ({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': dark ? MAP_NIGHT : '#EEF2EE' } }] })

/** CARTO Dark Matter on dark, OpenFreeMap Positron on light; a plain background if neither answers in 4 s. */
export async function loadStyle(dark = true): Promise<StyleSpecification | string> {
  const url = dark ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json' : 'https://tiles.openfreemap.org/styles/positron'
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 4000)
    const res = await fetch(url, { signal: ctrl.signal })
    clearTimeout(t)
    if (!res.ok) throw new Error('style')
    return url
  } catch {
    return fallbackStyle(dark)
  }
}

/** Basemap place and road names in ink-3, so the data reads first. */
export function dimLabels(m: maplibregl.Map) {
  for (const l of m.getStyle().layers ?? []) {
    if (l.type !== 'symbol') continue
    try {
      m.setPaintProperty(l.id, 'text-color', MAP_LABEL)
      m.setPaintProperty(l.id, 'text-halo-color', MAP_NIGHT)
    } catch { /* layer without text */ }
  }
}

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** Camera move: easeTo (500–700 ms) normally, an instant jump under reduced motion. */
export function moveCamera(m: maplibregl.Map, to: { center?: [number, number]; zoom?: number }, duration = 600) {
  if (reducedMotion()) m.jumpTo(to)
  else m.easeTo({ ...to, duration, essential: true })
}

export function zoomBy(m: maplibregl.Map, delta: number) {
  if (reducedMotion()) m.setZoom(m.getZoom() + delta)
  else m.easeTo({ zoom: m.getZoom() + delta, duration: 250 })
}

export interface BaseOptions { center?: [number, number]; zoom?: number; bounds?: LngLatBoundsLike; padding?: number | { top: number; right: number; bottom: number; left: number }; minZoom?: number; maxZoom?: number; dark?: boolean }

/**
 * Create a map inside `container`; resolves once the style is parsed (layers can be added immediately), or null if
 * `cancelled()` turned true first. Each map gets its own child element, so a map being torn down (React's dev
 * double-mount, fast navigation) can never disturb the one replacing it in the same container.
 */
export async function createBaseMap(container: HTMLElement, o: BaseOptions, cancelled: () => boolean = () => false): Promise<maplibregl.Map | null> {
  const style = await loadStyle(o.dark ?? true)
  if (cancelled()) return null
  const host = document.createElement('div')
  host.className = 'absolute inset-0'
  container.appendChild(host)
  const m = new maplibregl.Map({
    container: host, style,
    ...(o.bounds ? { bounds: o.bounds, fitBoundsOptions: { padding: o.padding ?? 40 } } : { center: o.center, zoom: o.zoom }),
    minZoom: o.minZoom ?? 9, maxZoom: o.maxZoom ?? 15.5,
    attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
  })
  m.on('remove', () => host.remove())
  // Requests cancelled by remove() surface as AbortErrors; anything else is still reported.
  m.on('error', (e) => { if ((e.error as Error | undefined)?.name !== 'AbortError') console.error(e.error) })
  m.touchZoomRotate.disableRotation()
  await new Promise<void>((resolve) => {
    if (m.isStyleLoaded()) resolve()
    else m.once('style.load', () => resolve())
  })
  if (cancelled()) { m.remove(); return null }
  dimLabels(m)
  return m
}
