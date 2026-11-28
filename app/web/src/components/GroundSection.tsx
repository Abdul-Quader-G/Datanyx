import clsx from 'clsx'
import { useEffect, useState } from 'react'

/*
 * Hero illustration: a cross-section of the ground under a Hyderabad street.
 * On first load the water table sinks; as it passes each pump, that borewell switches to "Running dry".
 * Only transform (water layer) and opacity (status labels) animate. Reduced motion shows the final state.
 */

// Drawing coordinates (viewBox units).
const W = 520
const H = 420
const SURFACE = 110 // ground level = 0 m
const PX_PER_M = 2.1
const WATER_START = 165 // ≈ 26 m below ground
const WATER_DROP = 90 // sinks to ≈ 69 m below ground

// Motion. The sink is a one-off explanatory animation, so it may run long; the curve is the strong ease-in-out.
const START_DELAY = 500 // lets the hero text land first (4 × 40 ms stagger + 300 ms)
const SINK_MS = 5000
const EASE: [number, number, number, number] = [0.77, 0, 0.175, 1]

type Anchor = 'above' | 'below'
const WELLS: { name: string; depth: number; x: number; label: Anchor }[] = [
  { name: 'Borewell 1', depth: 120, x: 150, label: 'above' },
  { name: 'Borewell 2', depth: 46, x: 290, label: 'above' },
  { name: 'Borewell 3', depth: 60, x: 430, label: 'below' },
]
const pumpY = (depth: number) => SURFACE + depth * PX_PER_M
const goesDry = (depth: number) => pumpY(depth) < WATER_START + WATER_DROP

/** Time fraction (0–1) at which a cubic-bezier easing reaches `progress`. */
function timeAt(progress: number, [x1, y1, x2, y2] = EASE) {
  const b = (s: number, a: number, c: number) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * c + s * s * s
  let lo = 0, hi = 1
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (b(mid, y1, y2) < progress) lo = mid
    else hi = mid
  }
  return b((lo + hi) / 2, x1, x2)
}

const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
let played = false // once per page load; returning to the landing page shows the final state

const pct = (v: number, total: number) => `${(v / total) * 100}%`

// Soft wavy top edge for the water band.
const WAVE = (() => {
  let d = `M0 ${WATER_START}`
  for (let x = 0; x < W; x += 65) d += ` q 16.25 -5 32.5 0 t 32.5 0`
  return `${d} L${W} ${H} L0 ${H} Z`
})()

