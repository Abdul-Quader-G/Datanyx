import clsx from 'clsx'
import { Box, Camera, CloudRain, Eye, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, DataKind, Explain, Fresh, PageHeader, Segmented, Switch } from '../components/ui'
import { DEMO_RUN_ID } from '../data/city'
import { addDays, buildFanChart } from '../data/community'
import { dayDate } from '../lib/format'
import { AquiferSim, type View, type WellInput, type WellStatus } from '../sim/aquifer'

const ONSET = 92 // median monsoon onset, days after 8 Mar (≈ 8 June)
const HORIZON = 182
const FAN = buildFanChart().forecast

// Positions in scene units (1 unit = 10 m). BW2 and BW3 are 70 m apart (spec §12.1).
const WELLS = [
  { id: 'BW2', name: 'Borewell 2', x: 4, z: -4, intake: 46, depth: 58 },
  { id: 'BW3', name: 'Borewell 3', x: 11, z: -4, intake: 60, depth: 85 },
  { id: 'BW1', name: 'Borewell 1', x: -15, z: -5, intake: 120, depth: 150 },
]

/** Status follows the model's failure windows (spec §6.6, §12.2) so the scene matches the rest of the app. */
function statusOf(id: string, day: number, stagger: boolean, dtw: number): WellStatus {
  if (id === 'BW1') return 'Running'
  const [risk, fail] = id === 'BW2' ? [21, stagger ? 52 : 41] : [63, stagger ? 124 : 118]
  if (day < risk) return 'Running'
  if (day < fail) return 'At risk'
  if (day > ONSET + 20 && dtw < (id === 'BW2' ? 39 : 52)) return 'Recovered'
  return 'Dry'
}

function rainy(day: number) {
  if (day === 70 || day === 71) return true // isolated pre-monsoon storm
  if (day < ONSET) return false
  const x = Math.sin(day * 12.9898) * 43758.5453
  return x - Math.floor(x) < 0.62
}

const TONE: Record<WellStatus, 'green' | 'amber' | 'red' | 'brand'> = { Running: 'green', 'At risk': 'amber', Dry: 'red', Recovered: 'brand' }

