import clsx from 'clsx'
import { Box, Camera, Check, CloudRain, Eye, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, Dropdown, Explain, FreshLine, Segmented, Switch } from '../components/ui'
import { DEMO_RUN_ID } from '../data/city'
import { addDays } from '../data/community'
import { dayDate } from '../lib/format'
import { AquiferSim, SIM_SWATCH, type View, type WellStatus } from '../sim/aquifer'
import { makeStory, type StoryWell } from '../sim/story'
import { AS_OF } from '../data/city'
import { factsFor } from '../data/facts'
import { COMMUNITIES, borewellsOf, communityInfo, resilienceOf } from '../data/community'
import { useStore } from '../lib/store'

const daysFromToday = (iso: string) => Math.max(0, Math.round((new Date(iso + 'T00:00:00').getTime() - new Date(AS_OF + 'T00:00:00').getTime()) / 86400000))

const TONE: Record<WellStatus, 'green' | 'amber' | 'red' | 'brand'> = { Running: 'green', 'At risk': 'amber', Dry: 'red', Recovered: 'brand' }
// HUD status colours: fixed meaning scale (running = aqua, at risk = amber, dry = critical)
const HUD_TONE: Record<WellStatus, string> = { Running: 'text-risk-low', 'At risk': 'text-risk-med', Dry: 'text-risk-crit', Recovered: 'text-risk-low' }
const GLASS = 'border border-line bg-night/60 backdrop-blur-[12px]'

