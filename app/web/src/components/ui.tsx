import clsx from 'clsx'
import { ChevronDown, Clock, Info, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { Alert, CiBand } from '../data/types'
import { clockTime, shortDate } from '../lib/format'
import { useCountUp } from '../lib/motion'

/* ---------- Buttons ---------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'subtle'
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-ctl font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'
const btnVariant: Record<BtnVariant, string> = {
  primary: 'bg-forest text-white hover:bg-forest-600',
  secondary: 'border border-line-strong bg-surface text-slate hover:border-emerald/50 hover:bg-emerald-50/40',
  ghost: 'text-slate-2 hover:bg-soft hover:text-slate',
  subtle: 'bg-emerald-50 text-forest hover:bg-emerald-100',
}
export function Button({ variant = 'secondary', size = 'md', icon: Icon, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: LucideIcon }) {
  return (
    <button className={clsx(btnBase, btnVariant[variant], size === 'md' ? 'h-10 px-4 text-sm' : 'h-8 px-3 text-sm', className)} {...rest}>
      {Icon && <Icon size={size === 'md' ? 17 : 15} aria-hidden />}
      {children}
    </button>
  )
}

/* ---------- Layout ---------- */
export function Card({ children, className, title, subtitle, action, footer, bodyClass, id }: { children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; footer?: ReactNode; bodyClass?: string; id?: string }) {
  return (
    <section id={id} className={clsx('min-w-0 rounded-card border border-line bg-surface shadow-card', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold text-slate">{title}</h2>}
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

export function PageHeader({ eyebrow, title, children, actions, meta }: { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1.5 text-3xl font-semibold text-slate sm:text-[32px] sm:leading-[40px]">{title}</h1>
        {children && <p className="mt-2 text-md leading-relaxed text-muted">{children}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function SectionTitle({ children, sub, action }: { children: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 mt-10 flex flex-wrap items-end justify-between gap-3 first:mt-0">
      <div>
        <h2 className="text-[22px] font-semibold leading-8 text-slate">{children}</h2>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

/* ---------- Badges ---------- */
type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'crit' | 'info' | 'brand'
const toneCls: Record<Tone, string> = {
  neutral: 'bg-soft text-slate-2',
  green: 'bg-risk-lowbg text-risk-low',
  amber: 'bg-risk-medbg text-risk-med',
  red: 'bg-risk-highbg text-risk-high',
  crit: 'bg-risk-crit text-white',
  info: 'bg-risk-infobg text-risk-info',
  brand: 'bg-emerald-50 text-forest',
}
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-medium leading-5', toneCls[tone], className)}>{children}</span>
}

/** Confidence: a three-step meter + text, never colour alone (spec §8.1, §10.2). */
export function ConfidenceBadge({ band, short = false }: { band: CiBand; short?: boolean }) {
  const n = band === 'High' ? 3 : band === 'Medium' ? 2 : 1
  return (
    <span
      className={clsx('inline-flex items-center gap-2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[13px] font-medium leading-5',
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
      {label && (showPct ? `${lvl} · ` : `${lvl} risk`)}{showPct && <span className="num">{Math.round(p * 100)}%</span>}
    </Badge>
  )
}

const levelTone: Record<Alert['level'], Tone> = { Act: 'crit', Warning: 'amber', Watch: 'info', System: 'neutral' }
export function LevelBadge({ level }: { level: Alert['level'] }) {
  return <Badge tone={levelTone[level]} className="font-semibold">{level}</Badge>
}

export type DataKindT = 'Observed' | 'Synthetic' | 'Model estimate' | 'Forecast' | 'Illustrative'
export function DataKind({ kind }: { kind: DataKindT }) {
  const tone: Record<DataKindT, Tone> = { Observed: 'brand', Synthetic: 'amber', 'Model estimate': 'info', Forecast: 'info', Illustrative: 'neutral' }
  return <Badge tone={tone[kind]} className="!text-xs">{kind}</Badge>
}

export function Fresh({ iso, label = 'Data as of' }: { iso: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-muted" title="Every number shows the age of its newest input">
      <Clock size={13} aria-hidden /> {label} <span className="num font-medium text-slate-2">{clockTime(iso)} · {shortDate(iso)}</span>
    </span>
  )
}

/* ---------- Metrics ---------- */
export function Kpi({ label, value, decimals = 0, unit, context, foot, tone, icon: Icon }: { label: string; value: number | string; decimals?: number; unit?: string; context?: ReactNode; foot?: ReactNode; tone?: 'default' | 'alert'; icon?: LucideIcon }) {
  const animated = useCountUp(typeof value === 'number' ? value : 0, 700, decimals)
  return (
    <div className="flex min-w-0 flex-col rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        {Icon && <Icon size={16} className={tone === 'alert' ? 'text-risk-high' : 'text-emerald'} aria-hidden />}
        {label}
      </div>
      <p className={clsx('num mt-2 text-4xl font-semibold tracking-tight', tone === 'alert' ? 'text-risk-high' : 'text-slate')}>
        {typeof value === 'number' ? animated.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : value}
        {unit && <span className="ml-1 text-lg font-medium text-muted">{unit}</span>}
      </p>
      {context && <p className="mt-1.5 text-sm leading-snug text-slate-2">{context}</p>}
      {foot && <div className="mt-auto pt-4">{foot}</div>}
    </div>
  )
}

/** P-range with the median marked: ranges before points (§10.2). */
export function RangeBar({ lo, mid, hi, max, min = 0, unit = '', tone = 'brand', labels }: { lo: number; mid: number; hi: number; max: number; min?: number; unit?: string; tone?: 'brand' | 'risk'; labels?: [string, string] }) {
  const L = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`
  return (
    <div className="w-full">
      <div className="relative h-2.5 rounded-full bg-soft">
        <div className={clsx('absolute h-2.5 rounded-full transition-all duration-500 ease-calm', tone === 'brand' ? 'bg-teal/60' : 'bg-risk-high/35')} style={{ left: L(lo), width: `calc(${L(hi)} - ${L(lo)})` }} />
        <div className={clsx('absolute -top-1 h-[18px] w-1 rounded-full transition-all duration-500 ease-calm', tone === 'brand' ? 'bg-forest' : 'bg-risk-high')} style={{ left: `calc(${L(mid)} - 2px)` }} />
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
    <p className={clsx('flex gap-2.5 rounded-ctl bg-mist/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-2', className)}>
      <Info size={16} className="mt-0.5 shrink-0 text-emerald" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-ctl bg-soft p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx('rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-150', value === o.value ? 'bg-surface text-forest shadow-card' : 'text-muted hover:text-slate')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ on, onChange, label, sub, id }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string; id?: string }) {
  return (
    <button id={id} role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start justify-between gap-4 rounded-ctl border border-line p-4 text-left transition-colors hover:border-emerald/40">
      <span><span className="block text-md font-medium text-slate">{label}</span>{sub && <span className="mt-0.5 block text-sm text-muted">{sub}</span>}</span>
      <span className={clsx('mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors', on ? 'bg-emerald' : 'bg-line-strong')}>
        <span className={clsx('h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-calm', on && 'translate-x-5')} />
      </span>
    </button>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton', className)} aria-hidden />
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-ctl border border-dashed border-line-strong bg-canvas px-6 py-8 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-soft text-muted"><Icon size={19} /></span>
      <p className="mt-3 text-md font-medium text-slate">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Details({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-ctl border border-line">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-md font-medium text-slate hover:bg-canvas">
        {summary}
        <ChevronDown size={18} className={clsx('shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && <div className="animate-fadeIn border-t border-line px-4 py-4">{children}</div>}
    </div>
  )
}

/* ---------- Overlays ---------- */
export function Modal({ open, onClose, title, sub, children, labelId = 'modal-title' }: { open: boolean; onClose: () => void; title: string; sub?: string; children: ReactNode; labelId?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid animate-fadeIn place-items-end bg-slate/35 backdrop-blur-[2px] sm:place-items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby={labelId} className="max-h-[92vh] w-full max-w-lg animate-scaleIn overflow-y-auto rounded-t-2xl bg-surface p-6 shadow-pop sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={labelId} className="text-xl font-semibold text-slate">{title}</h2>
            {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-soft hover:text-slate"><X size={20} /></button>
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
    <div role="status" className="fixed bottom-6 left-1/2 z-50 flex w-[min(92vw,480px)] -translate-x-1/2 animate-fadeUp items-start gap-3 rounded-card bg-slate px-5 py-4 text-md text-white shadow-pop">
      <span className="flex-1">{msg}</span>
      <button onClick={onDone} aria-label="Dismiss" className="text-white/70 hover:text-white"><X size={18} /></button>
    </div>
  )
}

/* ---------- Tables ---------- */
export const th = 'px-4 py-3 text-left text-[13px] font-semibold text-muted'
export const td = 'px-4 py-3.5 text-sm text-slate'
