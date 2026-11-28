import clsx from 'clsx'
import { Bell, ChevronDown, ChevronRight, LogOut, MapPin, PanelLeftClose, PanelLeftOpen, Search, Settings } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CELLS, DEMO_RUN_ID } from '../data/city'
import { alertsFor } from '../lib/alerts'
import { clockTime, timeAgo } from '../lib/format'
import { FOOTER_NAV, PAGE_TITLES, ROLE_BY_ID, ROLES } from '../lib/roles'
import { useStore, type Area } from '../lib/store'
import type { Role } from '../data/types'
import { LevelBadge } from './ui'

export function Logo({ compact = false, invert = false }: { compact?: boolean; invert?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={clsx('grid h-9 w-9 shrink-0 place-items-center rounded-[10px]', invert ? 'bg-white text-forest' : 'bg-forest text-white')}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><path d="M12 2.5S5.5 10 5.5 14.2a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z" fill="currentColor" /><path d="M8.6 15.4c.6 1.6 2 2.6 3.6 2.7" stroke={invert ? '#fff' : '#174D3A'} strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
      </span>
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className={clsx('block text-[17px] font-bold tracking-tight', invert ? 'text-white' : 'text-slate')}>NGDT</span>
          <span className={clsx('block truncate text-xs', invert ? 'text-white/70' : 'text-muted')}>Groundwater Digital Twin</span>
        </span>
      )}
    </div>
  )
}

function useOutside<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [open, close])
  return ref
}