export default function Simulation() {
  // The selected community's scenario: its hex forecast, borewells and failure windows (src/sim/story.ts)
  const { communityId, setCommunity } = useStore()
  const S = useMemo(() => makeStory(communityId), [communityId])
  const F = useMemo(() => factsFor(communityId), [communityId])
  const info = communityInfo(communityId)
  const { FAN, HORIZON, ONSET, WELLS, rainy, wellsAt } = S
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
  // A new community starts from today, paused. Reset during render (not in an effect), so a play-loop frame
  // can't slip a stale day in between the reset and the next commit.
  const [shownId, setShownId] = useState(communityId)
  if (shownId !== communityId) { setShownId(communityId); setPlaying(false); setDay(0) }

  // Clamp to the forecast range: FAN has days 0..HORIZON only.
  const d = Math.max(0, Math.min(HORIZON, Math.floor(day)))
  const f = FAN[d]
  const pitsGain = pits && d > ONSET ? Math.min(0.6, (d - ONSET) * 0.012) : 0 // illustrative recharge credit
  const dtw = +(f.p50 - pitsGain).toFixed(2)
  const monsoon = d >= ONSET
  const raining = rainy(d)
  const wells: StoryWell[] = useMemo(() => wellsAt(d, stagger, dtw), [wellsAt, d, stagger, dtw])


  // The scene builds each well's geometry once (ids repeat across communities), so a new community gets a fresh scene
  useEffect(() => {
    if (!host.current) return
    let relabelRaf = 0
    try {
      const c = document.createElement('canvas')
      if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('no webgl')
      sim.current = new AquiferSim(host.current, { night: true })
      // The scene's building and sump labels are written for Green Meadows; relabel them for this community.
      // The label layer only reaches the DOM on the scene's first frames, so retry for a few frames (DOM only).
      const root = host.current
      let tries = 0
      const relabel = () => {
        const title = root.querySelector<HTMLElement>('.sim-label-title')
        const sump = [...root.querySelectorAll<HTMLElement>('.sim-label')].find((e) => e.textContent?.startsWith('Sump'))
        if (title) {
          const bEl = document.createElement('b'); bEl.textContent = info.name
          const sp = document.createElement('span'); sp.textContent = `${info.flats} flats · ${info.locality}`
          title.replaceChildren(bEl, sp)
        }
        if (sump) sump.textContent = `Sump · ${info.sump_kl} kL`
        root.querySelector('canvas')?.setAttribute('aria-label', `3D cutaway of the aquifer under ${info.name}`)
        if ((!title || !sump) && ++tries < 120) relabelRaf = requestAnimationFrame(relabel)
      }
      relabelRaf = requestAnimationFrame(relabel)
    } catch {
      setWebgl(false)
    }
    return () => { cancelAnimationFrame(relabelRaf); sim.current?.dispose(); sim.current = null }
  }, [communityId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    sim.current?.update({ dtw, p05: f.p05 - pitsGain, p95: f.p95 - pitsGain, wells, stagger, raining, monsoon, pits, showRange, showCones, labels })
  }, [dtw, f, pitsGain, wells, stagger, raining, monsoon, pits, showRange, showCones, labels])

  useEffect(() => { sim.current?.setView(view) }, [view, communityId])

  // Timeline: about 30 seconds for 26 weeks at 1×. Time accumulates in a local; React only hears about whole days.
  const dayNow = useRef(day)
  dayNow.current = day
  useEffect(() => {
    if (!playing) return
    let raf = 0
    // Start the clock from the first frame's own timestamp: a rAF timestamp can be earlier than
    // performance.now() at effect time, which gave a negative dt, day -1 and FAN[-1] (a crash).
    let last = -1
    let pos = dayNow.current
    const step = (t: number) => {
      const dt = last < 0 ? 0 : Math.max(0, (t - last) / 1000)
      last = t
      pos = Math.min(HORIZON, pos + dt * 6 * +speed)
      const whole = Math.floor(pos)
      if (whole !== dayNow.current) { dayNow.current = whole; setDay(whole) }
      if (pos >= HORIZON) { setPlaying(false); return }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, HORIZON])

  // One marker per failure day: wells failing on the same day share a label ("BW1, BW2 median failure")
  const WELL_MARKERS = Object.values(
    borewellsOf(communityId).filter((w) => WELLS.some((x) => x.id === w.id) && w.win_p50 != null).reduce<Record<string, { day: number; short: string; first: boolean }>>((acc, w) => {
      const short = w.name.replace('Borewell ', 'BW'), first = w.name === F.firstWell
      // while staggering, the first well's marker moves, so it stays separate
      const k = first && stagger ? 'first' : String(w.win_p50)
      acc[k] = acc[k] ? { ...acc[k], short: `${acc[k].short}, ${short}` } : { day: w.win_p50!, short, first }
      return acc
    }, {}),
  )
  const firstFail = F.firstWellDays.p50
  const markers = [
    { day: daysFromToday(resilienceOf(communityId).order_by), label: 'Order tankers' },
    ...WELL_MARKERS.map((w) => ({ day: Math.max(0, Math.min(HORIZON, (w.day ?? HORIZON) + (stagger && w.first ? F.staggerGain.p50 : 0))), label: `${w.short} median failure` })),
    { day: ONSET, label: 'Monsoon' },
  ].sort((a, b) => a.day - b.day)
  // Two label rows: a marker closer than 14% of the timeline to the previous one on its row drops to the next row
  const lastOnRow = [-Infinity, -Infinity]
  const placed = markers.map((m) => {
    const row = m.day - lastOnRow[0] >= HORIZON * 0.14 ? 0 : 1
    lastOnRow[row] = m.day
    const x = m.day / HORIZON
    return { ...m, row, align: x < 0.06 ? 'start' : x > 0.9 ? 'end' : 'center' }
  })

  return (
    <div>
      <h1 className="sr-only">3D twin: see the water table move under {info.name}</h1>

      {/* The canvas takes the full content width; every control floats on it in glass */}
      <div className="relative h-[calc(100vh-160px)] min-h-[560px] overflow-hidden rounded-[20px] border border-line bg-night">
        {/* `isolate`: the 3D labels set their own z-index; keep them under the glass controls */}
        <div ref={host} className="absolute inset-0 isolate" />
        {!webgl && (
          <div className="absolute inset-0 grid place-items-center p-8 text-center">
            <div><Box size={28} className="mx-auto text-ink-3" /><p className="mt-3 text-md font-medium text-ink">3D view needs WebGL</p><p className="mt-1 text-sm text-ink-2">Turn on hardware acceleration in your browser settings, or try another browser.</p></div>
          </div>
        )}

        {/* Toolbar (top-left) */}
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center gap-1.5 sm:right-auto">
          <div className={clsx(GLASS, 'flex flex-wrap items-center gap-1.5 rounded-[22px] p-1.5')}>
            {/* keyed on the community, so it closes (remounts) once one is picked */}
            <Dropdown key={communityId} label="Community" id="sim-community">
              <ul className="space-y-0.5" role="list">
                {COMMUNITIES.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setCommunity(c.id)}
                      aria-current={c.id === communityId}
                      className={clsx('flex w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left text-sm transition-colors duration-150', c.id === communityId ? 'bg-white/[0.06] text-slate' : 'text-slate-2 hover:bg-white/[0.04] hover:text-slate')}
                    >
                      <span className="min-w-0"><span className="block truncate font-medium">{c.name}</span><span className="block truncate text-[12px] text-muted">{c.locality}</span></span>
                      {c.id === communityId && <Check size={15} className="shrink-0 text-accent" aria-hidden />}
                    </button>
                  </li>
                ))}
              </ul>
            </Dropdown>
            <span className="mx-0.5 hidden h-6 w-px bg-line sm:block" aria-hidden />
            <Button variant="primary" size="sm" icon={playing ? Pause : Play} onClick={() => { if (day >= HORIZON) setDay(0); setPlaying(!playing) }} className="w-[104px]">{playing ? 'Pause' : day >= HORIZON ? 'Replay' : 'Play'}</Button>
            <Segmented label="Playback speed" value={speed} onChange={setSpeed} options={[{ value: '1', label: '1×' }, { value: '2', label: '2×' }, { value: '4', label: '4×' }]} />
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setPlaying(false); setDay(0) }}>Reset</Button>
            <span className="mx-0.5 hidden h-6 w-px bg-line sm:block" aria-hidden />
            <Dropdown label="Try a change" id="sim-change">
              <div className="space-y-2.5">
                <Switch id="sim-stagger" on={stagger} onChange={setStagger} label="Stagger the borewell pumps" sub={`Cones stop overlapping; ${F.firstWell} lasts longer`} />
                <Switch id="sim-pits" on={pits} onChange={setPits} label="Three recharge pits" sub="Feed rain into the aquifer once the monsoon starts" />
              </div>
            </Dropdown>
            <Dropdown label="Show" id="sim-show">
              <div className="space-y-2.5">
                <div>
                  <p className="hud mb-2 text-muted">Camera</p>
                  <Segmented<View> label="Camera" value={view} onChange={setView} options={[{ value: 'overview', label: 'Overview' }, { value: 'section', label: 'Cross-section' }, { value: 'well', label: F.firstWellShort || 'Borewell' }]} />
                </div>
                <Switch id="sim-range" on={showRange} onChange={setShowRange} label="Forecast range (P5–P95)" sub="Ghost layers above and below the median" />
                <Switch id="sim-cones" on={showCones} onChange={setShowCones} label="Drawdown cones" sub="Water pulled down around pumping wells" />
                <Switch id="sim-labels" on={labels} onChange={setLabels} label="Labels" />
              </div>
            </Dropdown>
          </div>
        </div>

        {/* Context (top-right) */}
        <div className="pointer-events-none absolute right-3 top-3 hidden flex-col items-end gap-2 xl:flex">
          <div className={clsx(GLASS, 'hud rounded-full px-4 py-2.5 text-slate-2')}>{info.name} <span className="text-muted">· Simulated</span></div>
          {stagger && <div className={clsx(GLASS, 'hud rounded-full px-3.5 py-2 text-slate-2')}>Staggered: {WELLS.map((w, i) => `${w.name.replace('Borewell ', 'BW')} ${['06:00–09:00', '17:00–20:00', '11:00–14:00', '21:00–24:00'][i] ?? ''}`).join(' · ')}</div>}
        </div>

        {/* Timeline + HUD (bottom) */}
        <div className={clsx(GLASS, 'absolute inset-x-3 bottom-3 z-10 rounded-[20px] px-4 pb-3 pt-3 sm:px-5')}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-live="off">
            <p className="hud text-slate">Day <span className="num">{d}</span> of {HORIZON} <span className="text-muted">·</span> {dayDate(addDays(AS_OF, d))}</p>
            <span className="flex items-center gap-2">
              <Badge tone={monsoon ? 'info' : 'amber'}>{monsoon ? 'Monsoon' : 'Dry season'}</Badge>
              {raining && <Badge tone="info"><CloudRain size={14} /> Raining</Badge>}
            </span>
            <p className="hud text-muted">Water table <span className="text-aqua">{(f.p05 - pitsGain).toFixed(1)}–{(f.p95 - pitsGain).toFixed(1)} m</span> · median <span className="text-slate">{dtw.toFixed(1)} m</span></p>
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {wells.slice().sort((a, b) => a.name.localeCompare(b.name)).map((w) => (
                <li key={w.id} className={clsx('hud flex items-center gap-1.5', HUD_TONE[w.status])}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden /><span className="text-slate-2">{w.name.replace('Borewell ', 'BW')}</span> {w.status}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative mt-2 pb-14">
            <label htmlFor="sim-day" className="sr-only">Forecast day</label>
            <input id="sim-day" type="range" min={0} max={HORIZON} step={1} value={d} onChange={(e) => { setPlaying(false); setDay(+e.target.value) }} className="w-full" />
            {placed.map((m) => (
              <button key={m.label} onClick={() => { setPlaying(false); setDay(m.day) }} className={clsx('group absolute top-7', m.align === 'start' ? 'text-left' : m.align === 'end' ? '-translate-x-full text-right' : '-translate-x-1/2 text-center')} style={{ left: `${(m.day / HORIZON) * 100}%` }} title={`Jump to day ${m.day}: ${m.label}`}>
                <span className={clsx('block w-px bg-line-strong transition-colors duration-150 group-hover:bg-accent', m.row ? 'h-[26px]' : 'h-2.5', m.align === 'center' && 'mx-auto', m.align === 'end' && 'ml-auto')} />
                <span className="hud mt-0.5 hidden whitespace-nowrap text-[10px] text-muted transition-colors duration-150 group-hover:text-slate sm:block">{m.label} · {m.day}</span>
                <span className="hud mt-0.5 block text-[10px] text-muted sm:hidden">{m.day}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* What you're seeing: plain words for this community */}
      <section aria-label="What you're seeing" className="glass-top mt-5 rounded-[20px] border border-line bg-surface px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-md font-semibold text-slate">What you're seeing: {info.name}, {info.locality}</p>
            <FreshLine className="mt-1" iso={DEMO_RUN_ID} label="Forecast run" />
          </div>
          <span className="flex flex-wrap gap-1.5"><Badge tone="brand">Observed</Badge><Badge tone="info">Model estimate</Badge><Badge tone="amber">Simulated</Badge></span>
        </div>
        <ul className="mt-3 space-y-1.5 text-[15px] leading-relaxed text-slate-2">
          <li><span className="font-medium text-aqua">The blue band</span> is the water-table forecast for this neighbourhood, built from real monitoring wells nearby: {FAN[0].p50.toFixed(1)} m below ground today, about {FAN[Math.min(ONSET, FAN.length - 1)].p50.toFixed(1)} m by the monsoon.</li>
          <li><span className="font-medium text-slate">The poles are the {F.wellCount} borewells</span>, which run dry when the water falls below the pump. {firstFail != null
            ? <>First: {F.firstWell} (pump at {F.firstWellIntake} m), around {dayDate(addDays(AS_OF, firstFail))}.</>
            : <>None is expected to run dry before the forecast ends; {F.firstWell} (pump at {F.firstWellIntake} m) is closest.</>}</li>
          <li>Press <span className="font-medium text-slate">Play</span> to run from today to the monsoon, and use <span className="font-medium text-slate">Try a change</span> to test actions.</li>
        </ul>
      </section>

      {/* Below the canvas: borewell details, legend, explanations (unchanged content) */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title="Borewells" subtitle="Status follows the model's median failure day">
          <ul className={clsx('grid gap-3', wells.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
            {wells.map((w) => (
              <li key={w.id} className="rounded-[14px] bg-canvas p-3.5">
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
        <Card title="Legend">
          <ul className="space-y-2.5 text-sm text-slate-2">
            <li className="flex items-center gap-3"><span className="h-4 w-6 rounded" style={{ background: SIM_SWATCH.topsoil }} />Topsoil and fill (0–3 m)</li>
            <li className="flex items-center gap-3"><span className="h-4 w-6 rounded" style={{ background: SIM_SWATCH.weathered }} />Weathered granite (3–22 m)</li>
            <li className="flex items-center gap-3"><span className="h-4 w-6 rounded" style={{ background: SIM_SWATCH.fractured }} />Fractured granite (22 m and deeper)</li>
            <li className="flex items-center gap-3"><span className="h-4 w-6 rounded" style={{ background: SIM_SWATCH.water }} />Saturated zone (groundwater)</li>
            <li className="flex items-center gap-3"><span className="h-4 w-6 rounded border border-dashed border-emerald bg-teal/20" />Forecast range P5–P95</li>
            <li className="flex items-center gap-3"><span className="h-3 w-3 rounded-full bg-risk-low" /><span className="h-3 w-3 rounded-full bg-risk-med" /><span className="h-3 w-3 rounded-full bg-risk-crit" />Running · at risk · dry</li>
          </ul>
        </Card>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <Explain><b>Why {F.firstWell} {firstFail != null ? 'fails first' : 'is closest to failing'}:</b> its pump sits at {F.firstWellIntake} m{F.firstIsShallowest ? `, the shallowest of the ${F.wellCount}` : ''}. When the other wells pump at the same time their cones overlap and pull the water at {F.firstWell} down further.</Explain>
        <Explain><b>Staggering</b> keeps the same daily volume but runs the pumps at different hours, so each cone recovers. It delays {F.firstWell}'s failure by a median {F.staggerGain.p50} days (likely {F.staggerGain.p10}–{F.staggerGain.p90}).</Explain>
        <Explain><Eye size={14} className="mr-1 inline" /><b>Vertical scale is exaggerated</b> so metres of change are visible. Layers, depths and well positions are illustrative; the water-table path is the median forecast for this hex. <Camera size={14} className="ml-1 inline" /> Drag to rotate, scroll to zoom.</Explain>
      </div>
    </div>
  )
}
