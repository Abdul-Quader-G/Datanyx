import { ALERTS } from '../data/operations'
import { proseProbabilities } from './format'

// Display copy: extreme probabilities read as words ("Almost certain"), never "100%"
const SHOWN = ALERTS.map((a) => ({ ...a, title: proseProbabilities(a.title), body: proseProbabilities(a.body) }))
import type { Alert, Role } from '../data/types'

/** Alerts each role is allowed to see (spec §9.1 audiences, §13.2 access). Residents see their own community's. */
export function alertsFor(role: Role | null, communityId?: string): Alert[] {
  if (!role) return []
  if (role === 'research') return SHOWN.filter((a) => a.audience.includes('board') && a.level !== 'Act')
  return SHOWN.filter((a) => a.audience.includes(role) && (role !== 'rwa' || !communityId || !a.community_id || a.community_id === communityId))
}
