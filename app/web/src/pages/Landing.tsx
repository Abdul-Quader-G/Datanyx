import clsx from 'clsx'
import type { EChartsOption } from 'echarts'
import ReactECharts from 'echarts-for-react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link, useLocation } from 'react-router-dom'
import GroundSection from '../components/GroundSection'
import { Pill, Reveal, StoryNav, StoryPage, StoryTitle, prefersReducedMotion } from '../components/story'
import { AS_OF } from '../data/city'
import { BUNDLES, buildFanChart } from '../data/community'
import { HERO_FACTS as F, MONSOON_RATIO } from '../data/facts'
import { BRAND_NAME } from '../lib/brand'
import { formatProb, inr, shortDate } from '../lib/format'
import { ROLES } from '../lib/roles'
import { STORY } from '../lib/tokens'
import type { AquiferSim, WellStatus } from '../sim/aquifer'
import { storyFrame, type StoryFrame } from '../sim/story'

/*
 * Landing page, Story mode (DESIGN.md §7): Hero 3D -> Descend (pinned scroll story) ->
 * How it works (sticky cards) -> Built for everyone -> Final CTA -> Footer.
 */

// The hero entrance plays once per page load; coming back from a workspace shows it settled.
let heroPlayed = false
const EASE_CSS = 'cubic-bezier(0.23, 1, 0.32, 1)'

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/* ======================================================================= */
/* Bottom bar                                                              */
/* ======================================================================= */

function BottomBar({ show }: { show: boolean }) {
  return (
    <div
      aria-hidden={!show}
      className={clsx(
        'fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 transition-[transform,opacity] duration-300 ease-out-strong',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-[150%] opacity-0',
      )}
    >
      <div className="flex items-center gap-1.5 rounded-full border border-glass-line bg-night/50 p-1.5 backdrop-blur-[12px]">
        <Pill to="/login" className="px-5" tabIndex={show ? undefined : -1}>Dive in <ArrowRight size={18} aria-hidden /></Pill>
        <Pill to="/how" variant="secondary" className="px-5" tabIndex={show ? undefined : -1}>How it works</Pill>
      </div>
    </div>
  )
}

/* ======================================================================= */
/* S1 Hero + S2 Descend: one cinematic AquiferSim shared by both          */
/* ======================================================================= */

const CAPTIONS: { kicker: string; body: ReactNode }[] = [
  { kicker: `01 · ${F.name}`, body: <>This is {F.name}, {F.locality}. {F.residents.toLocaleString('en-IN')} people. {F.wellCount} borewells.</> },
  { kicker: '02 · The water table', body: <>This monsoon brought only <span className="text-amber">{Math.round(MONSOON_RATIO * 100)}% of normal rain</span>. The water under them is falling about <span className="text-amber">{F.declinePerMonth.toFixed(1)} m every month</span>.</> },
  { kicker: `03 · ${F.firstWell}`, body: F.firstWellDays.p50 != null
    ? <>{F.firstWell} runs dry in about <span className="text-amber">{F.firstWellDays.p50} days</span> (likely {F.firstWellDays.p10 ?? 0}–{F.firstWellDays.p90 ?? 'beyond the forecast'}). Today, nobody finds out until the tank is empty.</>
    : <>{F.firstWell} is closest to failing. Today, nobody finds out until the tank is empty.</> },
]

type Tone = 'ok' | 'risk' | 'dry'
const toneOf = (s: WellStatus): Tone => (s === 'Dry' ? 'dry' : s === 'At risk' ? 'risk' : 'ok')
const hudDate = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const byName = (f: StoryFrame) => [...f.wells].sort((a, b) => a.name.localeCompare(b.name))

