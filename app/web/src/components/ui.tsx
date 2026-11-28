import clsx from 'clsx'
import { Clock, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Alert, CiBand } from '../data/types'
import { clockTime, shortDate } from '../lib/format'

export function Card({ children, className, title, action, subtitle }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; subtitle?: ReactNode }) {
  return (
    <section className={clsx('rounded-xl border border-paper-line bg-paper-card shadow-card', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-paper-line px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="font-display text-[15px] font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-mute">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function PageHeader({ eyebrow, title, children, right }: { eyebrow?: string; title: string; children?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-aqua-600">{eyebrow}</p>}
        <h1 className="mt-1 text-balance font-display text-2xl font-semibold text-ink sm:text-[28px]">{title}</h1>
        {children && <p className="mt-2 text-sm leading-relaxed text-ink-soft">{children}</p>}
      </div>
      {right}
    </div>
  )
}

const bandStyle: Record<CiBand, string> = {
  High: 'bg-aqua-50 text-aqua-700 border-aqua-100',
  Medium: 'bg-paper-sunk text-ink-soft border-paper-line hatch',
  Low: 'bg-white text-ink-mute border-dashed border-ink-mute/40',
}

/** Confidence is always colour + pattern + words, never colour alone (§10.2). */
export function ConfidenceBadge({ band, short = false }: { band: CiBand; short?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium', bandStyle[band])} title="How far to trust this number (Confidence Index, §8.1)">
      <span className="inline-flex gap-[2px]" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={clsx('h-2 w-1 rounded-sm', i < (band === 'High' ? 3 : band === 'Medium' ? 2 : 1) ? 'bg-current' : 'bg-current/20 opacity-25')} />
        ))}
      </span>
      {short ? band : `${band} confidence`}
    </span>
  )
}

export function Fresh({ iso, label = 'Data to' }: { iso: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] text-ink-mute" title="Every number shows the age of its newest input">
      <Clock size={11} aria-hidden /> {label} {clockTime(iso)} · {shortDate(iso)}
    </span>
  )
}

export function RiskDot({ p }: { p: number }) {
  const c = p >= 0.5 ? 'bg-risk-high' : p >= 0.2 ? 'bg-risk-med' : 'bg-risk-low'
  const label = p >= 0.5 ? 'High risk' : p >= 0.2 ? 'Medium risk' : 'Low risk'
  return <span className={clsx('inline-block h-2.5 w-2.5 shrink-0 rounded-full', c)} role="img" aria-label={label} />
}

export function RiskPill({ p, children }: { p: number; children?: ReactNode }) {
  const s = p >= 0.5 ? 'bg-risk-highbg text-risk-high' : p >= 0.2 ? 'bg-risk-medbg text-risk-med' : 'bg-risk-lowbg text-risk-low'
  return <span className={clsx('inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs font-medium tabular-nums', s)}>{children ?? `${Math.round(p * 100)}%`}</span>
}

const levelStyle: Record<Alert['level'], string> = {
  Act: 'bg-risk-high text-white',
  Warning: 'bg-risk-medbg text-risk-med border border-risk-med/30',
  Watch: 'bg-aqua-50 text-aqua-700 border border-aqua-100',
  System: 'bg-paper-sunk text-ink-soft border border-paper-line',
}
export function LevelBadge({ level }: { level: Alert['level'] }) {
  return <span className={clsx('inline-flex rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider', levelStyle[level])}>{level}</span>
}

/** Horizontal P10–P90 range with the median marked: ranges before points (§10.2). */
export function RangeBar({ lo, mid, hi, max, unit = '', tone = 'aqua' }: { lo: number; mid: number; hi: number; max: number; unit?: string; tone?: 'aqua' | 'risk' }) {
  const L = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  return (
    <div className="w-full">
      <div className="relative h-2 rounded-full bg-paper-sunk">
        <div className={clsx('absolute h-2 rounded-full', tone === 'aqua' ? 'bg-aqua-300/70' : 'bg-risk-med/40')} style={{ left: L(lo), width: `calc(${L(hi)} - ${L(lo)})` }} />
        <div className={clsx('absolute -top-1 h-4 w-[3px] rounded', tone === 'aqua' ? 'bg-aqua-700' : 'bg-risk-high')} style={{ left: `calc(${L(mid)} - 1px)` }} />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-mute tabular-nums">
        <span>{lo}{unit}</span><span>{hi}{unit}</span>
      </div>
    </div>
  )
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={clsx('min-w-0', className)}>
      <p className="text-xs text-ink-mute">{label}</p>
      <p className="mt-0.5 font-display text-xl font-semibold tabular-nums text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-mute">{sub}</p>}
    </div>
  )
}

export function Explain({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-lg bg-aqua-50/70 px-3 py-2 text-xs leading-relaxed text-aqua-900">
      <Info size={14} className="mt-0.5 shrink-0 text-aqua-600" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-lg border border-paper-line bg-paper-sunk p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx('rounded-md px-2.5 py-1 text-xs font-medium transition-colors', value === o.value ? 'bg-white text-ink shadow-card' : 'text-ink-mute hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
