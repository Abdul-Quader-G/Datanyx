import { useEffect, useMemo, useState } from 'react'
import { apiPost } from '../../lib/api'
import { ASSUMPTIONS, planProcurement, type Assumptions, type Plan, type RiskLevel } from '../../lib/procurement'

/*
 * One source for every Water Board money figure. The local plan (src/lib/procurement.ts) is used at once; the
 * API's plan (pipeline/procurement.py, the same method) replaces it when it answers. Requests are shared by key,
 * so Command and Procurement asking for the same plan get the same answer.
 */

const cache = new Map<string, Promise<Plan | null>>()

export function usePlan(horizonDays: number, risk: RiskLevel, a: Assumptions = ASSUMPTIONS): Plan {
  const local = useMemo(() => planProcurement(horizonDays, risk, a), [horizonDays, risk, a])
  const key = `${horizonDays}|${risk}|${JSON.stringify(a)}`
  const [live, setLive] = useState<{ key: string; plan: Plan } | null>(null)
  useEffect(() => {
    let alive = true
    const t = window.setTimeout(() => {
      let req = cache.get(key)
      if (!req) {
        req = apiPost<Plan>('/api/procurement', { horizon_days: horizonDays, risk_level: risk, assumptions: a })
        cache.set(key, req)
        req.then((p) => { if (!p) cache.delete(key) }) // retry next time if the API was unreachable
      }
      req.then((p) => { if (alive && p) setLive({ key, plan: p }) })
    }, 250)
    return () => { alive = false; window.clearTimeout(t) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return live?.key === key ? live.plan : local
}

/** The headline savings: 30-day reactive cost minus planned cost, at the given risk level (default assumptions). */
export const SAVINGS_HORIZON = 30
