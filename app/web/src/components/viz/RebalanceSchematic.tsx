import clsx from 'clsx'
import { DIVISIONS } from '../../data/city'
import type { Move } from '../../lib/procurement'
import { useOnce } from './useOnce'

/**
 * Schematic of the week's fleet moves (not a map): divisions as dots at their relative positions, arrows from
 * the lending division to the short one, arrow width by tankers moved. Short divisions in ember, lenders in aqua.
 * Moves marked done are drawn faded.
 */
export default function RebalanceSchematic({ moves, short, done }: { moves: Move[]; short: string[]; done: Set<number> }) {
  const { ref, on } = useOnce<HTMLDivElement>()
  const W = 420, H = 300, P = 34
  const lats = DIVISIONS.map((d) => d.lat), lngs = DIVISIONS.map((d) => d.lng)
  const [la0, la1, ln0, ln1] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const pos = new Map(DIVISIONS.map((d) => [d.name, { x: P + ((d.lng - ln0) / (ln1 - ln0)) * (W - 2 * P), y: P + ((la1 - d.lat) / (la1 - la0)) * (H - 2 * P) }]))
  const lenders = new Set(moves.map((m) => m.from))
  const maxT = Math.max(1, ...moves.map((m) => m.tankers))
  const label = `Fleet moves this week: ${moves.map((m) => `${m.tankers} tankers from ${m.from} to ${m.to}`).join('; ')}.`
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
        <defs>
          <marker id="rb-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="fill-accent" />
          </marker>
        </defs>
        {moves.map((m, i) => {
          const a = pos.get(m.from), b = pos.get(m.to)
          if (!a || !b) return null
          // Shorten so the arrow stops at the dot's edge; curve slightly so parallel moves don't overlap
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
          const sx = a.x + (dx / len) * 10, sy = a.y + (dy / len) * 10, ex = b.x - (dx / len) * 14, ey = b.y - (dy / len) * 14
          const cx = (sx + ex) / 2 - (dy / len) * 18, cy = (sy + ey) / 2 + (dx / len) * 18
          return (
            <path
              key={i}
              d={`M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}`}
              fill="none"
              markerEnd="url(#rb-arrow)"
              strokeWidth={1.5 + (m.tankers / maxT) * 4}
              strokeLinecap="round"
              className={clsx('stroke-accent transition-opacity duration-500 ease-out-strong', !on ? 'opacity-0' : done.has(i) ? 'opacity-25' : 'opacity-80')}
              style={{ transitionDelay: `${i * 60}ms` }}
            />
          )
        })}
        {DIVISIONS.map((d) => {
          const p = pos.get(d.name)!
          const isShort = short.includes(d.name)
          const lends = lenders.has(d.name)
          const left = p.x > W * 0.6
          return (
            <g key={d.name}>
              <circle cx={p.x} cy={p.y} r={isShort ? 7 : 5.5} className={isShort ? 'fill-ember' : lends ? 'fill-aqua' : 'fill-muted'} />
              <text x={p.x + (left ? -10 : 10)} y={p.y + 4} textAnchor={left ? 'end' : 'start'} className={clsx('text-[10px]', isShort ? 'fill-slate font-semibold' : 'fill-slate-2')}>{d.name}</text>
            </g>
          )
        })}
      </svg>
      <p className="hud mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted" aria-hidden>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-ember" />Short this week</span>
        <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-aqua" />Lends tankers</span>
        <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 bg-accent" />Width = tankers moved</span>
      </p>
    </div>
  )
}
