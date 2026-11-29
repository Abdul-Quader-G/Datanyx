import clsx from 'clsx'
import { Bell, ChevronRight, LogOut, Menu, Repeat, Settings, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { Role } from '../data/types'
import { alertsFor } from '../lib/alerts'
import { useApiStatus } from '../lib/api'
import { BRAND_NAME } from '../lib/brand'
import { timeAgo } from '../lib/format'
import { PAGE_TITLES, ROLE_BY_ID, type NavItem } from '../lib/roles'
import { useStore } from '../lib/store'
import { DarkContext } from '../lib/theme'
import AskAssistant from './AskAssistant'
import { Logo } from './BrandMark'
import { LevelBadge } from './ui'

/*
 * Workspace shell (DESIGN.md §10): every workspace is dark, with a floating glass top nav like the landing page.
 * The root carries `.dark` (tokens resolve to the Story palette) and `ws-<role>`, which sets the role's hue:
 * ambient glows and the accent tint only. Meaning colours (amber = dry/risk, aqua = water) never change.
 */

const ICON_BTN = 'relative grid h-10 w-10 place-items-center rounded-full text-ink-2 transition-[transform,color,background-color] duration-150 ease-out-strong hover:bg-white/[0.06] hover:text-ink active:scale-[0.97]'
const PANEL = 'absolute right-0 top-[52px] z-50 origin-top-right animate-scaleIn overflow-hidden rounded-[20px] border border-line bg-night-2/95 backdrop-blur-[12px]'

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

const isActive = (t: NavItem, path: string) => (t.match ?? [t.to]).includes(path)

/* ---------- Tabs with a sliding accent underline ---------- */
function Tabs({ tabs }: { tabs: NavItem[] }) {
  const { pathname } = useLocation()
  const refs = useRef<(HTMLAnchorElement | null)[]>([])
  const active = tabs.findIndex((t) => isActive(t, pathname))
  // Underline: fixed 100px bar moved with translateX/scaleX only. It slides between tabs, but appears in place
  // (no slide) the first time and after visiting a page that has no tab.
  const [bar, setBar] = useState({ x: 0, w: 0, show: false, slide: false })
  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[active]
      setBar((b) => (el ? { x: el.offsetLeft, w: el.offsetWidth, show: true, slide: b.show } : { ...b, show: false, slide: false }))
    }
    measure()
    document.fonts?.ready.then(measure).catch(() => {})
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [active])
  return (
    <div className="relative flex items-center gap-1">
      {tabs.map((t, i) => (
        <Link
          key={t.to}
          ref={(el) => { refs.current[i] = el }}
          to={t.to}
          aria-current={i === active ? 'page' : undefined}
          className={clsx('whitespace-nowrap rounded-full px-4 py-2.5 text-[15px] font-medium transition-colors duration-150', i === active ? 'text-ink' : 'text-ink-2 hover:text-ink')}
        >
          {t.label}
        </Link>
      ))}
      <span
        aria-hidden
        className={clsx('pointer-events-none absolute -bottom-0.5 left-0 h-[2px] w-[100px] origin-left rounded-full bg-accent', bar.slide && 'transition-transform duration-200 ease-out-strong', bar.show ? 'opacity-100' : 'opacity-0')}
        style={{ transform: `translateX(${bar.x + 14}px) scaleX(${Math.max(0, bar.w - 28) / 100})` }}
      />
    </div>
  )
}

/* ---------- Right-hand controls ---------- */
function LangToggle({ className }: { className?: string }) {
  const { lang, setLang } = useStore()
  return (
    <div role="radiogroup" aria-label="Language" className={clsx('inline-flex rounded-full border border-line p-0.5 text-sm', className)}>
      {(['en', 'te'] as const).map((l) => (
        <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={clsx('rounded-full px-2.5 py-1 font-medium transition-colors duration-150', lang === l ? 'bg-white/10 text-ink' : 'text-ink-3 hover:text-ink', l === 'te' && 'te')}>
          {l === 'en' ? 'EN' : 'తె'}
        </button>
      ))}
    </div>
  )
}

