import {
  Activity, Bell, BookOpen, Box, Building2, Database, Droplets, FlaskConical, Gauge, Home, LayoutDashboard, ListOrdered, Map, Settings,
  ShieldCheck, SlidersHorizontal, Truck, Users, Waves, type LucideIcon,
} from 'lucide-react'
import type { Role } from '../data/types'

export interface NavItem { to: string; label: string; icon: LucideIcon }
export interface RoleMeta {
  id: Role
  label: string
  who: string
  question: string
  icon: LucideIcon
  account: string
  person: string
  home: string
  nav: NavItem[]
}

const overview: NavItem = { to: '/overview', label: 'Overview', icon: LayoutDashboard }
const map: NavItem = { to: '/map', label: 'Groundwater Intelligence', icon: Map }
const alerts: NavItem = { to: '/alerts', label: 'Alerts & Notifications', icon: Bell }
const sim: NavItem = { to: '/simulation', label: '3D Aquifer Simulation', icon: Box }

export const ROLES: RoleMeta[] = [
  {
    id: 'rwa', label: 'Residents & RWAs', who: 'Gated communities, RWAs and builders', question: 'How many days of water do we have, and what should we do this week?',
    icon: Home, account: 'Green Meadows RWA · Kondapur', person: 'RWA Secretary', home: '/rwa',
    nav: [overview,
      { to: '/rwa', label: 'Community Resilience', icon: Droplets },
      { to: '/rwa/borewells', label: 'Borewell Monitoring', icon: Waves },
      { to: '/rwa/what-if', label: 'Scenario Simulator', icon: SlidersHorizontal },
      sim, map, alerts],
  },
  {
    id: 'board', label: 'Water Board', who: 'HMWSSB and the Groundwater Department', question: 'Where do we act first this week?',
    icon: Building2, account: 'HMWSSB · Planning cell', person: 'Planning Officer', home: '/overview',
    nav: [overview, map,
      { to: '/board', label: 'Action Priorities', icon: ListOrdered },
      { to: '/board/tankers', label: 'Tanker Intelligence', icon: Truck },
      sim, alerts],
  },
  {
    id: 'tanker', label: 'Tanker operators', who: 'Authorised tanker fleets', question: 'Where will demand be next week?',
    icon: Truck, account: 'Sai Ram Water Carriers · 18 tankers', person: 'Fleet Manager', home: '/tanker',
    nav: [overview, { to: '/tanker', label: 'Tanker Intelligence', icon: Truck }, map, alerts],
  },
  {
    id: 'research', label: 'Researchers & planners', who: 'Researchers, activists and city planners', question: 'Where is the evidence weakest, and where should we invest?',
    icon: FlaskConical, account: 'Urban water research group', person: 'Research Analyst', home: '/overview',
    nav: [overview, map,
      { to: '/research', label: 'Research & Insights', icon: FlaskConical },
      { to: '/research/model', label: 'Model & Backtest', icon: Gauge },
      { to: '/research/data', label: 'Data Provenance', icon: Database }, sim],
  },
  {
    id: 'admin', label: 'Administrator', who: 'Platform operations', question: 'Is the platform healthy?',
    icon: ShieldCheck, account: 'NGDT platform team', person: 'Administrator', home: '/admin',
    nav: [overview,
      { to: '/admin', label: 'System Health', icon: Activity },
      { to: '/admin/users', label: 'Users & Roles', icon: Users },
      alerts],
  },
]

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<Role, RoleMeta>

export const FOOTER_NAV: NavItem[] = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/how', label: 'How it works', icon: BookOpen },
]

export const PAGE_TITLES: Record<string, string> = {
  '/overview': 'Overview', '/map': 'Groundwater Intelligence', '/simulation': '3D Aquifer Simulation', '/alerts': 'Alerts & Notifications', '/settings': 'Settings', '/how': 'How it works',
  '/rwa': 'Community Resilience', '/rwa/borewells': 'Borewell Monitoring', '/rwa/what-if': 'Scenario Simulator',
  '/board': 'Action Priorities', '/board/tankers': 'Tanker Intelligence', '/tanker': 'Tanker Intelligence',
  '/research': 'Research & Insights', '/research/model': 'Model & Backtest', '/research/data': 'Data Provenance',
  '/admin': 'System Health', '/admin/users': 'Users & Roles',
}

export function roleForPath(path: string): Role | null {
  const seg = path.split('/')[1]
  return (['rwa', 'board', 'tanker', 'research', 'admin'] as Role[]).includes(seg as Role) ? (seg as Role) : null
}
