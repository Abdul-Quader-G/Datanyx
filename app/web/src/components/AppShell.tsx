import clsx from 'clsx'
import { BookOpen, Droplet, LogOut } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { DEMO_RUN_ID } from '../data/city'
import type { Role } from '../data/types'
import { ROLE_BY_ID } from '../lib/roles'
import { useStore } from '../lib/store'
import { Fresh } from './ui'

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-aqua-700 text-white">
        <Droplet size={17} strokeWidth={2.4} />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-[15px] font-bold tracking-tight text-ink">NGDT</span>
          <span className="block text-[11px] text-ink-mute">Hyderabad groundwater twin</span>
        </span>
      )}
    </div>
  )
}

export default function AppShell({ role }: { role: Role }) {
  const meta = ROLE_BY_ID[role]
  const { setRole, lang, setLang } = useStore()
  const nav = useNavigate()
  const RoleIcon = meta.icon

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <aside className="border-b border-paper-line bg-paper-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-3 lg:px-5 lg:py-5">
          <Logo />
          <button onClick={() => { setRole(null); nav('/') }} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-ink-mute hover:bg-paper-sunk hover:text-ink lg:hidden">
            <LogOut size={14} /> Switch role
          </button>
        </div>
        <div className="mx-4 mb-3 hidden rounded-lg border border-paper-line bg-paper px-3 py-2.5 lg:block">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink"><RoleIcon size={14} className="text-aqua-600" />{meta.label}</div>
          <p className="mt-0.5 text-[11px] leading-snug text-ink-mute">{meta.account}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-col lg:px-3" aria-label="Sections">
          {meta.nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end
              className={({ isActive }) => clsx('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors', isActive ? 'bg-aqua-50 text-aqua-700' : 'text-ink-soft hover:bg-paper-sunk hover:text-ink')}
            >
              <n.icon size={16} /> {n.label}
            </NavLink>
          ))}
          <NavLink to="/how" className={({ isActive }) => clsx('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium lg:mt-2', isActive ? 'bg-aqua-50 text-aqua-700' : 'text-ink-soft hover:bg-paper-sunk hover:text-ink')}>
            <BookOpen size={16} /> How it works
          </NavLink>
        </nav>
        <div className="mt-auto hidden p-4 lg:block">
          <button onClick={() => { setRole(null); nav('/') }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-ink-mute hover:bg-paper-sunk hover:text-ink">
            <LogOut size={15} /> Switch role
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 border-b border-paper-line bg-paper/90 backdrop-blur">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white">Demo · 8 Mar 2027</span>
              <Fresh iso={DEMO_RUN_ID} label="Daily run" />
            </div>
            {role === 'rwa' && (
              <div role="radiogroup" aria-label="Language" className="inline-flex rounded-lg border border-paper-line bg-paper-card p-0.5 text-xs">
                {(['en', 'te'] as const).map((l) => (
                  <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={clsx('rounded-md px-2.5 py-1 font-medium', lang === l ? 'bg-aqua-700 text-white' : 'text-ink-mute hover:text-ink', l === 'te' && 'te')}>
                    {l === 'en' ? 'English' : 'తెలుగు'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