function Notifications({ role }: { role: Role }) {
  const [open, setOpen] = useState(false)
  const { seenAlerts, setSeenAlerts, tankersBooked, communityId } = useStore()
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const all = alertsFor(role, communityId).filter((a) => !(tankersBooked && a.rule === 'Order tankers now'))
  const latest = [...all].sort((a, b) => b.opened_at.localeCompare(a.opened_at)).slice(0, 5)
  const unread = !seenAlerts && all.length > 0
  return (
    <div ref={ref} className="relative">
      <button onClick={() => { setOpen(!open); setSeenAlerts(true) }} aria-expanded={open} aria-label={unread ? `Alerts, ${all.length} unread` : 'Alerts'} className={ICON_BTN}>
        <Bell size={19} strokeWidth={1.75} />
        {unread && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-risk-crit ring-2 ring-night" aria-hidden />}
      </button>
      {open && (
        <div className={clsx(PANEL, 'w-[min(92vw,380px)]')}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-md font-bold text-ink">Alerts</p>
            <span className="hud text-ink-3">{all.length} open</span>
          </div>
          <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
            {latest.map((a) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-center gap-2"><LevelBadge level={a.level} /><span className="ml-auto text-xs text-ink-3">{timeAgo(a.opened_at)}</span></div>
                <p className="mt-1.5 text-sm font-medium text-ink">{a.title}</p>
                <p className="text-[13px] text-ink-3">{a.scope}</p>
              </li>
            ))}
          </ul>
          <Link to="/alerts" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 border-t border-line py-3 text-sm font-medium text-accent transition-colors duration-150 hover:bg-white/[0.04]">
            View all <ChevronRight size={15} />
          </Link>
        </div>
      )}
    </div>
  )
}

/** Which model answers interactive questions: the live API, or the app's built-in copy of the same results. */
function ModelStatus({ s }: { s: ReturnType<typeof useApiStatus> }) {
  return (
    <p className="hud mt-2 flex items-center gap-2 text-[11px] text-ink-3" title={s === 'live' ? 'Interactive answers come from the JalRakShak API' : 'The API is not reachable; answers come from the built-in copy of the latest model run'}>
      <span className={s === 'live' ? 'h-1.5 w-1.5 rounded-full bg-aqua' : 'h-1.5 w-1.5 rounded-full bg-ink-3'} aria-hidden />
      {s === 'live' ? 'Live model' : s === 'offline' ? 'Offline' : 'Checking model…'}
    </p>
  )
}

function useSignOut() {
  const { setRole } = useStore()
  const nav = useNavigate()
  return () => { setRole(null); nav('/') }
}

