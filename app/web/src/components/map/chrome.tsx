import clsx from 'clsx'
import { Minus, Plus, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from 'react'
import { DEMO_RUN_ID } from '../../data/city'
import { EASE_OUT } from '../../lib/tokens'
import { FreshLine, Skeleton } from '../ui'
import { VIGNETTE, gradientCss } from './palettes'

/*
 * Glass pieces that float on every map (DESIGN.md §8–§10, emil-design-eng):
 * - transform/opacity only; UI motion ≤ 220 ms with the strong ease-out; nothing animates on first paint except
 *   the legend and the sheet fading in; reduced motion keeps opacity, drops movement.
 * - the tooltip moves by writing to its own style (no React state in pointer handlers) and shows instantly.
 */

const GLASS = 'border border-glass-line bg-night/70 backdrop-blur-[12px]'
export const SHEET_W = 360
const INSET = 16

export function useIsMobile() {
  const q = '(max-width: 767px)'
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

/** The map surface: canvas host, edge vignette, loading state; overlays go in `children`. */
export function MapFrame({ boxRef, ready, label, className, children }: { boxRef: RefObject<HTMLDivElement>; ready: boolean; label: string; className?: string; children?: ReactNode }) {
  return (
    <div className={clsx('relative isolate overflow-hidden bg-night', className)}>
      <div ref={boxRef} className="absolute inset-0" role="region" aria-label={label} />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]" style={{ background: VIGNETTE }} />
      {!ready && (
        <div className="absolute inset-0 z-[2] grid place-items-center bg-night">
          <div className="w-56 space-y-3 text-center"><Skeleton className="mx-auto h-20 w-20 rounded-2xl" /><p className="text-sm text-muted">Loading the map…</p></div>
        </div>
      )}
      {children}
    </div>
  )
}

/** Top-left control bar: one glass pill row; scrolls sideways on narrow screens instead of wrapping. */
export function GlassBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx('absolute left-4 top-4 z-10 max-w-[calc(100%-96px)]', className)}>
      <div className={clsx(GLASS, 'flex h-11 items-center gap-1 overflow-x-auto rounded-full px-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}>{children}</div>
    </div>
  )
}

export const BarDivider = () => <span className="mx-1 h-5 w-px shrink-0 bg-white/10" aria-hidden />

