import clsx from 'clsx'
import { Link, useLocation } from 'react-router-dom'

/** The "Model & data" tab holds two pages; this pill switch moves between them. */
export default function ModelDataSwitch() {
  const { pathname } = useLocation()
  const items = [['/research/model', 'Model & backtest'], ['/research/data', 'Data provenance']] as const
  return (
    <nav aria-label="Model and data" className="inline-flex rounded-full border border-line p-1">
      {items.map(([to, label]) => (
        <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined} className={clsx('rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150', pathname === to ? 'bg-white/10 text-slate' : 'text-muted hover:text-slate')}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
