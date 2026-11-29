import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Borewell, Role } from '../data/types'
import { AS_OF } from '../data/city'
import { HERO_ID, addDays, borewellsOf, getCommunity } from '../data/community'

export type Lang = 'en' | 'te'

export interface Report { id: string; well: string; status: 'ok' | 'low' | 'dry'; at: string }
export interface Intervention { id: string; title: string; status: 'planned' | 'observed'; at: string }

interface Store {
  role: Role | null
  setRole: (r: Role | null) => void
  lang: Lang
  setLang: (l: Lang) => void
  wells: Borewell[]
  /** Resident workspace: which (simulated) community is shown */
  communityId: string
  setCommunity: (id: string) => void
  reports: Report[]
  addReport: (well: string, status: Report['status']) => { before: string; after: string } | null
  interventions: Intervention[]
  addIntervention: (title: string, status: Intervention['status']) => void
  tankersBooked: boolean
  setTankersBooked: (b: boolean) => void
  area: Area
  setArea: (a: Area) => void
  seenAlerts: boolean
  setSeenAlerts: (b: boolean) => void
}

export type Area = 'city' | 'pilot'

const Ctx = createContext<Store | null>(null)

const VALID_ROLES: Role[] = ['rwa', 'board', 'research']

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage unavailable */ }
}

const win = (w: Borewell) => (w.win_p10 == null ? 'beyond 6 months' : `${w.win_p10}–${w.win_p90 ?? '182+'} days`)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role | null>(() => {
    // A role saved by an older build (e.g. a workspace that no longer exists) falls back to signed out.
    const r = load<string | null>('jalrakshak.role', null)
    return r && (VALID_ROLES as string[]).includes(r) ? (r as Role) : null
  })
  const [lang, setLangState] = useState<Lang>(() => load<Lang>('jalrakshak.lang', 'en'))
  const [communityId, setCommunityId] = useState<string>(() => getCommunity(load<string>('jalrakshak.community', HERO_ID)).id)
  const [wells, setWells] = useState<Borewell[]>(() => borewellsOf(communityId))
  const [reports, setReports] = useState<Report[]>([
    { id: 'r0', well: 'BW3', status: 'ok', at: `${addDays(AS_OF, -1)}T19:40:00+05:30` },
    { id: 'r-1', well: 'BW2', status: 'ok', at: `${addDays(AS_OF, -3)}T08:10:00+05:30` },
  ])
  const [interventions, setInterventions] = useState<Intervention[]>([])
  const [tankersBooked, setTankersBooked] = useState(false)
  const [area, setArea] = useState<Area>('city')
  const [seenAlerts, setSeenAlerts] = useState(false)

  const value = useMemo<Store>(() => ({
    role,
    setRole: (r) => { setRoleState(r); save('jalrakshak.role', r) },
    lang,
    setLang: (l) => { setLangState(l); save('jalrakshak.lang', l) },
    wells,
    communityId,
    setCommunity: (id) => { const c = getCommunity(id).id; setCommunityId(c); save('jalrakshak.community', c); setWells(borewellsOf(c)); setTankersBooked(false) },
    reports,
    addReport: (wellId, status) => {
      const now = new Date().toISOString()
      setReports((rs) => [{ id: Math.random().toString(36).slice(2), well: wellId, status, at: now }, ...rs])
      const w = wells.find((x) => x.id === wellId)
      if (!w) return null
      const before = win(w)
      // A new observation narrows the ensemble (§10.3). "low" also pulls the failure date in.
      let next: Borewell = { ...w, status }
      if (w.win_p10 != null) {
        const shift = status === 'low' ? -6 : status === 'dry' ? -w.win_p10 : 3
        const p10 = Math.max(0, w.win_p10 + shift + 7)
        const p90 = w.win_p90 != null ? Math.max(p10 + 8, w.win_p90 + shift - 12) : null
        const p50 = Math.round(((p10 + (p90 ?? 182)) / 2))
        const bump = status === 'low' ? 0.12 : status === 'dry' ? 0.38 : -0.04
        next = {
          ...next,
          win_p10: status === 'dry' ? 0 : p10,
          win_p50: status === 'dry' ? 0 : p50,
          win_p90: status === 'dry' ? 0 : p90,
          p_premonsoon: Math.min(0.99, Math.max(0.02, +(w.p_premonsoon + bump).toFixed(2))),
        }
      }
      setWells((ws) => ws.map((x) => (x.id === wellId ? next : x)))
      return { before, after: win(next) }
    },
    interventions,
    addIntervention: (title, status) =>
      setInterventions((xs) =>
        xs.some((i) => i.title === title)
          ? xs.map((i) => (i.title === title ? { ...i, status, at: new Date().toISOString() } : i))
          : [{ id: Math.random().toString(36).slice(2), title, status, at: new Date().toISOString() }, ...xs]),
    tankersBooked,
    setTankersBooked,
    area,
    setArea,
    seenAlerts,
    setSeenAlerts,
  }), [role, lang, wells, communityId, reports, interventions, tankersBooked, area, seenAlerts])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside provider')
  return s
}
