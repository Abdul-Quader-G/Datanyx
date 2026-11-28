import { Box, Building2, Calculator, Database, FlaskConical, Gauge, Home, LayoutDashboard, Map, type LucideIcon } from 'lucide-react'
import type { Role } from '../data/types'

/** A workspace tab. `match` lists the paths that mark it active (defaults to `to`). */
export interface NavItem { to: string; label: string; icon: LucideIcon; match?: string[] }
export interface RoleMeta {
  id: Role
  label: string
  who: string
  question: string
  icon: LucideIcon
  account: string
  person: string
  home: string
  /** Top-nav tabs, left to right */
  nav: NavItem[]
}

const overview: NavItem = { to: '/overview', label: 'Overview', icon: LayoutDashboard }
const map: NavItem = { to: '/map', label: 'Groundwater map', icon: Map }

export const ROLES: RoleMeta[] = [
  {
    id: 'rwa', label: 'Residents & RWAs', who: 'Gated communities, RWAs and builders', question: 'How many days of water do we have, and what should we do this week?',
    icon: Home, account: 'Green Meadows RWA · Kondapur', person: 'RWA Secretary', home: '/rwa',
    nav: [
      { to: '/rwa', label: 'Home', icon: Home },
      map,
      { to: '/simulation', label: '3D twin', icon: Box },
    ],
  },
  {
    id: 'board', label: 'Water Board', who: 'HMWSSB and the Groundwater Department', question: 'Where do we act first this week?',
    icon: Building2, account: 'HMWSSB · Planning cell', person: 'Planning Officer', home: '/board',
    nav: [
      { to: '/board', label: 'Command', icon: Gauge },
      { to: '/board/procurement', label: 'Procurement', icon: Calculator },
      map,
    ],
  },
  {
    id: 'research', label: 'Urban Planners', who: 'GHMC planners, researchers and city officials', question: 'Where should the city invest to protect groundwater?',
    icon: FlaskConical, account: 'GHMC urban planning cell', person: 'Urban Planner', home: '/overview',
    nav: [
      overview, map,
      { to: '/research', label: 'Research & insights', icon: FlaskConical },
      { to: '/research/model', label: 'Model & data', icon: Database, match: ['/research/model', '/research/data'] },
    ],
  },
]

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<Role, RoleMeta>

/** Browser tab titles */
export const PAGE_TITLES: Record<string, string> = {
  '/overview': 'Overview', '/map': 'Groundwater map', '/simulation': '3D twin', '/alerts': 'Alerts', '/settings': 'Settings', '/how': 'How it works',
  '/rwa': 'Home',
  '/board': 'Command', '/board/procurement': 'Procurement',
  '/research': 'Research & Insights', '/research/model': 'Model & Backtest', '/research/data': 'Data Provenance',
}

export function roleForPath(path: string): Role | null {
  const seg = path.split('/')[1]
  return (['rwa', 'board', 'research'] as Role[]).includes(seg as Role) ? (seg as Role) : null
}
