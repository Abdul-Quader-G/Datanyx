import 'lenis/dist/lenis.css'
import clsx from 'clsx'
import { ReactLenis } from 'lenis/react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BRAND_NAME } from '../lib/brand'
import { Logo } from './BrandMark'
import { EASE_OUT } from '../lib/tokens'

/*
 * Story-mode building blocks (DESIGN.md §4, §8, §9): the night page shell with glows and grain,
 * the floating nav, pills, and the once-only section reveal.
 */

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Night background, static glows, grain and Lenis smooth scroll (off under reduced motion). */
export function StoryPage({ children, glow = 'soft' }: { children: ReactNode; glow?: 'soft' | 'full' }) {
  // Read once: switching Lenis on/off later would remount the page (and its WebGL scene).
  const [reduced] = useState(prefersReducedMotion)
  useEffect(() => {
    document.documentElement.classList.add('story')
    return () => document.documentElement.classList.remove('story')
  }, [])
  const page = (
    <div className="relative min-h-screen bg-night font-sans text-ink">
      <div aria-hidden className={clsx('glow-amber pointer-events-none fixed inset-0', glow === 'soft' && 'opacity-70')} />
      <div aria-hidden className={clsx('glow-aqua pointer-events-none fixed inset-0', glow === 'soft' && 'opacity-70')} />
      <div className="relative">{children}</div>
      <div aria-hidden className="grain" />
    </div>
  )
  if (reduced) return page
  return <ReactLenis root options={{ lerp: 0.1, anchors: true }}>{page}</ReactLenis>
}

const PILL = 'inline-flex h-12 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-md font-semibold transition-[transform,filter,background-color,border-color] duration-150 ease-out-strong active:scale-[0.97]'
const PILL_VARIANT = {
  primary: 'bg-amber text-night can-hover:hover:brightness-110',
  secondary: 'border border-white/15 text-ink can-hover:hover:border-white/30 can-hover:hover:bg-white/5',
}

/** Story pills: amber is the only filled button colour (one per screen, plus the bottom bar). */
export function Pill({ to, href, variant = 'primary', className, children, tabIndex }: { to?: string; href?: string; variant?: keyof typeof PILL_VARIANT; className?: string; children: ReactNode; tabIndex?: number }) {
  const cls = clsx(PILL, PILL_VARIANT[variant], className)
  if (href) return <a href={href} className={cls} tabIndex={tabIndex}>{children}</a>
  return <Link to={to ?? '/'} className={cls} tabIndex={tabIndex}>{children}</Link>
}

/**
 * Section reveal, once: fade up 16px and blur(6px) -> 0, 600ms strong ease-out, 60ms stagger (max 5 steps).
 * Reduced motion renders the content as-is.
 */
export function Reveal({ i = 0, className, children }: { i?: number; className?: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  if (reduced) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.6, ease: EASE_OUT, delay: Math.min(i, 4) * 0.06 }}
    >
      {children}
    </motion.div>
  )
}

/** Story section title: Space Grotesk, uppercase, clamp(40px, 6vw, 88px). */
export function StoryTitle({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <h2 id={id} className={clsx('display text-[clamp(40px,6vw,88px)] text-ink', className)}>{children}</h2>
}

const NAV_LINK = 'rounded-full py-2 text-base font-medium text-ink-2 transition-colors duration-150 can-hover:hover:text-ink'

/**
 * Floating glass nav for Story pages. A 1fr | auto | 1fr grid keeps the links exactly centred in the bar,
 * whatever sits in the side columns: brand left, optional `trailing` (e.g. Back) right. Under 768px it shows
 * the brand only.
 * Hides on scroll down and returns on scroll up; state changes only when that wanted state flips.
 * `onLanding` makes "3D twin" an in-page anchor (Lenis scrolls to it); elsewhere it links to /#twin.
 */
export function StoryNav({ onLanding = false, trailing }: { onLanding?: boolean; trailing?: ReactNode }) {
  const { scrollY } = useScroll()
  const [hidden, setHidden] = useState(false)
  const hiddenRef = useRef(false)
  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0
    if (Math.abs(y - prev) < 1) return
    const want = y > prev && y > 120
    if (want !== hiddenRef.current) { hiddenRef.current = want; setHidden(want) }
  })
  return (
    <header
      className={clsx(
        'fixed inset-x-3 top-3 z-50 mx-auto max-w-7xl transition-transform duration-200 ease-out-strong sm:inset-x-6 sm:top-4',
        hidden ? '-translate-y-[calc(100%+24px)]' : 'translate-y-0',
      )}
    >
      <nav aria-label="Main" className="grid h-20 grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-full border border-glass-line bg-night/40 px-5 backdrop-blur-[12px] sm:px-8 md:h-24">
        <Link to="/" aria-label={`${BRAND_NAME} home`} className="col-start-1 min-w-0 justify-self-start"><Logo large size={52} /></Link>
        <div className="col-start-2 hidden items-center gap-10 md:flex">
          <Link to="/how" className={NAV_LINK}>How it works</Link>
          {onLanding ? <a href="#twin" className={NAV_LINK}>3D twin</a> : <Link to="/#twin" className={NAV_LINK}>3D twin</Link>}
        </div>
        {/* Spacer column, same width as the brand column, so the links stay centred */}
        <div className="col-start-3 justify-self-end">{trailing}</div>
      </nav>
    </header>
  )
}