/* ---------- Search: localities and pages ---------- */
function GlobalSearch({ role }: { role: Role }) {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const localities = useMemo(() => {
    const best = new Map<string, (typeof CELLS)[number]>()
    CELLS.forEach((c) => { const b = best.get(c.locality); if (!b || c.pri > b.pri) best.set(c.locality, c) })
    return [...best.values()]
  }, [])
  const pages = ROLE_BY_ID[role].nav
  const term = q.trim().toLowerCase()
  const results = term
    ? [
        ...localities.filter((c) => c.locality.toLowerCase().includes(term)).slice(0, 6).map((c) => ({ key: c.h3, label: c.locality, sub: `Neighbourhood · priority ${c.pri}`, go: () => nav(`/map?h3=${c.h3}`) })),
        ...pages.filter((p) => p.label.toLowerCase().includes(term)).map((p) => ({ key: p.to, label: p.label, sub: 'Page', go: () => nav(p.to) })),
      ]
    : []
  const pick = (k: number) => { results[k]?.go(); setQ(''); setOpen(false) }
  return (
    <div ref={ref} className="relative w-full min-w-[240px] max-w-[360px]">
      <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id="global-search"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setI(0) }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, results.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) }
          if (e.key === 'Enter') pick(i)
        }}
        placeholder="Search neighbourhoods or pages"
        aria-label="Search neighbourhoods or pages"
        role="combobox"
        aria-expanded={open && results.length > 0}
        className="h-10 w-full rounded-ctl border border-line bg-canvas pl-10 pr-3 text-sm text-slate placeholder:text-muted focus:border-emerald/50 focus:bg-surface focus:outline-none"
      />
      {open && term && (
        <div className="absolute left-0 right-0 top-12 z-40 animate-scaleIn overflow-hidden rounded-card border border-line bg-surface shadow-pop" role="listbox">
          {results.length === 0 ? <p className="px-4 py-3 text-sm text-muted">No neighbourhood or page matches "{q}".</p> : results.map((r, k) => (
            <button key={r.key} role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => pick(k)} className={clsx('flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left', k === i && 'bg-canvas')}>
              <span className="text-sm font-medium text-slate">{r.label}</span>
              <span className="text-xs text-muted">{r.sub}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Notifications({ role }: { role: Role }) {
  const [open, setOpen] = useState(false)
  const { seenAlerts, setSeenAlerts } = useStore()
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const list = alertsFor(role)
  const unread = seenAlerts ? 0 : list.length
  return (
    <div ref={ref} className="relative">
      <button onClick={() => { setOpen(!open); setSeenAlerts(true) }} aria-label={`Notifications, ${unread} unread`} className="relative grid h-10 w-10 place-items-center rounded-ctl text-slate-2 hover:bg-soft">
        <Bell size={19} />
        {unread > 0 && <span className="num absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-risk-high px-1 text-[11px] font-semibold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-[min(92vw,380px)] animate-scaleIn overflow-hidden rounded-card border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-md font-semibold text-slate">Notifications</p>
            <span className="text-xs text-muted">{list.length} open</span>
          </div>
          <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
            {list.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-center gap-2"><LevelBadge level={a.level} /><span className="ml-auto text-xs text-muted">{timeAgo(a.opened_at)}</span></div>
                <p className="mt-1.5 text-sm font-medium text-slate">{a.title}</p>
                <p className="text-[13px] text-muted">{a.scope}</p>
              </li>
            ))}
          </ul>
          <Link to="/alerts" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 border-t border-line py-2.5 text-sm font-medium text-emerald hover:bg-canvas">View all alerts <ChevronRight size={15} /></Link>
        </div>
      )}
    </div>
  )
}

function ProfileMenu({ role }: { role: Role }) {
  const meta = ROLE_BY_ID[role]
  const [open, setOpen] = useState(false)
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const { setRole } = useStore()
  const nav = useNavigate()
  const initials = meta.person.split(' ').map((w) => w[0]).join('').slice(0, 2)
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2.5 rounded-ctl py-1 pl-1 pr-2 hover:bg-soft">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-50 text-[13px] font-semibold text-forest">{initials}</span>
        <span className="hidden whitespace-nowrap text-left leading-tight 2xl:block">
          <span className="block text-sm font-medium text-slate">{meta.person}</span>
          <span className="block text-xs text-muted">{meta.label}</span>
        </span>
        <ChevronDown size={15} className="hidden text-muted 2xl:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-72 animate-scaleIn overflow-hidden rounded-card border border-line bg-surface shadow-pop">
          <div className="border-b border-line px-4 py-3">
            <p className="text-md font-semibold text-slate">{meta.person}</p>
            <p className="text-sm text-muted">{meta.account}</p>
          </div>
          <p className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-muted">Switch demo role</p>
          {ROLES.map((r) => (
            <button key={r.id} onClick={() => { setRole(r.id); setOpen(false); nav(r.home) }} className={clsx('flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-canvas', r.id === role ? 'font-semibold text-forest' : 'text-slate-2')}>
              <r.icon size={16} /> {r.label}
            </button>
          ))}
          <div className="mt-1 border-t border-line">
            <Link to="/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-2 hover:bg-canvas"><Settings size={16} /> Settings</Link>
            <button onClick={() => { setRole(null); nav('/') }} className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-slate-2 hover:bg-canvas"><LogOut size={16} /> Sign out</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AppShell({ role }: { role: Role }) {
  const meta = ROLE_BY_ID[role]
  const { collapsed, setCollapsed, lang, setLang, area, setArea } = useStore()
  const loc = useLocation()
  const nav = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const title = PAGE_TITLES[loc.pathname] ?? 'NGDT'

  useEffect(() => { setMobileOpen(false); window.scrollTo({ top: 0 }) }, [loc.pathname])

  const navLink = (to: string, label: string, Icon: typeof Bell) => (
    <NavLink
      key={to}
      to={to}
      end
      title={collapsed ? label : undefined}
      className={({ isActive }) => clsx(
        'group relative flex items-center gap-3 rounded-ctl px-3 py-2.5 text-[15px] font-medium transition-colors duration-150',
        isActive ? 'bg-emerald-50 text-forest' : 'text-slate-2 hover:bg-soft hover:text-slate',
        collapsed && 'lg:justify-center lg:px-0',
      )}
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 top-2 h-[calc(100%-16px)] w-[3px] rounded-r bg-forest" aria-hidden />}
          <Icon size={19} className={clsx('shrink-0', isActive ? 'text-forest' : 'text-muted group-hover:text-slate-2')} />
          <span className={clsx('truncate', collapsed && 'lg:hidden')}>{label}</span>
        </>
      )}
    </NavLink>
  )

  return (
    <div className="flex min-h-full">
      {/* Sidebar */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-line bg-surface transition-[transform,width] duration-200 ease-calm lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-pop' : '-translate-x-full',
        collapsed ? 'lg:w-[76px]' : 'lg:w-[264px]',
      )}>
        <div className={clsx('flex h-[68px] items-center border-b border-line px-5', collapsed && 'lg:justify-center lg:px-0')}>
          <Link to="/overview" aria-label="NGDT overview"><Logo compact={collapsed} /></Link>
        </div>
        <div className={clsx('px-4 pt-4', collapsed && 'lg:hidden')}>
          <div className="rounded-ctl bg-canvas px-3.5 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate"><meta.icon size={16} className="text-emerald" />{meta.label}</div>
            <p className="mt-0.5 truncate text-[13px] text-muted">{meta.account}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main">
          {meta.nav.map((n) => navLink(n.to, n.label, n.icon))}
        </nav>
        <div className="space-y-1 border-t border-line px-3 py-3">
          {FOOTER_NAV.map((n) => navLink(n.to, n.label, n.icon))}
          <button onClick={() => setCollapsed(!collapsed)} className={clsx('hidden w-full items-center gap-3 rounded-ctl px-3 py-2.5 text-[15px] font-medium text-muted hover:bg-soft hover:text-slate lg:flex', collapsed && 'lg:justify-center lg:px-0')} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={19} /> : <><PanelLeftClose size={19} /> Collapse</>}
          </button>
        </div>
      </aside>
      {mobileOpen && <div className="fixed inset-0 z-30 animate-fadeIn bg-slate/30 lg:hidden" onClick={() => setMobileOpen(false)} />}

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-ctl text-slate-2 hover:bg-soft lg:hidden" aria-label="Open menu"><PanelLeftOpen size={20} /></button>
            <div className="min-w-0 flex-1 lg:flex-none lg:basis-[220px]">
              <p className="truncate text-[13px] text-muted">{meta.label} <span className="mx-1">/</span></p>
              <p className="truncate text-md font-semibold leading-tight text-slate">{title}</p>
            </div>
            <div className="hidden flex-1 justify-center md:flex"><GlobalSearch role={role} /></div>
            <div className="flex items-center gap-1 sm:gap-2">
              <label className="relative hidden xl:block">
                <span className="sr-only">Area</span>
                <MapPin size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-emerald" />
                <select
                  id="area-select"
                  value={area}
                  onChange={(e) => { setArea(e.target.value as Area); if (loc.pathname !== '/map') nav('/map') }}
                  className="h-10 appearance-none rounded-ctl border border-line bg-surface pl-9 pr-8 text-sm font-medium text-slate hover:border-emerald/40"
                >
                  <option value="city">Hyderabad · GHMC</option>
                  <option value="pilot">Western pilot cluster</option>
                </select>
                <ChevronDown size={15} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
              </label>
              <span className="hidden items-center gap-2 whitespace-nowrap rounded-ctl bg-canvas px-3 py-2 text-[13px] text-slate-2 lg:flex" title="Daily model run, 8 March 2027. Each panel shows its own data age too.">
                <span className="h-2 w-2 rounded-full bg-risk-low" aria-hidden />
                <span className="hidden 2xl:inline">Model run</span> <span className="num font-semibold">{clockTime(DEMO_RUN_ID)} · 8 Mar</span>
              </span>
              {role === 'rwa' && (
                <div role="radiogroup" aria-label="Language" className="inline-flex rounded-ctl bg-soft p-1 text-sm">
                  {(['en', 'te'] as const).map((l) => (
                    <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={clsx('rounded-lg px-2.5 py-1 font-medium transition-colors', lang === l ? 'bg-surface text-forest shadow-card' : 'text-muted hover:text-slate', l === 'te' && 'te')}>
                      {l === 'en' ? 'EN' : 'తెలుగు'}
                    </button>
                  ))}
                </div>
              )}
              <Notifications role={role} />
              <ProfileMenu role={role} />
            </div>
          </div>
          <div className="border-t border-line bg-risk-medbg/60 px-4 py-1.5 text-center text-[13px] text-risk-med sm:px-6">
            Demo scenario on 8 March 2027 · terrain, rainfall and population are real open data; wells, communities and tanker figures are synthetic
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1320px] animate-fadeUp px-4 py-8 sm:px-6 lg:px-8 lg:py-10" key={loc.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