/** Segmented pill with a sliding active background (shared layout, transform only, 200 ms strong ease-out). */
export function Pill<T extends string>({ id, label, value, options, onChange }: { id: string; label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const reduced = useReducedMotion()
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 items-center">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={clsx('relative h-8 whitespace-nowrap rounded-full px-3 text-[13px] font-medium transition-colors duration-150', on ? 'text-ink' : 'text-ink-2 hover:text-ink')}
          >
            {on && <motion.span layoutId={`pill-${id}`} className="absolute inset-0 rounded-full bg-accent/20 ring-1 ring-inset ring-accent/35" transition={{ duration: reduced ? 0 : 0.2, ease: EASE_OUT }} />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Top-right column: optional round button(s) + the zoom pill. Slides left (transform only) when a sheet is open. */
export function TopRight({ shifted, children }: { shifted: boolean; children: ReactNode }) {
  const mobile = useIsMobile()
  return (
    <div
      className="absolute right-4 top-4 z-10 flex flex-col items-end gap-2 transition-transform duration-[220ms] ease-out-strong"
      style={{ transform: shifted && !mobile ? `translateX(-${SHEET_W + INSET}px)` : 'none' }}
    >
      {children}
    </div>
  )
}

export function ZoomPill({ onIn, onOut }: { onIn: () => void; onOut: () => void }) {
  const btn = 'grid h-10 w-10 place-items-center text-ink-2 transition-[transform,color] duration-150 ease-out-strong hover:text-ink active:scale-[0.97]'
  return (
    <div className={clsx(GLASS, 'flex flex-col overflow-hidden rounded-full')}>
      <button type="button" onClick={onIn} aria-label="Zoom in" className={btn}><Plus size={16} strokeWidth={1.75} /></button>
      <span className="mx-2.5 h-px bg-white/10" aria-hidden />
      <button type="button" onClick={onOut} aria-label="Zoom out" className={btn}><Minus size={16} strokeWidth={1.75} /></button>
    </div>
  )
}

export function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={clsx(GLASS, 'grid h-10 w-10 place-items-center rounded-full text-accent transition-transform duration-150 ease-out-strong active:scale-[0.97]')}>
      {children}
    </button>
  )
}

/** Bottom-left: the legend card (crossfades when its key changes) and the freshness line. */
export function BottomLeft({ hidden, children, fresh = true }: { hidden?: boolean; children?: ReactNode; fresh?: boolean }) {
  return (
    <div className={clsx('pointer-events-none absolute bottom-4 left-4 z-10 w-[260px] max-w-[calc(100%-32px)]', hidden && 'max-md:hidden')}>
      {children}
      {fresh && <FreshLine className="mt-2 px-1 text-[10px] [text-shadow:0_1px_2px_rgba(5,9,11,0.9)]" iso={DEMO_RUN_ID} />}
    </div>
  )
}

export function LegendCard({ k, title, children }: { k: string; title: string; children: ReactNode }) {
  return (
    <div key={k} className={clsx(GLASS, 'pointer-events-auto animate-[fadeIn_150ms_ease-out_both] rounded-[14px] px-3.5 py-3')}>
      <p className="hud text-[10px] text-ink-2">{title}</p>
      <div className="mt-2">{children}</div>
    </div>
  )
}

/** Gradient bar with three tabular tick labels. */
export function LegendRamp({ colors, ticks }: { colors: readonly string[]; ticks: [string, string, string] }) {
  return (
    <div>
      <span className="block h-2 rounded-full" style={{ background: gradientCss(colors) }} aria-hidden />
      <p className="num mt-1 flex justify-between text-[11px] text-ink-3"><span>{ticks[0]}</span><span>{ticks[1]}</span><span>{ticks[2]}</span></p>
    </div>
  )
}

export function LegendRow({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return <p className="mt-1.5 flex items-center gap-2 text-[12px] text-ink-2">{swatch}<span className="min-w-0">{children}</span></p>
}

/** Details sheet: right side (w-360, 16 px inset) on desktop, bottom sheet on phones. Esc and a close button. */
export function DetailSheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])
  const off = reduced ? {} : mobile ? { y: 16 } : { x: 16 }
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="sheet"
          role="dialog"
          aria-label={label}
          initial={{ opacity: 0, ...off }}
          animate={{ opacity: 1, x: 0, y: 0, transition: { duration: 0.22, ease: EASE_OUT } }}
          exit={{ opacity: 0, ...off, transition: { duration: 0.16, ease: EASE_OUT } }}
          className={clsx(GLASS, 'absolute z-20 overflow-y-auto overscroll-contain bg-night-2/90 max-md:inset-x-2 max-md:bottom-2 max-md:max-h-[62%] max-md:rounded-[20px] md:bottom-4 md:right-4 md:top-4 md:w-[360px] md:rounded-[20px]')}
        >
          <button type="button" onClick={onClose} aria-label="Close details" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-glass-line bg-night/60 text-ink-2 transition-[transform,color] duration-150 ease-out-strong hover:text-ink active:scale-[0.97]">
            <X size={16} strokeWidth={1.75} />
          </button>
          {children}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

export interface TooltipHandle { show: (x: number, y: number, title: string, value: string, sub?: string) => void; hide: () => void }

/** Cursor tooltip, hover-capable devices only. Imperative (no React state per pointer move); no delay. */
export const MapTooltip = forwardRef<TooltipHandle, object>(function MapTooltip(_, ref) {
  const el = useRef<HTMLDivElement>(null)
  const t = useRef<HTMLParagraphElement>(null)
  const v = useRef<HTMLParagraphElement>(null)
  const s = useRef<HTMLParagraphElement>(null)
  useImperativeHandle(ref, () => ({
    show(x, y, title, value, sub) {
      const box = el.current
      if (!box || !t.current || !v.current || !s.current) return
      if (t.current.textContent !== title) t.current.textContent = title
      if (v.current.textContent !== value) v.current.textContent = value
      s.current.textContent = sub ?? ''
      s.current.style.display = sub ? '' : 'none'
      const parent = box.parentElement!
      const w = box.offsetWidth, h = box.offsetHeight
      const px = Math.min(x + 14, parent.clientWidth - w - 8)
      const py = y + 14 + h > parent.clientHeight - 8 ? y - h - 10 : y + 14
      box.style.transform = `translate3d(${Math.max(8, px)}px, ${Math.max(8, py)}px, 0)`
      box.style.opacity = '1'
    },
    hide() { if (el.current) el.current.style.opacity = '0' },
  }), [])
  return (
    <div ref={el} aria-hidden className={clsx(GLASS, 'pointer-events-none absolute left-0 top-0 z-30 max-w-[240px] rounded-[10px] bg-night-2/90 px-3 py-2 opacity-0 transition-opacity duration-100')}>
      <p ref={t} className="text-[13px] font-semibold text-ink" />
      <p ref={v} className="num text-[12px] text-ink-2" />
      <p ref={s} className="num text-[11px] text-ink-3" />
    </div>
  )
})
