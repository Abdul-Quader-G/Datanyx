import { ALERTS } from '../data/operations'
import type { Alert, Role } from '../data/types'

/** Alerts each role is allowed to see (spec §9.1 audiences, §13.2 access). Residents see their own community's. */
export function alertsFor(role: Role | null, communityId?: string): Alert[] {
  if (!role) return []
  if (role === 'research') return ALERTS.filter((a) => a.audience.includes('board') && a.level !== 'Act')
  return ALERTS.filter((a) => a.audience.includes(role) && (role !== 'rwa' || !communityId || !a.community_id || a.community_id === communityId))
}
