import { Activity, AlertTriangle, BarChart3, Building2, Database, FlaskConical, Gauge, Home, Map, NotebookPen, ShieldCheck, SlidersHorizontal, Truck, type LucideIcon } from 'lucide-react'
import type { Role } from '../data/types'

export interface RoleMeta {
  id: Role
  label: string
  who: string
  question: string
  icon: LucideIcon
  account: string
  nav: { to: string; label: string; icon: LucideIcon }[]
}

export const ROLES: RoleMeta[] = [
  {
    id: 'rwa', label: 'Residents & RWAs', who: 'Gated communities, RWAs, builders', question: 'How many days of water do we have, and what should we do this week?',
    icon: Home, account: 'Green Meadows RWA · Kondapur',
    nav: [
      { to: '/rwa', label: 'Home', icon: Home },
      { to: '/rwa/what-if', label: 'What if', icon: SlidersHorizontal },
      { to: '/rwa/log', label: 'Log & history', icon: NotebookPen },
    ],
  },
  {
    id: 'board', label: 'Water Board', who: 'HMWSSB and the Groundwater Department', question: 'Where do we act first this week?',
    icon: Building2, account: 'HMWSSB · Planning cell',
    nav: [
      { to: '/board', label: 'Priority map', icon: Map },
      { to: '/board/tankers', label: 'Tanker capacity', icon: Truck },
      { to: '/board/alerts', label: 'Alerts', icon: AlertTriangle },
    ],
  },
  {
    id: 'tanker', label: 'Tanker operators', who: 'Authorised tanker fleets', question: 'Where will demand be next week?',
    icon: Truck, account: 'Sai Ram Water Carriers · 18 tankers',
    nav: [{ to: '/tanker', label: 'Demand forecast', icon: BarChart3 }],
  },
  {
    id: 'research', label: 'Researchers & planners', who: 'Environmental researchers, activists, city planners', question: 'Where is the evidence weakest, and where should we invest?',
    icon: FlaskConical, account: 'Urban water research group',
    nav: [
      { to: '/research', label: 'Evidence gaps', icon: Map },
      { to: '/research/model', label: 'Model & backtest', icon: Gauge },
      { to: '/research/data', label: 'Data sources', icon: Database },
    ],
  },
  {
    id: 'admin', label: 'Administrator', who: 'Platform operations', question: 'Is the platform healthy?',
    icon: ShieldCheck, account: 'NGDT admin',
    nav: [{ to: '/admin', label: 'Platform health', icon: Activity }],
  },
]

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<Role, RoleMeta>
