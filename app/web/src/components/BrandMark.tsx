import clsx from 'clsx'
import { useId } from 'react'
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/brand'
import { STORY } from '../lib/tokens'

/*
 * JalRakShak mark: a water drop (aqua = water) holding waves above a band of cracked earth (amber = dryness),
 * with a swoosh wrapping the bottom. Flat, transparent, built on a 64-unit grid so it still reads at 20px.
 * public/favicon.svg is a static copy of the same drawing; change both together.
 */

// Outer drop: tip at the top, round base centred at (32, 39) with r 21.
const DROP = 'M32 3C32 3 11 25.5 11 39a21 21 0 0 0 42 0C53 25.5 32 3 32 3Z'
// Inner opening, nudged right so the left wall is thicker (as in the original mark).
const INNER = 'M33 15.5C33 15.5 19.5 30 19.5 39.5a13.5 13.5 0 0 0 27 0C46.5 30 33 15.5 33 15.5Z'
// Tapered swoosh from under the drop up past its right side.
const SWOOSH = 'M9 50.5C17 62 43 64.5 58.5 41.5C55.5 53 34 60 9 50.5Z'

export default function BrandMark({ size = 40, className, title }: { size?: number; className?: string; title?: string }) {
  const id = useId().replace(/:/g, '')
  const water = `${id}-w`, earth = `${id}-e`, clip = `${id}-c`, cut = `${id}-m`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={water} x1="0.85" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor={STORY.aqua} />
          <stop offset="1" stopColor={STORY.aquaDeep} />
        </linearGradient>
        <linearGradient id={earth} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={STORY.amber} />
          <stop offset="1" stopColor={STORY.ember} />
        </linearGradient>
        <clipPath id={clip}><path d={INNER} /></clipPath>
        {/* Transparent gap where the swoosh crosses the drop, so the two shapes stay distinct */}
        <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="white" />
          <path d={SWOOSH} fill="black" stroke="black" strokeWidth="3.2" strokeLinejoin="round" />
        </mask>
      </defs>

      <g mask={`url(#${cut})`}>
        {/* Drop wall */}
        <path d={`${DROP}${INNER}`} fillRule="evenodd" fill={`url(#${water})`} />
        {/* Contents of the drop: waves over cracked earth */}
        <g clipPath={`url(#${clip})`}>
          <path d="M14 35c5-3.6 10-3.6 15-.8s10.5 3.2 18-1.8V60H14Z" fill={STORY.aqua} />
          <path d="M14 39.5c6-3 11.5-2.4 16.5.2s10 2.6 16.5-1.4V60H14Z" fill={STORY.aquaDeep} />
          <path d="M14 45c6.5-2.6 13-2.6 19-.6s9 2.2 14-.6V60H14Z" fill={`url(#${earth})`} />
          <path d="M17 51l6-2 5 2.5 5-2 5 2.3 5-2.3 5 1.5M23 49l-.5-3.4M33 49.5l.5-3.6M43 49.5l.8-3.4M28 51.5l-1 4M38 51.8l.8 4" fill="none" stroke={STORY.night} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
      <path d={SWOOSH} fill={`url(#${water})`} />
    </svg>
  )
}

/**
 * Mark + wordmark. Night (default) for Story pages and the dark sidebar; `light` for light surfaces.
 * The tagline may wrap to two lines in narrow spots such as the sidebar.
 */
export function Logo({ compact = false, light = false, large = false, size = 36, tagline = true }: { compact?: boolean; light?: boolean; large?: boolean; size?: number; tagline?: boolean }) {
  return (
    <div className={clsx('flex items-center', large ? 'gap-3.5' : 'gap-3')}>
      <BrandMark size={size} className="shrink-0" />
      {!compact && (
        <span className="min-w-0">
          <span className={clsx('block font-display font-bold tracking-[-0.01em]', large ? 'text-2xl' : 'text-xl leading-6', light ? 'text-slate' : 'text-ink')}>{BRAND_NAME}</span>
          {tagline && <span className={clsx('hud mt-0.5 block', large ? 'text-[12px] leading-4' : 'text-[11px] leading-[14px]', light ? 'text-muted' : 'text-ink-3')}>{BRAND_TAGLINE}</span>}
        </span>
      )}
    </div>
  )
}
