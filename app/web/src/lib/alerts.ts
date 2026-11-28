import { ALERTS } from '../data/operations'
import type { Alert, Role } from '../data/types'

/** Alerts each role is allowed to see (spec §9.1 audiences, §13.2 access). */
export function alertsFor(role: Role | null): Alert[] {
  if (!role) return []
  if (role === 'research') return ALERTS.filter((a) => a.audience.includes('board') && a.level !== 'Act')
  if (role === 'admin') return ALERTS
  return ALERTS.filter((a) => a.audience.includes(role))
}
