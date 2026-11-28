import clsx from 'clsx'
import { riskLevel } from '../ui'
import { RISK_STROKE, RISK_TEXT, useOnce } from './useOnce'

/** "Chance of failing before the monsoon" as a ring in the risk colour, % in the centre (whole numbers). */
export default function ProbabilityRing({ p, size = 64, what = 'chance of failing before the monsoon', showLevel = true }: { p: number; size?: number; what?: string; showLevel?: boolean }) {
  const { ref, on } = useOnce<HTMLDivElement>()
  const lvl = riskLevel(p)
  const pct = Math.round(p * 100)
  const R = 26, C = 2 * Math.PI * R
  return (
    <div ref={ref} className="flex items-center gap-3">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" role="img" aria-label={`${pct}% ${what} (${lvl} risk)`}>
          <circle cx="32" cy="32" r={R} fill="none" className="stroke-white/[0.08]" strokeWidth="6" />
          <circle
            cx="32" cy="32" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
            className={clsx(RISK_STROKE[lvl], 'transition-[stroke-dashoffset] duration-700 ease-out-strong')}
            strokeDasharray={C}
            strokeDashoffset={on ? C * (1 - p) : C}
          />
        </svg>
        <span className={clsx('num absolute inset-0 grid place-items-center font-display text-[15px] font-bold', RISK_TEXT[lvl])} aria-hidden>{pct}%</span>
      </div>
      {showLevel && (
        <span className="min-w-0">
          <span className={clsx('block text-sm font-semibold', RISK_TEXT[lvl])}>{lvl} risk</span>
          <span className="block text-[13px] leading-snug text-muted">{what}</span>
        </span>
      )}
    </div>
  )
}