function Hero({ heroRef, intro }: { heroRef: RefObject<HTMLElement>; intro: boolean }) {
  const words: { text: string; dry?: boolean }[] = [{ text: 'KNOW' }, { text: 'WHEN' }, { text: 'YOUR' }, { text: 'BOREWELL' }, { text: 'RUNS DRY.', dry: true }]
  const delay = (ms: number) => (intro ? { animationDelay: `${ms}ms` } : undefined)
  return (
    <section ref={heroRef} className="relative flex min-h-svh flex-col justify-end">
      {/* Legibility over the 3D: night from the bottom, fading out by 80% height */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[80%] bg-gradient-to-t from-night via-night/70 to-transparent" />
      {/* Top padding = nav inset + nav height + 32px (12 + 80 + 32 on phones, 16 + 96 + 32 from md): a true 32px gap under the nav */}
      <div className="relative mx-auto w-full max-w-[1400px] px-4 pb-14 pt-[124px] sm:px-8 md:pb-20 md:pt-36 lg:px-12">
        <p className={clsx('hud text-ink-2', intro && 'animate-rise')}>Hyderabad · Groundwater early warning</p>
        <h1 className="display mt-5 max-w-[12ch] text-[clamp(56px,9vw,136px)] leading-[0.95] text-ink" aria-label="Know when your borewell runs dry.">
          {words.map((w, i) => (
            <Fragment key={w.text}>
              {/* Each word rises out of its own mask; padding keeps the mask from clipping the glyphs. */}
              <span aria-hidden className="-mb-[0.08em] inline-block overflow-hidden pb-[0.08em] align-top">
                <span
                  className={clsx('inline-block', w.dry && 'text-dry', intro && 'animate-word-rise')}
                  style={intro ? { animationDelay: `${120 + i * 50}ms` } : undefined}
                >
                  {w.text}
                </span>
              </span>
              {i < words.length - 1 && ' '}
            </Fragment>
          ))}
        </h1>
        <p style={delay(420)} className={clsx('mt-6 max-w-[56ch] text-lg text-ink-2', intro && 'animate-rise')}>
          {BRAND_NAME} watches the water under your neighbourhood and warns you weeks before the tank is empty.
        </p>
        <div style={delay(480)} className={clsx('mt-8 flex flex-wrap items-center gap-x-6 gap-y-3', intro && 'animate-rise')}>
          <Pill to="/login">Dive in <ArrowRight size={18} aria-hidden /></Pill>
          <a href="#twin" className="group inline-flex h-12 items-center gap-2 text-md font-semibold text-ink transition-colors duration-150 can-hover:hover:text-aqua">
            Watch it happen <ArrowDown size={18} aria-hidden className="transition-transform duration-150 ease-out-strong can-hover:group-hover:translate-y-0.5" />
          </a>
        </div>
      </div>
      {/* Scroll cue: a thin line draining downward like water */}
      <div aria-hidden className="absolute bottom-8 right-6 hidden flex-col items-center gap-3 text-ink-3 sm:flex lg:right-12">
        <span className="hud">Scroll</span>
        <span className="relative block h-14 w-px overflow-hidden bg-white/10">
          <span className="absolute inset-0 animate-drain bg-aqua motion-reduce:hidden" />
        </span>
      </div>
    </section>
  )
}

function Caption({ i, progress, active, reduced }: { i: number; progress: MotionValue<number>; active: boolean; reduced: boolean }) {
  const ranges: [number[], number[]][] = [
    [[0, 0.24, 0.31], [1, 1, 0]],
    [[0.31, 0.38, 0.59, 0.66], [0, 1, 1, 0]],
    [[0.66, 0.73, 1], [0, 1, 1]],
  ]
  const [inp, out] = ranges[i]
  const opacity = useTransform(progress, inp, out)
  const y = useTransform(progress, inp, out.map((o, k) => (o === 1 ? 0 : k === 0 ? 14 : -14)))
  const c = CAPTIONS[i]
  return (
    <motion.div
      className="col-start-1 row-start-1"
      style={reduced ? { opacity: active ? 1 : 0 } : { opacity, y }}
      aria-hidden={reduced ? !active : undefined}
    >
      <p className="hud text-aqua">{c.kicker}</p>
      <p className="mt-4 text-2xl font-medium text-ink md:text-3xl">{c.body}</p>
    </motion.div>
  )
}

function StoryScene({ heroRef, intro }: { heroRef: RefObject<HTMLElement>; intro: boolean }) {
  const reduced = useRef(prefersReducedMotion()).current
  const stageRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const descendRef = useRef<HTMLElement>(null)
  const sim = useRef<AquiferSim | null>(null)
  const [webgl, setWebgl] = useState<'pending' | 'ok' | 'none'>('pending')
  const [stage, setStage] = useState(0) // reduced motion only: which still frame is showing
  const stageNow = useRef(0)
  const orbiting = useRef<boolean | null>(null)
  const fadeToken = useRef(0)
  const initial = useMemo(() => storyFrame(0), [])

  // HUD nodes, written directly (never setState per scroll frame)
  const dayEl = useRef<HTMLSpanElement>(null)
  const dateEl = useRef<HTMLSpanElement>(null)
  const wtEl = useRef<HTMLSpanElement>(null)
  const rangeEl = useRef<HTMLSpanElement>(null)
  const rows = useRef<Record<string, { row: HTMLLIElement; label: HTMLSpanElement; flash: HTMLSpanElement } | undefined>>({})
  const lastStatus = useRef<Record<string, WellStatus>>({})
  const lastDay = useRef(-1)

  const { scrollYProgress } = useScroll({ target: descendRef, offset: ['start start', 'end end'] })

  const setText = (el: HTMLElement | null, t: string) => { if (el && el.textContent !== t) el.textContent = t }

  const apply = (p: number) => {
    const f = storyFrame(p)
    const s = sim.current
    if (s) {
      // Auto-orbit only while the hero rests at the top; the scroll story owns the camera after that.
      const orbit = !reduced && p <= 0
      if (orbit !== orbiting.current) { orbiting.current = orbit; s.setAutoOrbit(orbit ? 0.05 : 0) }
      s.setCameraLerp(f.cameraFrom, f.cameraTo, f.cameraT)
      s.update({ dtw: f.dtw, p05: f.p05, p95: f.p95, wells: f.wells, stagger: false, raining: false, monsoon: false, pits: false, showRange: true, showCones: true, labels: false })
    }
    if (f.day !== lastDay.current) {
      lastDay.current = f.day
      setText(dayEl.current, String(f.day))
      setText(dateEl.current, hudDate(f.date))
    }
    setText(wtEl.current, f.dtw.toFixed(1))
    setText(rangeEl.current, `${f.p05.toFixed(1)}–${f.p95.toFixed(1)}`)
    for (const w of f.wells) {
      const prev = lastStatus.current[w.id]
      if (prev === w.status) continue
      lastStatus.current[w.id] = w.status
      const r = rows.current[w.id]
      if (!r) continue
      r.row.dataset.tone = toneOf(w.status)
      r.label.textContent = w.status
      // Flash once in the new risk colour: 150ms tint, then fade.
      if (prev) r.flash.animate([{ opacity: 0.2 }, { opacity: 0.2, offset: 0.375 }, { opacity: 0 }], { duration: 400, easing: EASE_CSS })
    }
  }

  // Reduced motion: no scrub. Crossfade the scene to still frame 0, 0.5 or 1 as each caption comes up.
  const showStill = (s: number) => {
    const el = stageRef.current
    const token = ++fadeToken.current
    if (!el || !sim.current) { apply(s / 2); return }
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE_CSS, fill: 'forwards' }).onfinish = () => {
      if (token !== fadeToken.current) return
      apply(s / 2)
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: EASE_CSS, fill: 'forwards' })
    }
  }

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    if (!reduced) { apply(p); return }
    const s = p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2
    if (s === stageNow.current) return
    stageNow.current = s
    setStage(s)
    showStill(s)
  })

  useEffect(() => {
    if (!hasWebGL()) { setWebgl('none'); apply(reduced ? 0 : scrollYProgress.get()); return }
    let disposed = false
    // three.js loads in its own chunk (shared with the Simulation page)
    import('../sim/aquifer').then(({ AquiferSim }) => {
      if (disposed || !hostRef.current) return
      try {
        const s = new AquiferSim(hostRef.current, { cinematic: true })
        sim.current = s
        orbiting.current = null
        if (reduced) s.setStill(true)
        const p = scrollYProgress.get()
        if (reduced) { stageNow.current = p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2; setStage(stageNow.current); apply(stageNow.current / 2) } else apply(p)
        setWebgl('ok')
      } catch {
        setWebgl('none')
      }
    }).catch(() => setWebgl('none'))
    return () => { disposed = true; sim.current?.dispose(); sim.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="relative">
      {/* Shared 3D stage: pinned behind the hero and the whole Descend section */}
      <div ref={stageRef} className="sticky top-0 h-svh overflow-hidden" aria-hidden>
        <div ref={hostRef} className={clsx('absolute inset-0 transition-opacity duration-700 ease-out-strong', webgl === 'ok' ? 'opacity-100' : 'opacity-0')} />
        {webgl === 'none' && (
          <div className="absolute inset-0 flex items-start justify-center px-4 pt-24 md:items-center md:justify-end md:pr-[6vw] md:pt-0">
            <div className="w-full max-w-[520px] opacity-90"><GroundSection /></div>
          </div>
        )}
        <div className="glow-amber pointer-events-none absolute inset-0 opacity-60" />
        <div className="glow-aqua pointer-events-none absolute inset-0 opacity-60" />
      </div>

      <div className="relative -mt-[100svh]">
        <Hero heroRef={heroRef} intro={intro} />

        {/* S2 Descend: 300vh of scroll scrubs the camera, time and the water table */}
        <section id="twin" ref={descendRef} className="relative h-[300vh]" aria-label="Descend: the water table under Green Meadows">
          <div className="sticky top-0 h-svh overflow-hidden">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-night/90 to-transparent md:inset-y-0 md:left-0 md:right-auto md:h-auto md:w-[55%] md:bg-gradient-to-r" />

            {/* Captions: bottom on phones, middle-left on larger screens */}
            <div className="absolute inset-x-4 bottom-28 grid max-w-[34ch] sm:inset-x-8 md:bottom-auto md:left-12 md:top-1/2 md:-translate-y-1/2 lg:left-16">
              {[0, 1, 2].map((i) => <Caption key={i} i={i} progress={scrollYProgress} active={stage === i} reduced={reduced} />)}
            </div>

            {/* HUD */}
            <div className="absolute inset-x-4 top-24 rounded-[20px] border border-glass-line bg-night/50 p-4 backdrop-blur-[12px] sm:inset-x-auto sm:right-8 sm:w-[300px] md:top-1/2 md:-translate-y-1/2 md:p-5 lg:right-12">
              <p className="hud text-ink">Day <span ref={dayEl}>{initial.day}</span> · <span ref={dateEl}>{hudDate(initial.date)}</span></p>
              <p className="hud mt-3 text-ink-3">Water table</p>
              <p className="hud mt-1 text-ink">
                <span ref={wtEl} className="text-[22px] leading-7 text-aqua">{initial.dtw.toFixed(1)}</span> m <span className="text-ink-3">(<span ref={rangeEl}>{initial.p05.toFixed(1)}–{initial.p95.toFixed(1)}</span>)</span>
              </p>
              <ul className="mt-4 space-y-1 border-t border-glass-line pt-3">
                {byName(initial).map((w) => (
                  <li
                    key={w.id}
                    data-tone={toneOf(w.status)}
                    ref={(row) => {
                      if (!row) { rows.current[w.id] = undefined; return }
                      rows.current[w.id] = { row, label: row.querySelector('[data-label]') as HTMLSpanElement, flash: row.querySelector('[data-flash]') as HTMLSpanElement }
                      lastStatus.current[w.id] ??= w.status
                    }}
                    className="hud relative -mx-2 flex items-center justify-between rounded-[8px] px-2 py-1.5 data-[tone=dry]:text-risk-crit-dark data-[tone=ok]:text-aqua data-[tone=risk]:text-amber"
                  >
                    <span data-flash aria-hidden className="pointer-events-none absolute inset-0 rounded-[8px] bg-current opacity-0" />
                    <span className="relative text-ink-2">{w.name}</span>
                    <span className="relative inline-flex items-center gap-2"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" /><span data-label>{w.status}</span></span>
                  </li>
                ))}
              </ul>
              <p className="hud mt-3 hidden text-[11px] text-ink-3 sm:block">Median forecast · simulated wells</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

/* ======================================================================= */
/* S4 How it works: sticky stacking cards                                  */
/* ======================================================================= */

function MiniFan() {
  const option = useMemo<EChartsOption>(() => {
    const { history, forecast } = buildFanChart()
    const h = history.slice(-31)
    const f = forecast.slice(0, 121)
    const nH = h.length
    const dates = [...h.map((x) => x.date), ...f.slice(1).map((x) => x.date)]
    const pad = (arr: number[]) => [...Array(nH - 1).fill(null), ...arr]
    const ax = { color: STORY.ink3, fontFamily: '"JetBrains Mono", monospace', fontSize: 11 }
    return {
      animation: false,
      grid: { left: 40, right: 8, top: 10, bottom: 24 },
      xAxis: { type: 'category', data: dates, boundaryGap: false, axisLabel: { ...ax, interval: 30, formatter: (v: string) => new Date(v + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' }).toUpperCase() }, axisLine: { lineStyle: { color: STORY.glassLine } }, axisTick: { show: false } },
      yAxis: { type: 'value', inverse: true, scale: true, splitNumber: 4, axisLabel: { ...ax, formatter: (v: number) => `${Math.round(v)} m` }, splitLine: { lineStyle: { color: STORY.glassLine } } },
      series: [
        { type: 'line', data: pad(f.map((p) => p.p05)), stack: 'b95', symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
        { type: 'line', data: pad(f.map((p) => +(p.p95 - p.p05).toFixed(2))), stack: 'b95', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: STORY.aqua, opacity: 0.14 }, silent: true },
        { type: 'line', data: pad(f.map((p) => p.p25)), stack: 'b50', symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
        { type: 'line', data: pad(f.map((p) => +(p.p75 - p.p25).toFixed(2))), stack: 'b50', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: STORY.aqua, opacity: 0.26 }, silent: true },
        { type: 'line', data: [...h.map((x) => x.p50), ...Array(f.length - 1).fill(null)], symbol: 'none', lineStyle: { color: STORY.ink3, width: 1.5 }, silent: true },
        {
          type: 'line', data: pad(f.map((p) => p.p50)), symbol: 'none', lineStyle: { color: STORY.aqua, width: 2 }, silent: true,
          markLine: { silent: true, symbol: 'none', data: [{ xAxis: nH - 1 }], lineStyle: { color: STORY.ink2, type: 'solid', width: 1 }, label: { formatter: 'TODAY', color: STORY.ink2, fontFamily: '"JetBrains Mono", monospace', fontSize: 11, position: 'insideEndTop' } },
        },
      ],
    }
  }, [])
  return (
    <figure className="flex h-full min-h-[200px] flex-col">
      <figcaption className="hud flex items-center justify-between text-ink-3"><span>Depth to water · Green Meadows</span><span className="text-aqua">P5–P95</span></figcaption>
      <ReactECharts option={option} style={{ height: '100%', minHeight: 180 }} className="mt-2 flex-1" opts={{ renderer: 'svg' }} />
    </figure>
  )
}

function Ring({ value }: { value: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <figure className="grid h-full place-items-center">
      <div className="relative h-44 w-44 md:h-52 md:w-52">
        <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="64" cy="64" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-white/[0.07]" />
          <circle cx="64" cy="64" r={r} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} className="text-amber" />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            {formatProb(value).endsWith('%')
              ? <><p className="display num text-5xl text-amber">{formatProb(value)}</p><p className="hud mt-1 text-ink-3">chance</p></>
              : <p className="display max-w-[7ch] text-3xl leading-[1] text-amber">{formatProb(value)}</p>}
          </div>
        </div>
      </div>
      <figcaption className="hud mt-4 text-center text-ink-3">{F.firstWell} · fails before the monsoon</figcaption>
    </figure>
  )
}

function ActionList() {
  // Scale to the widest range among the actions shown, so bars always fit
  const MAX = Math.max(10, ...BUNDLES.map((b) => b.days_p90))
  return (
    <figure className="flex h-full flex-col justify-center">
      <figcaption className="hud flex justify-between text-ink-3"><span>Actions · cheapest first</span><span>Days gained</span></figcaption>
      <ul className="mt-5 space-y-5">
        {BUNDLES.filter((b) => b.days_p90 > 0).map((b, i) => (
          <li key={b.id} className={i === 0 ? 'text-ink' : 'text-ink-2'}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-md font-medium">{b.title}</span>
              <span className="hud num shrink-0">+{b.days_p50} days ({b.days_p10}–{b.days_p90}) · {inr(b.cost_inr)}</span>
            </div>
            {/* Range bar: P10–P90 band, P50 tick */}
            <div className="relative mt-2.5 h-2 rounded-full bg-white/[0.06]" aria-hidden>
              <span className={clsx('absolute inset-y-0 rounded-full', i === 0 ? 'bg-aqua/35' : 'bg-white/15')} style={{ left: `${(b.days_p10 / MAX) * 100}%`, width: `${((b.days_p90 - b.days_p10) / MAX) * 100}%` }} />
              <span className={clsx('absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full', i === 0 ? 'bg-aqua' : 'bg-ink-2')} style={{ left: `${(b.days_p50 / MAX) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="hud mt-5 text-ink-3">Scale 0–{MAX} days · line = most likely</p>
    </figure>
  )
}

const STEPS: { kicker: string; title: string; body: string; example: string; tone: 'aqua' | 'amber'; visual: ReactNode }[] = [
  { kicker: 'Forecast', title: 'Forecast', body: 'See how fast the water table under your area is falling, with honest ranges.', example: `Falling ~${F.declinePerMonth.toFixed(1)} m a month (${F.name})`, tone: 'aqua', visual: <MiniFan /> },
  { kicker: 'Warn', title: 'Warn', body: 'Know which borewell will fail and how many days of water you have left.', example: `${F.firstWell}: ${formatProb(F.firstWellPremonsoon).endsWith('%') ? `${formatProb(F.firstWellPremonsoon)} chance of failing` : `${formatProb(F.firstWellPremonsoon).toLowerCase()} to fail`} before the monsoon`, tone: 'amber', visual: <Ring value={F.firstWellPremonsoon} /> },
  { kicker: 'Act', title: 'Act', body: 'Get the cheapest actions first, and show authorities where to act first.', example: `${F.bundleA.title}: +${F.bundleA.days_p50} days (${F.bundleA.days_p10}–${F.bundleA.days_p90}), ${inr(F.bundleA.cost_inr)}`, tone: 'aqua', visual: <ActionList /> },
]

function StackCard({ i, next }: { i: number; next?: RefObject<HTMLDivElement> }) {
  const reduced = useReducedMotion()
  const own = useRef<HTMLDivElement>(null)
  // 0 when the next card enters at the bottom of the screen, 1 when it pins at 14vh over this one.
  const { scrollYProgress } = useScroll({ target: next ?? own, offset: [[0, 1], [0, 0.14]] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.96])
  const opacity = useTransform(scrollYProgress, [0, 1], [1, 0.6])
  const s = STEPS[i]
  return (
    <div ref={own} className="sticky top-[14vh] mb-[14vh] last:mb-0">
      <motion.article
        style={next && !reduced ? { scale, opacity } : undefined}
        className="glass-card grid origin-top gap-8 bg-night-2 p-6 md:h-[min(68vh,520px)] md:grid-cols-[1fr_1.15fr] md:p-10"
      >
        <div className="flex min-w-0 flex-col">
          <p className={clsx('hud', s.tone === 'amber' ? 'text-amber' : 'text-aqua')}>0{i + 1} · {s.kicker}</p>
          <h3 className="display mt-4 text-[clamp(40px,5vw,72px)] text-ink">{s.title}</h3>
          <p className="mt-4 max-w-[40ch] text-lg text-ink-2">{s.body}</p>
          <div className="mt-8 md:mt-auto">
            <p className="hud text-ink-3">Example from Green Meadows</p>
            <p className="num mt-1.5 text-md font-medium text-ink">{s.example}</p>
          </div>
        </div>
        <div className="min-h-[240px] min-w-0 rounded-[12px] border border-glass-line bg-night/60 p-4 md:p-6">{s.visual}</div>
      </motion.article>
    </div>
  )
}

function HowItWorks() {
  const s1 = useRef<HTMLDivElement>(null)
  const s2 = useRef<HTMLDivElement>(null)
  const sentinels = [s1, s2]
  return (
    <section id="how" className="relative mx-auto max-w-[1200px] scroll-mt-8 px-4 pb-[12vh] pt-20 sm:px-8 md:pt-28">
      <Reveal><p className="hud text-aqua">How {BRAND_NAME} works</p></Reveal>
      <Reveal i={1}><StoryTitle className="mt-5 max-w-[14ch]">See it coming. Act in time.</StoryTitle></Reveal>
      <div className="mt-14 md:mt-20">
        {STEPS.map((step, i) => (
          <Fragment key={step.title}>
            {/* Non-sticky marker at the next card's resting place: what the previous card's shrink is measured against */}
            {i > 0 && <div ref={sentinels[i - 1]} aria-hidden />}
            <StackCard i={i} next={sentinels[i]} />
          </Fragment>
        ))}
      </div>
    </section>
  )
}

/* ======================================================================= */
/* S5 Roles, S6 Final CTA                                                  */
/* ======================================================================= */

const FAN_ROTATE = ['md:-rotate-[5deg]', 'md:rotate-0', 'md:rotate-[5deg]']

function Roles() {
  return (
    <section className="relative mx-auto max-w-[1200px] px-4 py-28 sm:px-8 md:py-40">
      <Reveal><p className="hud text-aqua">Who it serves</p></Reveal>
      <Reveal i={1}><StoryTitle className="mt-5 max-w-[16ch]">Built for everyone who depends on groundwater</StoryTitle></Reveal>
      <div className="mt-14 grid gap-5 md:mt-20 md:grid-cols-3 md:gap-0 md:px-6">
        {ROLES.map((r, i) => (
          <Reveal key={r.id} i={i + 2} className="relative md:-mx-2">
            <Link
              to="/login"
              className={clsx(
                'glass-card relative flex min-h-[300px] flex-col bg-night-2 p-7 transition-transform duration-[250ms] ease-out-strong active:scale-[0.97] md:min-h-[360px]',
                FAN_ROTATE[i],
                'can-hover:hover:z-10 can-hover:hover:-translate-y-2 can-hover:hover:rotate-0',
              )}
            >
              <span className="grid h-11 w-11 place-items-center rounded-[12px] border border-aqua/25 bg-aqua/10 text-aqua"><r.icon size={20} strokeWidth={1.75} aria-hidden /></span>
              <span className="mt-6 font-display text-2xl font-bold text-ink">{r.label}</span>
              <span className="mt-3 flex-1 text-lg text-ink-2">“{r.question}”</span>
              <span className="hud mt-6 text-ink-3">{r.who}</span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function FinalCta({ ctaRef }: { ctaRef: RefObject<HTMLElement> }) {
  return (
    <section ref={ctaRef} className="relative overflow-hidden border-t border-glass-line">
      <div aria-hidden className="glow-amber pointer-events-none absolute inset-0" />
      <div aria-hidden className="glow-aqua pointer-events-none absolute inset-0" />
      <div className="relative mx-auto flex max-w-[1200px] flex-col items-center px-4 py-32 text-center sm:px-8 md:py-48">
        <Reveal><StoryTitle className="mx-auto max-w-[13ch]">See it before the tank is empty.</StoryTitle></Reveal>
        <Reveal i={1} className="mt-10"><Pill to="/login">Dive in <ArrowRight size={18} aria-hidden /></Pill></Reveal>
      </div>
    </section>
  )
}

/* ======================================================================= */

export default function Landing() {
  const [intro] = useState(() => !heroPlayed)
  useEffect(() => { heroPlayed = true }, [])
  const heroRef = useRef<HTMLElement>(null)
  const ctaRef = useRef<HTMLElement>(null)
  // Starts "in view" so the bottom bar doesn't flash before the observer's first report.
  const heroInView = useInView(heroRef, { amount: 0.35, initial: true })
  // Arriving from another page via /#twin: jump to the Descend section once it has rendered.
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 0)
    return () => window.clearTimeout(t)
  }, [hash])
  const ctaInView = useInView(ctaRef, { amount: 0.15 })

  return (
    <StoryPage>
      <StoryNav onLanding />
      <BottomBar show={!heroInView && !ctaInView} />
      <main>
        <StoryScene heroRef={heroRef} intro={intro} />
        <HowItWorks />
        <Roles />
        <FinalCta ctaRef={ctaRef} />
      </main>
      <footer className="border-t border-glass-line">
        <p className="hud mx-auto max-w-[1200px] px-4 py-10 text-ink-3 sm:px-8">Built for DATANYX'26 · MJCET Hyderabad · Team : LakeIntel · Data as of {shortDate(AS_OF)} {AS_OF.slice(0, 4)}</p>
      </footer>
    </StoryPage>
  )
}
