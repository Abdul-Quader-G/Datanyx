import NumberFlow from '@number-flow/react'
import clsx from 'clsx'
import { ChevronDown, Clock, Info, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { Alert, CiBand } from '../data/types'
import { clockTime, formatProb, shortDate } from '../lib/format'

/*
 * Shared primitives. Light values come from the workspace tokens; inside `.dark` (every workspace) the same
 * tokens resolve to the Story palette (see index.css). The `dark:` classes below add what tokens can't:
 * glass radii, the amber pill, HUD type and opaque overlay panels.
 */

/* ---------- Buttons ---------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'subtle'
const btnBase = 'inline-flex select-none items-center justify-center gap-2 rounded-ctl font-medium transition-[transform,color,background-color,border-color,filter] duration-150 ease-out-strong active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 dark:rounded-full'
const btnVariant: Record<BtnVariant, string> = {
  // Story mode: amber is the only filled button colour, with night text.
  primary: 'bg-forest text-white hover:bg-forest-600 dark:bg-amber dark:font-semibold dark:text-night dark:hover:bg-amber dark:can-hover:hover:brightness-110',
  secondary: 'border border-line-strong bg-surface text-slate hover:border-emerald/50 hover:bg-emerald-50/40 dark:border-white/15 dark:bg-transparent dark:hover:border-white/30 dark:hover:bg-white/5',
  ghost: 'text-slate-2 hover:bg-soft hover:text-slate',
  subtle: 'bg-emerald-50 text-forest hover:bg-emerald-100',
}
export function Button({ variant = 'secondary', size = 'md', icon: Icon, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: LucideIcon }) {
  return (
    <button className={clsx(btnBase, btnVariant[variant], size === 'md' ? 'h-10 px-4 text-sm dark:h-11 dark:px-5' : 'h-8 px-3 text-sm dark:h-9 dark:px-4', className)} {...rest}>
      {Icon && <Icon size={size === 'md' ? 17 : 15} strokeWidth={1.75} aria-hidden />}
      {children}
    </button>
  )
}

/* ---------- Layout ---------- */
export function Card({ children, className, title, subtitle, action, footer, bodyClass, id }: { children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; footer?: ReactNode; bodyClass?: string; id?: string }) {
  return (
    <section id={id} className={clsx('glass-top min-w-0 rounded-card border border-line bg-surface shadow-card dark:rounded-[20px]', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold text-slate dark:font-display dark:font-bold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={clsx('px-6 pb-6', title || action ? 'pt-4' : 'pt-6', bodyClass)}>{children}</div>
      {footer && <div className="border-t border-line px-6 py-3">{footer}</div>}
    </section>
  )
}

/** Data freshness as one HUD line: "MODEL RUN 07:00 · 8 MAR". Shown once per page, under the title. */
export function FreshLine({ iso, label = 'Model run', extra, className }: { iso: string; label?: string; extra?: ReactNode; className?: string }) {
  return (
    <p className={clsx('hud flex flex-wrap items-center gap-x-3 gap-y-1 text-muted', className)} title="Every number shows the age of its newest input">
      <span>{label} <span className="text-slate-2">{clockTime(iso)} · {shortDate(iso)}</span></span>
      {extra}
    </p>
  )
}

export function PageHeader({ eyebrow, title, children, actions, meta, fresh }: { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode; meta?: ReactNode; fresh?: { iso: string; label?: string; kind?: DataKindT } }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.02em] text-slate sm:text-[36px] sm:leading-[44px]">{title}</h1>
        {fresh && <FreshLine className="mt-2.5" iso={fresh.iso} label={fresh.label} extra={fresh.kind && <span>· {fresh.kind}</span>} />}
        {children && <p className="mt-3 text-md leading-relaxed text-muted">{children}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function SectionTitle({ children, sub, action, id }: { children: ReactNode; sub?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-4 mt-10 flex flex-wrap items-end justify-between gap-3 first:mt-0">
      <div>
        <h2 className="text-[22px] font-semibold leading-8 text-slate dark:font-display dark:font-bold dark:tracking-[-0.01em]">{children}</h2>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

/* ---------- Badges ---------- */
// Meaning tones resolve to the fixed risk scale on dark: green = aqua, amber = amber, red = ember, crit = #FF4D3D.
type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'crit' | 'info' | 'brand'
const toneCls: Record<Tone, string> = {
  neutral: 'bg-soft text-slate-2',
  green: 'bg-risk-lowbg text-risk-low',
  amber: 'bg-risk-medbg text-risk-med',
  red: 'bg-risk-highbg text-risk-high',
  crit: 'bg-risk-crit text-white dark:text-night',
  info: 'bg-risk-infobg text-risk-info',
  brand: 'bg-emerald-50 text-forest',
}
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-medium leading-5 dark:rounded-full dark:px-2.5', toneCls[tone], className)}>{children}</span>
}

/** Confidence: a three-step meter + text, never colour alone (spec §8.1, §10.2). */
export function ConfidenceBadge({ band, short = false }: { band: CiBand; short?: boolean }) {
  const n = band === 'High' ? 3 : band === 'Medium' ? 2 : 1
  return (
    <span
      className={clsx('inline-flex items-center gap-2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[13px] font-medium leading-5 dark:rounded-full dark:px-2.5',
        band === 'High' ? 'border-emerald-100 bg-emerald-50 text-forest' : band === 'Medium' ? 'hatch border-line-strong bg-soft text-slate-2' : 'border-dashed border-muted/50 bg-surface text-muted')}
      title="How far to trust this number: Confidence Index (spec §8.1)"
    >
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[0, 1, 2].map((i) => <span key={i} className={clsx('w-[3px] rounded-sm', ['h-1.5', 'h-2', 'h-2.5'][i], i < n ? 'bg-current' : 'bg-current opacity-20')} />)}
      </span>
      {short ? band : `${band} confidence`}
    </span>
  )
}

export const riskLevel = (p: number) => (p >= 0.5 ? 'High' : p >= 0.2 ? 'Medium' : 'Low') as 'High' | 'Medium' | 'Low'
export function RiskBadge({ p, label = true, showPct = true }: { p: number; label?: boolean; showPct?: boolean }) {
  const lvl = riskLevel(p)
  return (
    <Badge tone={lvl === 'High' ? 'red' : lvl === 'Medium' ? 'amber' : 'green'}>
      <span className={clsx('h-2 w-2 rounded-full', lvl === 'High' ? 'bg-risk-high' : lvl === 'Medium' ? 'bg-risk-med' : 'bg-risk-low')} aria-hidden />
      {label && (showPct ? `${lvl} · ` : `${lvl} risk`)}{showPct && <span className="num">{formatProb(p)}</span>}
    </Badge>
  )
}

const levelTone: Record<Alert['level'], Tone> = { Act: 'crit', Warning: 'amber', Watch: 'info', System: 'neutral' }
export function LevelBadge({ level }: { level: Alert['level'] }) {
  return <Badge tone={levelTone[level]} className="font-semibold">{level}</Badge>
}

export type DataKindT = 'Observed' | 'Simulated' | 'Model estimate' | 'Forecast' | 'Illustrative'
export function DataKind({ kind }: { kind: DataKindT }) {
  const tone: Record<DataKindT, Tone> = { Observed: 'brand', Simulated: 'amber', 'Model estimate': 'info', Forecast: 'info', Illustrative: 'neutral' }
  return <Badge tone={tone[kind]} className="!text-xs">{kind}</Badge>
}

export function Fresh({ iso, label = 'Data as of' }: { iso: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-muted dark:font-mono dark:text-[11px] dark:uppercase dark:tracking-[0.14em]" title="Every number shows the age of its newest input">
      <Clock size={13} aria-hidden /> {label} <span className="num font-medium text-slate-2">{clockTime(iso)} · {shortDate(iso)}</span>
    </span>
  )
}

/* ---------- Metrics ---------- */
/** Number changes on dashboards: NumberFlow (no per-frame React renders), 650ms strong ease-out. */
export const COUNT_TIMING = {
  transformTiming: { duration: 650, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  spinTiming: { duration: 650, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
}
export function Kpi({ label, value, decimals = 0, unit, context, foot, tone, icon: Icon }: { label: string; value: number | string; decimals?: number; unit?: string; context?: ReactNode; foot?: ReactNode; tone?: 'default' | 'alert'; icon?: LucideIcon }) {
  return (
    <div className="glass-top flex min-w-0 flex-col rounded-card border border-line bg-surface p-5 shadow-card dark:rounded-[20px]">
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        {Icon && <Icon size={16} strokeWidth={1.75} className={tone === 'alert' ? 'text-risk-high' : 'text-emerald'} aria-hidden />}
        {label}
      </div>
      <p className={clsx('num mt-2 text-4xl font-semibold tracking-tight dark:font-display dark:font-bold', tone === 'alert' ? 'text-risk-high' : 'text-slate')}>
        {typeof value === 'number' ? <NumberFlow value={value} locales="en-IN" format={{ minimumFractionDigits: decimals, maximumFractionDigits: decimals }} {...COUNT_TIMING} /> : value}
        {unit && <span className="ml-1 text-lg font-medium text-muted">{unit}</span>}
      </p>
      {context && <p className="mt-1.5 text-sm leading-snug text-slate-2">{context}</p>}
      {foot && <div className="mt-auto pt-4">{foot}</div>}
    </div>
  )
}

/** P-range with the median marked: ranges before points (§10.2). `brand` = water (aqua on dark), `risk` = ember. */
export function RangeBar({ lo, mid, hi, max, min = 0, unit = '', tone = 'brand', labels }: { lo: number; mid: number; hi: number; max: number; min?: number; unit?: string; tone?: 'brand' | 'risk'; labels?: [string, string] }) {
  const L = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`
  return (
    <div className="w-full">
      <div className="relative h-2.5 rounded-full bg-soft">
        <div className={clsx('absolute h-2.5 rounded-full transition-[left,width] duration-500 ease-calm', tone === 'brand' ? 'bg-teal/60 dark:bg-aqua/35' : 'bg-risk-high/35')} style={{ left: L(lo), width: `calc(${L(hi)} - ${L(lo)})` }} />
        <div className={clsx('absolute -top-1 h-[18px] w-1 rounded-full transition-[left] duration-500 ease-calm', tone === 'brand' ? 'bg-forest dark:bg-aqua' : 'bg-risk-high')} style={{ left: `calc(${L(mid)} - 2px)` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] text-muted">
        <span className="num">{labels?.[0] ?? `${lo}${unit}`}</span>
        <span className="num">{labels?.[1] ?? `${hi}${unit}`}</span>
      </div>
    </div>
  )
}

export function Explain({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={clsx('flex gap-2.5 rounded-ctl bg-mist/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-2 dark:rounded-[14px] dark:border dark:border-line dark:bg-canvas', className)}>
      <Info size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-emerald" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-ctl bg-soft p-1 dark:rounded-full dark:border dark:border-line">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx('rounded-lg px-3 py-1.5 text-sm font-medium transition-[color,background-color,box-shadow] duration-150 dark:rounded-full', value === o.value ? 'bg-surface text-forest shadow-card dark:bg-white/10 dark:text-slate' : 'text-muted hover:text-slate')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ on, onChange, label, sub, id }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string; id?: string }) {
  return (
    <button id={id} role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start justify-between gap-4 rounded-ctl border border-line p-4 text-left transition-colors duration-150 hover:border-emerald/40 dark:rounded-[14px]">
      <span><span className="block text-md font-medium text-slate">{label}</span>{sub && <span className="mt-0.5 block text-sm text-muted">{sub}</span>}</span>
      <span className={clsx('mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150', on ? 'bg-emerald' : 'bg-line-strong')}>
        <span className={clsx('h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-out-strong dark:bg-ink', on && 'translate-x-5')} />
      </span>
    </button>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton', className)} aria-hidden />
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-ctl border border-dashed border-line-strong bg-canvas px-6 py-8 text-center dark:rounded-[14px]">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-soft text-muted"><Icon size={19} strokeWidth={1.75} /></span>
      <p className="mt-3 text-md font-medium text-slate">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Details({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-ctl border border-line dark:rounded-[14px]">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 rounded-[inherit] px-4 py-3 text-left text-md font-medium text-slate transition-colors duration-150 hover:bg-canvas">
        {summary}
        <ChevronDown size={18} className={clsx('shrink-0 text-muted transition-transform duration-200 ease-out-strong', open && 'rotate-180')} />
      </button>
      {open && <div className="animate-fadeIn border-t border-line px-4 py-4">{children}</div>}
    </div>
  )
}

/* ---------- Overlays ---------- */
/**
 * Glass dropdown: a trigger button and a panel that pops from the trigger's corner (scale 0.96 -> 1 + opacity,
 * 180ms strong ease-out). Closes on outside click and Esc (focus returns to the trigger). The panel follows the
 * trigger in the DOM, so Tab moves straight into it. On phones it anchors to the nearest positioned parent.
 */
export function Dropdown({ label, id, children, className }: { label: string; id: string; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={wrap} className={clsx('sm:relative', className)}>
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((o) => !o)}
        className={clsx('inline-flex h-9 select-none items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-[transform,color,background-color] duration-150 ease-out-strong active:scale-[0.97]', open ? 'bg-white/10 text-slate' : 'text-slate-2 hover:bg-white/5 hover:text-slate')}
      >
        {label}
        <ChevronDown size={15} aria-hidden className={clsx('transition-transform duration-200 ease-out-strong', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={`${id}-panel`} role="group" aria-label={label} className="absolute left-0 top-[calc(100%+8px)] z-30 w-[min(calc(100vw-48px),340px)] origin-top-left animate-popIn rounded-[20px] border border-line bg-night-2/95 p-3 backdrop-blur-[12px]">
          {children}
        </div>
      )}
    </div>
  )
}

/** Dialog. `drawer` slides in from the right edge (used for quick actions such as Log status). */
export function Modal({ open, onClose, title, sub, children, labelId = 'modal-title', variant = 'modal' }: { open: boolean; onClose: () => void; title: string; sub?: string; children: ReactNode; labelId?: string; variant?: 'modal' | 'drawer' }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  const drawer = variant === 'drawer'
  return (
    <div
      className={clsx('fixed inset-0 z-50 grid animate-fadeIn bg-slate/35 backdrop-blur-[2px] dark:bg-night/70', drawer ? 'justify-items-end' : 'place-items-end sm:place-items-center sm:p-6')}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        className={clsx(
          'w-full overflow-y-auto bg-surface p-6 shadow-pop dark:border dark:border-line dark:bg-night-2',
          drawer ? 'h-full max-w-md animate-drawerIn dark:border-y-0 dark:border-r-0' : 'max-h-[92vh] max-w-lg animate-scaleIn rounded-t-2xl sm:rounded-2xl dark:rounded-t-[20px] dark:sm:rounded-[20px]',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={labelId} className="text-xl font-semibold text-slate dark:font-display dark:font-bold">{title}</h2>
            {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted transition-colors duration-150 hover:bg-soft hover:text-slate"><X size={20} /></button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  )
}

export function Toast({ msg, onDone }: { msg: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(onDone, 6500)
    return () => clearTimeout(t)
  }, [msg, onDone])
  if (!msg) return null
  return (
    <div role="status" className="fixed bottom-6 left-1/2 z-50 flex w-[min(92vw,480px)] -translate-x-1/2 animate-fadeUp items-start gap-3 rounded-card bg-slate px-5 py-4 text-md text-white shadow-pop dark:rounded-[20px] dark:border dark:border-line dark:bg-night-2/95 dark:text-slate dark:backdrop-blur-[12px]">
      <span className="flex-1">{msg}</span>
      <button onClick={onDone} aria-label="Dismiss" className="text-white/70 hover:text-white dark:text-muted dark:hover:text-slate"><X size={18} /></button>
    </div>
  )
}

/* ---------- Tables ---------- */
export const th = 'px-4 py-3 text-left text-[13px] font-semibold text-muted'
export const td = 'px-4 py-3.5 text-sm text-slate'