export default function GroundSection() {
  const [settled] = useState(() => played || prefersReduced())
  const [sunk, setSunk] = useState(settled)
  const [dry, setDry] = useState<boolean[]>(() => WELLS.map((w) => settled && goesDry(w.depth)))

  useEffect(() => {
    if (settled) return
    played = true
    // Two frames so the start position is painted before the transition target is set.
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setSunk(true)) })
    const timers = WELLS.map((w, i) => {
      if (!goesDry(w.depth)) return 0
      const at = START_DELAY + SINK_MS * timeAt((pumpY(w.depth) - WATER_START) / WATER_DROP)
      return window.setTimeout(() => setDry((d) => d.map((v, j) => (j === i ? true : v))), at)
    })
    return () => { cancelAnimationFrame(raf); timers.forEach((t) => t && clearTimeout(t)) }
  }, [settled])

  return (
    <figure className="min-w-0">
      <p className="sr-only">
        Illustration of three borewells drilled into Hyderabad's hard rock. As the water table falls, the 46 m and 60 m borewells run dry while the 120 m borewell keeps pumping.
      </p>
      <div aria-hidden className="relative aspect-[52/42] w-full overflow-hidden rounded-card border border-line bg-surface shadow-card">
        {/* Sky, buildings and dry ground */}
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
          <rect width={W} height={SURFACE} fill="#EAF4F2" />
          {/* Apartment, small houses, tree, house, mid-rise */}
          <g fill="#A5BBA8">
            <rect x="112" y="34" width="76" height="76" rx="2" />
            <rect x="392" y="56" width="76" height="54" rx="2" />
            <rect x="24" y="80" width="40" height="30" />
            <polygon points="20,82 44,64 68,82" />
          </g>
          <g fill="#D3E6DC">
            <rect x="252" y="74" width="76" height="36" />
            <polygon points="244,76 290,50 336,76" />
            <rect x="200" y="86" width="34" height="24" />
            <rect x="346" y="82" width="30" height="28" />
            <rect x="486" y="78" width="30" height="32" />
          </g>
          <circle cx="86" cy="88" r="13" fill="#D3E6DC" />
          <rect x="84" y="96" width="4" height="14" fill="#A5BBA8" />
          <g fill="#E8F0EC">
            {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => <rect key={`a${r}${c}`} x={122 + c * 22} y={44 + r * 16} width="12" height="8" rx="1" />))}
            {[0, 1].map((r) => [0, 1, 2].map((c) => <rect key={`m${r}${c}`} x={402 + c * 22} y={66 + r * 18} width="12" height="9" rx="1" />))}
            <rect x="270" y="84" width="12" height="10" rx="1" />
            <rect x="298" y="84" width="12" height="10" rx="1" />
          </g>
          {/* Ground layers: soil, weathered rock, granite (Hyderabad is a hard-rock aquifer) */}
          <rect y={SURFACE} width={W} height="30" fill="#D3DCD5" />
          <rect y="140" width={W} height="90" fill="#A5BBA8" />
          <rect y="230" width={W} height={H - 230} fill="#64736E" />
          <g stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5" fill="none" strokeLinecap="round">
            <path d="M40 260 l30 22 l-8 30 l26 24" />
            <path d="M210 250 l-14 34 l22 18 l-6 40" />
            <path d="M350 300 l28 -14 l20 26 l34 -8" />
            <path d="M470 250 l-18 30 l14 36" />
          </g>
          <rect y={SURFACE - 1} width={W} height="2" fill="#3F524F" fillOpacity="0.25" />
        </svg>

        {/* Water table. The whole layer translates by a % of its own height, so SVG and label stay in sync. */}
        <div
          className="absolute inset-0 transition-transform delay-500 duration-[5000ms] ease-in-out-strong"
          style={{ transform: sunk ? `translateY(${pct(WATER_DROP, H)})` : 'translateY(0)' }}
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
            <path d={WAVE} fill="#6DABA4" fillOpacity="0.82" />
            <path d={WAVE.split(' L')[0]} fill="none" stroke="#EAF4F2" strokeOpacity="0.7" strokeWidth="2" />
          </svg>
          <span className="absolute left-2 -translate-y-[calc(100%+4px)] rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-forest" style={{ top: pct(WATER_START, H) }}>
            Water table
          </span>
        </div>

        {/* Borewells and pumps, drawn over the water */}
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
          {WELLS.map((w) => {
            const y = pumpY(w.depth)
            return (
              <g key={w.name}>
                <line x1={w.x} y1={SURFACE} x2={w.x} y2={y - 8} stroke="#3F524F" strokeWidth="2.5" />
                <rect x={w.x - 6} y={SURFACE - 7} width="12" height="7" rx="1.5" fill="#253A38" />
                <rect x={w.x - 4.5} y={y - 9} width="9" height="18" rx="2.5" fill="#253A38" />
              </g>
            )
          })}
        </svg>

        {/* Layer labels */}
        {[['Soil', 125], ['Weathered rock', 215], ['Granite', 400]].map(([t, y]) => (
          <span key={t} className="absolute right-2 -translate-y-1/2 rounded-full bg-surface/80 px-2 py-0.5 text-xs text-slate-2" style={{ top: pct(y as number, H) }}>{t}</span>
        ))}

        {/* Pump status chips */}
        {WELLS.map((w, i) => {
          const y = pumpY(w.depth)
          return (
            <div
              key={w.name}
              className={clsx('absolute -translate-x-1/2 whitespace-nowrap rounded-ctl border border-line bg-surface px-2.5 py-1.5 shadow-card', w.label === 'above' && '-translate-y-full')}
              style={{ left: pct(w.x, W), top: pct(w.label === 'above' ? y - 14 : y + 14, H) }}
            >
              <p className="num text-xs font-semibold text-slate">{w.name} · {w.depth} m</p>
              <p className="grid text-xs">
                <span className={clsx('col-start-1 row-start-1 inline-flex items-center gap-1.5 text-risk-low transition-opacity duration-150 ease-out-strong', dry[i] ? 'opacity-0' : 'opacity-100')}>
                  <span className="h-1.5 w-1.5 rounded-full bg-risk-low" />Pumping
                </span>
                <span className={clsx('col-start-1 row-start-1 inline-flex items-center gap-1.5 font-medium text-risk-high transition-opacity duration-150 ease-out-strong', dry[i] ? 'opacity-100' : 'opacity-0')}>
                  <span className="h-1.5 w-1.5 rounded-full bg-risk-high" />Running dry
                </span>
              </p>
            </div>
          )
        })}
      </div>
      <figcaption className="mt-3 text-xs text-muted">Illustration: as the water table falls, shallow borewells fail first.</figcaption>
    </figure>
  )
}