export default function Simulation() {
  const host = useRef<HTMLDivElement>(null)
  const sim = useRef<AquiferSim | null>(null)
  const [webgl, setWebgl] = useState(true)
  const [day, setDay] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<'1' | '2' | '4'>('1')
  const [stagger, setStagger] = useState(false)
  const [pits, setPits] = useState(false)
  const [showRange, setShowRange] = useState(true)
  const [showCones, setShowCones] = useState(true)
  const [labels, setLabels] = useState(true)
  const [view, setView] = useState<View>('overview')

  const d = Math.min(HORIZON, Math.floor(day))
  const f = FAN[d]
  const pitsGain = pits && d > ONSET ? Math.min(0.6, (d - ONSET) * 0.012) : 0 // illustrative recharge credit
  const dtw = +(f.p50 - pitsGain).toFixed(2)
  const monsoon = d >= ONSET
  const raining = rainy(d)
  const wells: (WellInput & { h: number; peak: number })[] = useMemo(() => {
    const st = WELLS.map((w) => statusOf(w.id, d, stagger, dtw))
    const bw2On = st[0] !== 'Dry', bw3On = st[1] !== 'Dry'
    return WELLS.map((w, i) => {
      // Peak drawdown at the well (spec §12.2): 4.5 m when BW2 and BW3 pump together, 2.1 m when staggered or alone.
      const together = !stagger && bw2On && bw3On
      const peak = w.id === 'BW1' ? 1.8 : st[i] === 'Dry' ? 0 : together ? 4.5 : 2.1
      const s0 = w.id === 'BW1' ? 1.8 : together ? 3.9 : 2.1
      return { ...w, status: st[i], s0, peak, h: Math.max(0, +(w.intake - (dtw + peak)).toFixed(1)) }
    })
  }, [d, stagger, dtw])

  useEffect(() => {
    if (!host.current) return
    try {
      const c = document.createElement('canvas')
      if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('no webgl')
      sim.current = new AquiferSim(host.current)
    } catch {
      setWebgl(false)
    }
    return () => { sim.current?.dispose(); sim.current = null }
  }, [])

  useEffect(() => {
    sim.current?.update({ dtw, p05: f.p05 - pitsGain, p95: f.p95 - pitsGain, wells, stagger, raining, monsoon, pits, showRange, showCones, labels })
  }, [dtw, f, pitsGain, wells, stagger, raining, monsoon, pits, showRange, showCones, labels])

  useEffect(() => { sim.current?.setView(view) }, [view])

  // Timeline: about 30 seconds for 26 weeks at 1×.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const step = (t: number) => {
      const dt = (t - last) / 1000
      last = t
      setDay((x) => {
        const n = x + dt * 6 * +speed
        if (n >= HORIZON) { setPlaying(false); return HORIZON }
        return n
      })
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed])

  const markers = [
    { day: 4, label: 'Order tankers' },
    { day: stagger ? 52 : 41, label: 'Borewell 2 median failure' },
    { day: ONSET, label: 'Monsoon onset' },
    { day: stagger ? 124 : 118, label: 'Borewell 3 median failure' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="3D Aquifer Simulation · Green Meadows"
        title="See the water table move"
        meta={<><Fresh iso={DEMO_RUN_ID} label="Forecast run" /><DataKind kind="Forecast" /><DataKind kind="Synthetic" /></>}
        actions={<Segmented<View> label="Camera" value={view} onChange={setView} options={[{ value: 'overview', label: 'Overview' }, { value: 'section', label: 'Cross-section' }, { value: 'well', label: 'Borewell 2' }]} />}
      >
        A cutaway of the hard-rock aquifer under Green Meadows. Press play to run the median forecast through the dry season and the monsoon. Drag to rotate, scroll to zoom.
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          <div className="relative h-[640px] overflow-hidden rounded-card border border-line bg-[#EAF1EF] shadow-card">
            <div ref={host} className="absolute inset-0" />
            {!webgl && (
              <div className="absolute inset-0 grid place-items-center p-8 text-center">
                <div><Box size={28} className="mx-auto text-muted" /><p className="mt-3 text-md font-medium text-slate">3D view needs WebGL</p><p className="mt-1 text-sm text-muted">Turn on hardware acceleration in your browser settings, or try another browser.</p></div>
              </div>
            )}
            <div className="pointer-events-none absolute left-4 top-4 rounded-card border border-line bg-surface/95 px-4 py-3 shadow-lift backdrop-blur">
              <p className="text-[13px] text-muted">Day {d} of {HORIZON}</p>
              <p className="text-xl font-semibold text-slate">{dayDate(addDays('2027-03-08', d))}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Badge tone={monsoon ? 'info' : 'amber'}>{monsoon ? 'Monsoon' : 'Dry season'}</Badge>
                {raining && <Badge tone="info"><CloudRain size={14} /> Raining</Badge>}
              </div>
              <p className="mt-2.5 text-[13px] text-muted">Water table, P5–P95</p>
              <p className="num text-md font-semibold text-slate">{(f.p05 - pitsGain).toFixed(1)}–{(f.p95 - pitsGain).toFixed(1)} m <span className="font-normal text-muted">median {dtw.toFixed(1)} m</span></p>
            </div>
            {stagger && (
              <div className="pointer-events-none absolute right-4 top-4 rounded-ctl bg-surface/95 px-3 py-2 text-[13px] text-slate-2 shadow-lift">Staggered: Borewell 2 06:00–09:00 · Borewell 3 17:00–20:00</div>
            )}
          </div>

          <Card bodyClass="!pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" icon={playing ? Pause : Play} onClick={() => { if (day >= HORIZON) setDay(0); setPlaying(!playing) }} className="w-28">{playing ? 'Pause' : day >= HORIZON ? 'Replay' : 'Play'}</Button>
              <Button variant="ghost" icon={RotateCcw} onClick={() => { setPlaying(false); setDay(0) }}>Reset</Button>
              <Segmented label="Playback speed" value={speed} onChange={setSpeed} options={[{ value: '1', label: '1×' }, { value: '2', label: '2×' }, { value: '4', label: '4×' }]} />
              <span className="ml-auto text-sm text-muted">About 6 forecast days per second at 1×</span>
            </div>
            <div className="relative mt-6 pb-12">
              <label htmlFor="sim-day" className="sr-only">Forecast day</label>
              <input id="sim-day" type="range" min={0} max={HORIZON} step={1} value={d} onChange={(e) => { setPlaying(false); setDay(+e.target.value) }} className="w-full" />
              {markers.map((m) => (
                <button key={m.label} onClick={() => { setPlaying(false); setDay(m.day) }} className="group absolute top-7 -translate-x-1/2 text-center" style={{ left: `${(m.day / HORIZON) * 100}%` }} title={`Jump to day ${m.day}`}>
                  <span className="mx-auto block h-3 w-0.5 bg-line-strong group-hover:bg-emerald" />
                  <span className="mt-1 block whitespace-nowrap text-xs text-muted group-hover:text-forest">{m.label}<br /><span className="num">day {m.day}</span></span>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Borewells" subtitle="Status follows the model's median failure day">
            <ul className="space-y-3">
              {wells.map((w) => (
                <li key={w.id} className="rounded-ctl bg-canvas p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-md font-semibold text-slate">{w.name}</span>
                    <Badge tone={TONE[w.status]}>{w.status}</Badge>
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-[13px]">
                    <div><dt className="text-muted">Pump intake</dt><dd className="num font-semibold text-slate">{w.intake} m</dd></div>
                    <div><dt className="text-muted">Drawdown</dt><dd className="num font-semibold text-slate">{w.peak} m</dd></div>
                    <div><dt className="text-muted">Water above pump</dt><dd className={clsx('num font-semibold', w.status === 'Dry' ? 'text-risk-high' : w.h < 5 ? 'text-risk-med' : 'text-slate')}>{w.status === 'Dry' ? '—' : `${w.h} m`}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Try a change">
            <div className="space-y-3">
              <Switch id="sim-stagger" on={stagger} onChange={setStagger} label="Stagger Borewells 2 and 3" sub="Cones stop overlapping; Borewell 2 lasts longer" />
              <Switch id="sim-pits" on={pits} onChange={setPits} label="Three recharge pits" sub="Feed rain into the aquifer once the monsoon starts" />
            </div>
          </Card>

          <Card title="Show">
            <div className="space-y-3">
              <Switch id="sim-range" on={showRange} onChange={setShowRange} label="Forecast range (P5–P95)" sub="Ghost layers above and below the median" />
              <Switch id="sim-cones" on={showCones} onChange={setShowCones} label="Drawdown cones" sub="Water pulled down around pumping wells" />
              <Switch id="sim-labels" on={labels} onChange={setLabels} label="Labels" />
            </div>
          </Card>

          <Card title="Legend">
            <ul className="space-y-2.5 text-sm text-slate-2">
              <li className="flex items-center gap-3"><span className="h-4 w-6 rounded bg-[#8A6A49]" />Topsoil and fill (0–3 m)</li>
              <li className="flex items-center gap-3"><span className="h-4 w-6 rounded bg-[#C8A57A]" />Weathered granite (3–22 m)</li>
              <li className="flex items-center gap-3"><span className="h-4 w-6 rounded bg-[#7F8A91]" />Fractured granite (22 m and deeper)</li>
              <li className="flex items-center gap-3"><span className="h-4 w-6 rounded bg-[#4FA3C4]" />Saturated zone (groundwater)</li>
              <li className="flex items-center gap-3"><span className="h-4 w-6 rounded border border-dashed border-emerald bg-teal/20" />Forecast range P5–P95</li>
              <li className="flex items-center gap-3"><span className="h-3 w-3 rounded-full bg-risk-low" /><span className="h-3 w-3 rounded-full bg-[#C98B2B]" /><span className="h-3 w-3 rounded-full bg-risk-high" />Running · at risk · dry</li>
            </ul>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <Explain><b>Why Borewell 2 fails first:</b> its pump sits at 46 m, only a few metres below the water table. When Borewell 3 runs at the same time, the two cones overlap and pull the water at Borewell 2 down 4.5 m.</Explain>
        <Explain><b>Staggering</b> keeps the same daily volume but runs the pumps at different hours, so each cone recovers. Drawdown at Borewell 2 falls to 2.1 m and its median failure moves from day 41 to day 52.</Explain>
        <Explain><Eye size={14} className="mr-1 inline" /><b>Vertical scale is exaggerated</b> so metres of change are visible. Layers, depths and well positions are illustrative; the water-table path is the median forecast for this hex. <Camera size={14} className="ml-1 inline" /> Drag to rotate.</Explain>
      </div>
    </div>
  )
}
