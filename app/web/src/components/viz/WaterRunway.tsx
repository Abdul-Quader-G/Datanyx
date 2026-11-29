import clsx from 'clsx'
import { useOnce } from './useOnce'

export interface RunwayDay { date: string; p10: number; p50: number; p90: number }

const dm = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const dayIndex = (from: string, to: string) => Math.round((new Date(to + 'T00:00:00').getTime() - new Date(from + 'T00:00:00').getTime()) / 86400000)

/**
 * The next 14 days as a runway (DESIGN.md §10 viz rule: graphic + exact number).
 * Each day is a column: aqua fill = projected tank level (median), faint band = likely range.
 * Markers above: today, the order-by date (amber) and when the tank is likely empty (ember).
 * Columns fill left to right once on first view (40ms stagger, 500ms).
 */
export default function WaterRunway({ days, capacity, orderBy, empty, unit = 'kL' }: {
  days: RunwayDay[]
  capacity: number
  orderBy: string
  /** Days of water left: likely range and median (days from today) */
  empty: { lo: number; mid: number; hi: number }
  unit?: string
}) {
  const { ref, on } = useOnce<HTMLDivElement>(0.3)
  const n = days.length
  const today = days[0].date
  const at = (i: number) => `${((i + 0.5) / n) * 100}%`
  const orderIdx = dayIndex(today, orderBy)
  const emptyIdx = Math.min(n - 1, Math.round(empty.mid))
  const dateAt = (d: number) => dm(days[Math.min(n - 1, Math.max(0, Math.round(d)))].date)
  const emptyText = `Tank likely empty ~${dateAt(empty.mid)} (${dateAt(empty.lo).split(' ')[0]}–${dateAt(empty.hi).split(' ')[0]})`
  const label = `Tank level over the next ${n} days, median in ${unit}: ` +
    days.map((d) => `${dm(d.date)} ${Math.round(d.p50)}`).join(', ') +
    `. Order tankers by ${dm(orderBy)}. ${emptyText}.`

  const markers = [
    { i: 0, text: `Today · ${dm(today)}`, tone: 'text-slate', line: 'bg-slate/60', row: 1, align: 'left' as const },
    { i: orderIdx, text: `Order tanker by ${dm(orderBy)}`, tone: 'text-amber', line: 'bg-amber', row: 0, align: 'center' as const },
    { i: emptyIdx, text: emptyText, tone: 'text-ember', line: 'bg-ember', row: 1, align: 'center' as const },
  ]

  return (
    <div ref={ref} role="img" aria-label={label} className="w-full">
      {/* Marker labels (two rows so neighbouring labels never collide); listed below the strip on phones */}
      <div className="relative hidden h-14 sm:block" aria-hidden>
        {markers.map((m) => (
          <div key={m.text} className={clsx('absolute flex flex-col', m.align === 'left' ? 'items-start' : '-translate-x-1/2 items-center')} style={{ left: m.align === 'left' ? 0 : at(m.i), top: m.row === 0 ? 0 : 26 }}>
            <span className={clsx('hud whitespace-nowrap', m.tone)}>{m.text}</span>
          </div>
        ))}
      </div>

      {/* The strip */}
      <div className="relative">
        {markers.map((m) => (
          <span key={m.text} aria-hidden className={clsx('absolute -top-2 bottom-0 z-10 w-px', m.line, m.i === 0 ? 'opacity-50' : 'opacity-80')} style={{ left: m.i === 0 ? 0 : at(m.i) }} />
        ))}
        <div className="flex h-[96px] items-stretch gap-1 sm:h-[128px] sm:gap-1.5">
          {days.map((d, i) => {
            const h = (v: number) => `${(Math.max(0, v) / capacity) * 100}%`
            const empty0 = d.p50 <= 0
            return (
              <div key={d.date} className={clsx('relative flex-1 overflow-hidden rounded-[8px] border bg-white/[0.03]', empty0 ? 'border-ember/40' : 'border-line')}>
                {/* likely range */}
                <span className={clsx('absolute inset-x-0 bg-aqua/15 transition-opacity duration-500 ease-out-strong', on ? 'opacity-100' : 'opacity-0')} style={{ bottom: h(d.p10), height: `calc(${h(d.p90)} - ${h(d.p10)})`, transitionDelay: `${i * 40}ms` }} />
                {/* median level */}
                <span
                  className="absolute inset-x-0 bottom-0 origin-bottom bg-aqua/80 transition-transform duration-500 ease-out-strong"
                  style={{ height: h(d.p50), transform: on ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${i * 40}ms` }}
                />
                {/* exact number (median kL) */}
                <span className={clsx('num absolute inset-x-0 top-1.5 hidden text-center font-mono text-[10px] md:block', empty0 ? 'text-ember' : 'text-slate-2')}>{Math.round(d.p50)}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Day axis */}
      <div className="mt-2 flex gap-1 sm:gap-1.5" aria-hidden>
        {days.map((d, i) => {
          const dt = new Date(d.date + 'T00:00:00')
          return <span key={d.date} className="hud flex-1 text-center text-[10px] text-muted sm:text-[11px]">{dt.getDate()}{i === 0 || dt.getDate() === 1 ? ` ${dt.toLocaleDateString('en-GB', { month: 'short' })}` : ''}</span>
        })}
      </div>

      {/* Phones: marker labels as a list; everywhere: what the strip shows */}
      <ul className="mt-3 space-y-1 sm:hidden" aria-hidden>
        {markers.slice(1).map((m) => <li key={m.text} className={clsx('hud flex items-center gap-2', m.tone)}><span className={clsx('h-2.5 w-0.5', m.line)} />{m.text}</li>)}
      </ul>
      <p className="hud mt-3 flex flex-wrap gap-x-4 gap-y-1 text-muted" aria-hidden>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-3 rounded-sm bg-aqua/80" />Tank level, {unit} (median)</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-3 rounded-sm bg-aqua/20" />Likely range</span>
        <span>Full tank {capacity} {unit}</span>
      </p>
    </div>
  )
}