function ProfileMenu({ role }: { role: Role }) {
  const meta = ROLE_BY_ID[role]
  const [open, setOpen] = useState(false)
  const ref = useOutside<HTMLDivElement>(open, () => setOpen(false))
  const signOut = useSignOut()
  const api = useApiStatus() // pings /api/health once when the workspace opens
  const initials = meta.person.split(' ').map((w) => w[0]).join('').slice(0, 2)
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Account: ${meta.person}`} className="ml-1 grid h-10 w-10 place-items-center rounded-full bg-accent/15 text-[13px] font-semibold text-ink ring-2 ring-accent/60 transition-transform duration-150 ease-out-strong active:scale-[0.97]">
        {initials}
      </button>
      {open && (
        <div className={clsx(PANEL, 'w-72')}>
          <div className="border-b border-line px-4 py-3.5">
            <p className="text-md font-semibold text-ink">{meta.person}</p>
            {/* Role-colour dot: the workspace hue, next to the account name */}
            <p className="mt-0.5 flex items-center gap-2 text-sm text-ink-2"><span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden />{meta.account}</p>
            <p className="hud mt-1.5 text-ink-3">{meta.label}</p>
            <ModelStatus s={api} />
          </div>
          <Link to="/login" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-ink-2 transition-colors duration-150 hover:bg-white/[0.04] hover:text-ink"><Repeat size={16} strokeWidth={1.75} /> Switch role</Link>
          <button onClick={signOut} className="flex w-full items-center gap-3 border-t border-line px-4 py-2.5 text-sm text-ink-2 transition-colors duration-150 hover:bg-white/[0.04] hover:text-ink"><LogOut size={16} strokeWidth={1.75} /> Sign out</button>
        </div>
      )}
    </div>
  )
}

/* ---------- Mobile sheet (<1024px) ---------- */
function MobileSheet({ role, onClose }: { role: Role; onClose: () => void }) {
  const meta = ROLE_BY_ID[role]
  const { pathname } = useLocation()
  const signOut = useSignOut()
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const row = 'flex items-center gap-3 rounded-[14px] px-4 py-3 text-[15px] font-medium transition-colors duration-150'
  return (
    <>
      <div className="fixed inset-0 z-30 animate-fadeIn bg-night/60" onClick={onClose} aria-hidden />
      <div role="dialog" aria-label="Menu" className="absolute inset-x-3 top-[calc(100%+8px)] z-40 origin-top animate-scaleIn rounded-[20px] border border-line bg-night-2/95 p-2 backdrop-blur-[12px] sm:inset-x-6">
        <nav aria-label="Workspace">
          {meta.nav.map((t) => {
            const on = isActive(t, pathname)
            return (
              <Link key={t.to} to={t.to} aria-current={on ? 'page' : undefined} className={clsx(row, on ? 'bg-white/[0.06] text-ink' : 'text-ink-2 hover:bg-white/[0.04] hover:text-ink')}>
                <t.icon size={18} strokeWidth={1.75} className={on ? 'text-accent' : 'text-ink-3'} /> {t.label}
                {on && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />}
              </Link>
            )
          })}
        </nav>
        <div className="mt-2 space-y-1 border-t border-line pt-2">
          {role === 'rwa' && <div className="flex items-center justify-between px-4 py-2"><span className="hud text-ink-3">Language</span><LangToggle /></div>}
          <Link to="/settings" className={clsx(row, 'text-ink-2 hover:bg-white/[0.04] hover:text-ink')}><Settings size={18} strokeWidth={1.75} className="text-ink-3" /> Settings</Link>
          <Link to="/login" className={clsx(row, 'text-ink-2 hover:bg-white/[0.04] hover:text-ink')}><Repeat size={18} strokeWidth={1.75} className="text-ink-3" /> Switch role</Link>
          <button onClick={signOut} className={clsx(row, 'w-full text-ink-2 hover:bg-white/[0.04] hover:text-ink')}><LogOut size={18} strokeWidth={1.75} className="text-ink-3" /> Sign out</button>
        </div>
      </div>
    </>
  )
}

/* ---------- Top nav ---------- */
function TopNav({ role }: { role: Role }) {
  const meta = ROLE_BY_ID[role]
  const { pathname } = useLocation()
  const [sheet, setSheet] = useState(false)
  useEffect(() => { setSheet(false) }, [pathname])
  return (
    <header className="sticky top-3 z-40 px-3 sm:top-4 sm:px-6">
      <div className="relative mx-auto max-w-7xl">
        <nav aria-label="Main" className="grid h-20 grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-full border border-line bg-night/55 px-5 backdrop-blur-[12px] sm:px-6">
          <Link to={meta.home} aria-label={`${BRAND_NAME} home`} className="col-start-1 min-w-0 justify-self-start">
            <span className="lg:hidden"><Logo size={36} tagline={false} /></span>
            <span className="hidden lg:block xl:hidden"><Logo size={40} compact /></span>
            <span className="hidden xl:block"><Logo size={40} /></span>
          </Link>
          <div className="col-start-2 hidden lg:block"><Tabs tabs={meta.nav} /></div>
          <div className="col-start-3 flex items-center gap-1 justify-self-end">
            {role === 'rwa' && <LangToggle className="mr-1 hidden lg:inline-flex" />}
            <Notifications role={role} />
            <Link to="/settings" aria-label="Settings" className={clsx(ICON_BTN, 'hidden lg:grid', pathname === '/settings' && 'text-ink')}><Settings size={19} strokeWidth={1.75} /></Link>
            <span className="hidden lg:block"><ProfileMenu role={role} /></span>
            <button onClick={() => setSheet(!sheet)} aria-expanded={sheet} aria-label={sheet ? 'Close menu' : 'Open menu'} className={clsx(ICON_BTN, 'lg:hidden')}>
              {sheet ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>
        {sheet && <MobileSheet role={role} onClose={() => setSheet(false)} />}
      </div>
    </header>
  )
}

export default function AppShell({ role }: { role: Role }) {
  const loc = useLocation()

  // Night overscroll and selection, like the Story pages
  useEffect(() => {
    document.documentElement.classList.add('story')
    return () => document.documentElement.classList.remove('story')
  }, [])
  useEffect(() => {
    document.title = `${PAGE_TITLES[loc.pathname] ?? BRAND_NAME} · ${BRAND_NAME}`
    if (!loc.hash) window.scrollTo({ top: 0 })
  }, [loc.pathname, loc.hash])

  return (
    <DarkContext.Provider value>
      <div className={clsx('dark', `ws-${role}`, 'relative min-h-screen bg-night font-sans text-slate')}>
        {/* Static ambient glows in the workspace hue (never animated) */}
        <div aria-hidden className="glow-ws-a pointer-events-none fixed inset-0" />
        <div aria-hidden className="glow-ws-b pointer-events-none fixed inset-0" />
        <TopNav role={role} />
        <main key={loc.pathname} className="relative mx-auto w-full max-w-7xl animate-fadeUp px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-10">
          <Outlet />
        </main>
        {/* Ask JalRakShak: residents only */}
        {role === 'rwa' && <AskAssistant />}
        <div aria-hidden className="grain" />
      </div>
    </DarkContext.Provider>
  )
}
