import { DIVISIONS } from '../data/city'
import { DIVISION_FORECASTS } from '../data/operations'
import type { DivisionForecast } from '../data/types'

/*
 * Tanker procurement maths for the Water Board (pure functions; every input comes from DIVISION_FORECASTS
 * plus the ASSUMPTIONS below).
 *
 * In plain words:
 * - Each division's daily bookings are treated as a bell curve fitted to its forecast: the middle is the P50,
 *   and the spread comes from the P10–P90 range (an 80% range is 2.563 standard deviations wide).
 * - A booking is one 5 kL trip. A contracted fleet is paid for every day, used or not. Bookings above the
 *   contracted fleet are either hired at emergency (private) rates, or lost to private tankers.
 * - For any fleet size we work out the expected trips left unmet (the part of the bell curve above the fleet)
 *   and so the expected total cost: contract cost + emergency cost.
 * - The cheapest fleet is the classic "newsvendor" answer: contract up to the point where the chance of running
 *   short equals cu / (cu + co), with cu = emergency − contract (cost of being one trip short) and
 *   co = contract (cost of one idle contracted trip).
 * - "Shortage risk we accept" (P50 / P75 / P90) sets a floor: the fleet must cover demand up to that percentile
 *   on an average day. The recommendation is the larger of the cheapest fleet and that floor.
 * All money is an estimate that depends on the assumptions.
 */

export interface Assumptions {
  tariffDomestic5kl: number
  tariffCommercial5kl: number
  tripsPerTankerPerDay: number
  contractCostPerTrip: number
  emergencyHireCostPerTrip: number
  backlogHoursPerUnfilledTrip: number
}

export const ASSUMPTIONS: Assumptions = {
  tariffDomestic5kl: 500,
  tariffCommercial5kl: 850,
  tripsPerTankerPerDay: 6,
  contractCostPerTrip: 400,
  emergencyHireCostPerTrip: 1000,
  backlogHoursPerUnfilledTrip: 24,
}

export const ASSUMPTION_META: Record<keyof Assumptions, { label: string; unit: string; source: string; step: number; min: number }> = {
  tariffDomestic5kl: { label: 'Domestic tariff, 5 kL', unit: '₹ per trip', source: 'HMWSSB tariff', step: 10, min: 0 },
  tariffCommercial5kl: { label: 'Commercial tariff, 5 kL', unit: '₹ per trip', source: 'HMWSSB tariff', step: 10, min: 0 },
  tripsPerTankerPerDay: { label: 'Trips per tanker per day', unit: 'trips', source: 'Assumption (used across the app)', step: 1, min: 1 },
  contractCostPerTrip: { label: 'Contract cost per trip', unit: '₹ per trip', source: 'Assumption', step: 10, min: 0 },
  emergencyHireCostPerTrip: { label: 'Emergency hire per trip', unit: '₹ per trip', source: 'Assumption (private rates run ~2× the tariff)', step: 10, min: 0 },
  backlogHoursPerUnfilledTrip: { label: 'Backlog per unfilled trip', unit: 'hours', source: 'Assumption', step: 1, min: 0 },
}

export type RiskLevel = 'P50' | 'P75' | 'P90'
const RISK_Q: Record<RiskLevel, number> = { P50: 0.5, P75: 0.75, P90: 0.9 }

/* ---------- normal distribution helpers ---------- */
const SQRT2PI = Math.sqrt(2 * Math.PI)
const pdf = (z: number) => Math.exp(-0.5 * z * z) / SQRT2PI
function cdf(z: number) {
  // Abramowitz & Stegun 7.1.26 (|error| < 1.5e-7)
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2)
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2)
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y)
}

/** Daily bookings in a division as a normal approximation of its forecast. */
export function demandDist(d: DivisionForecast, day: number) {
  const f = d.forecast[Math.min(day, d.forecast.length - 1)]
  return { mu: f.p50, sigma: Math.max(1, (f.p90 - f.p10) / 2.563) }
}

/** Expected trips above a fleet of `c` trips: E[(D − c)+]. */
function expectedShort(mu: number, sigma: number, c: number) {
  const z = (c - mu) / sigma
  return sigma * (pdf(z) - z * (1 - cdf(z)))
}

const days = (d: DivisionForecast, h: number) => Array.from({ length: h }, (_, i) => demandDist(d, i))

/** Fleet (trips/day) at which the average daily chance of covering demand equals `q`. Bisection; monotone in c. */
function coverAt(ds: { mu: number; sigma: number }[], q: number) {
  let lo = 0, hi = Math.max(...ds.map((x) => x.mu + 6 * x.sigma))
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    const cover = ds.reduce((s, x) => s + cdf((mid - x.mu) / x.sigma), 0) / ds.length
    if (cover < q) lo = mid; else hi = mid
  }
  return (lo + hi) / 2
}

function costAt(ds: { mu: number; sigma: number }[], c: number, a: Assumptions) {
  const unmet = ds.reduce((s, x) => s + expectedShort(x.mu, x.sigma, c), 0)
  const contractCost = c * a.contractCostPerTrip * ds.length
  const emergencyCost = unmet * a.emergencyHireCostPerTrip
  return { unmet, contractCost, emergencyCost, total: contractCost + emergencyCost }
}

export interface DivisionPlan {
  division: string
  /** Mean daily demand over the horizon (P10 / P50 / P90 of the forecast) */
  demand: { p10: number; p50: number; p90: number }
  currentTrips: number
  sweetSpotTrips: number
  contractedTrips: number
  contractedTankers: number
  expectedUnmetTrips: number
  contractCost: number
  emergencyCost: number
  totalCost: number
  /** Today's fleet (current capacity) with every shortfall hired at emergency rates */
  reactive: { unmet: number; total: number }
}
export interface CurvePoint { tankers: number; contractCost: number; emergencyCost: number; total: number }
export interface Plan {
  horizonDays: number
  risk: RiskLevel
  criticalRatio: number
  divisions: DivisionPlan[]
  total: {
    contractedTrips: number; contractedTankers: number; sweetSpotTankers: number; currentTankers: number
    expectedUnmetTrips: number; contractCost: number; emergencyCost: number; totalCost: number; reactiveCost: number
  }
  savingsVsReactive: number
  costCurve: CurvePoint[]
  sweetSpot: CurvePoint
}

export function planProcurement(horizonDays: number, risk: RiskLevel, a: Assumptions = ASSUMPTIONS, forecasts: DivisionForecast[] = DIVISION_FORECASTS): Plan {
  const trips = Math.max(1, a.tripsPerTankerPerDay)
  const cu = a.emergencyHireCostPerTrip - a.contractCostPerTrip
  const co = a.contractCostPerTrip
  const cr = cu <= 0 ? 0 : co <= 0 ? 1 : cu / (cu + co)
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length

  const divisions = forecasts.map((d): DivisionPlan & { _ds: { mu: number; sigma: number }[] } => {
    const ds = days(d, horizonDays)
    const sweet = cr <= 0 ? 0 : coverAt(ds, Math.min(0.999, cr))
    const floor = coverAt(ds, RISK_Q[risk])
    const contractedTankers = Math.ceil(Math.max(sweet, floor) / trips)
    const contractedTrips = contractedTankers * trips
    const c = costAt(ds, contractedTrips, a)
    const r = costAt(ds, d.capacity, a)
    const fc = d.forecast.slice(0, horizonDays)
    return {
      division: d.division,
      demand: { p10: Math.round(mean(fc.map((f) => f.p10))), p50: Math.round(mean(fc.map((f) => f.p50))), p90: Math.round(mean(fc.map((f) => f.p90))) },
      currentTrips: d.capacity,
      sweetSpotTrips: sweet,
      contractedTrips,
      contractedTankers,
      expectedUnmetTrips: c.unmet,
      contractCost: c.contractCost,
      emergencyCost: c.emergencyCost,
      totalCost: c.total,
      reactive: { unmet: r.unmet, total: r.total },
      _ds: ds,
    }
  })

  const sum = (k: (x: DivisionPlan) => number) => divisions.reduce((s, x) => s + k(x), 0)
  const total = {
    contractedTrips: sum((x) => x.contractedTrips),
    contractedTankers: sum((x) => x.contractedTankers),
    sweetSpotTankers: sum((x) => x.sweetSpotTrips) / trips,
    currentTankers: sum((x) => x.currentTrips) / trips,
    expectedUnmetTrips: sum((x) => x.expectedUnmetTrips),
    contractCost: sum((x) => x.contractCost),
    emergencyCost: sum((x) => x.emergencyCost),
    totalCost: sum((x) => x.totalCost),
    reactiveCost: sum((x) => x.reactive.total),
  }

  // Cost curve: every division's fleet scaled from −30% to +50% of the recommendation
  const costCurve: CurvePoint[] = []
  for (let s = 0.7; s <= 1.5001; s += 0.02) {
    let contractCost = 0, emergencyCost = 0, fleet = 0
    for (const d of divisions) {
      const c = costAt(d._ds, d.contractedTrips * s, a)
      contractCost += c.contractCost; emergencyCost += c.emergencyCost; fleet += d.contractedTrips * s
    }
    costCurve.push({ tankers: fleet / trips, contractCost, emergencyCost, total: contractCost + emergencyCost })
  }
  const sweetSpot = costCurve.reduce((m, p) => (p.total < m.total ? p : m), costCurve[0])

  return {
    horizonDays, risk, criticalRatio: cr,
    divisions: divisions.map(({ _ds, ...rest }) => rest),
    total,
    savingsVsReactive: total.reactiveCost - total.totalCost,
    costCurve,
    sweetSpot,
  }
}

/* ---------- this week: rebalancing ---------- */

export interface Move { from: string; to: string; tankers: number; tripsCovered: number }

const week = (d: DivisionForecast) => d.forecast.slice(0, 7)

/**
 * Greedy weekly rebalancing in whole tankers. Repeatedly moves ONE tanker (tripsPerTankerPerDay trips a day)
 * from a surplus division (weekly mean P50 below capacity) to a short one, choosing the move that most reduces
 * the week's expected unmet bookings (receiver's gain minus donor's loss). It stops when no move saves at least
 * one booking over the week, so donors are never stripped past the point where they would lose more than the
 * receiver gains. Only each division's net change matters, so the tankers are then paired up nearest donor first
 * (division centres from the city data), giving a few large moves instead of many small ones.
 */
export function rebalancePlan(a: Assumptions = ASSUMPTIONS, forecasts: DivisionForecast[] = DIVISION_FORECASTS): Move[] {
  const trips = Math.max(1, a.tripsPerTankerPerDay)
  const ds = new Map(forecasts.map((d) => [d.division, days(d, 7)]))
  const cap: Record<string, number> = Object.fromEntries(forecasts.map((d) => [d.division, d.capacity]))
  const meanP50 = (d: DivisionForecast) => week(d).reduce((s, f) => s + f.p50, 0) / 7
  const donors = forecasts.filter((d) => meanP50(d) < d.capacity).map((d) => d.division)
  const takers = forecasts.filter((d) => meanP50(d) > d.capacity).map((d) => d.division)
  const unmet = (name: string, c: number) => ds.get(name)!.reduce((s, x) => s + expectedShort(x.mu, x.sigma, c), 0)
  const give: Record<string, number> = {}
  const take: Record<string, number> = {}
  for (let guard = 0; guard < 2000; guard++) {
    let best: { from: string; to: string; net: number } | null = null
    for (const f of donors) {
      if (cap[f] < trips) continue
      const loss = unmet(f, cap[f] - trips) - unmet(f, cap[f])
      for (const t of takers) {
        const net = unmet(t, cap[t]) - unmet(t, cap[t] + trips) - loss
        if (!best || net > best.net) best = { from: f, to: t, net }
      }
    }
    if (!best || best.net < 1) break
    cap[best.from] -= trips
    cap[best.to] += trips
    give[best.from] = (give[best.from] ?? 0) + 1
    take[best.to] = (take[best.to] ?? 0) + 1
  }
  // Pair receivers (largest need first) with their nearest donors
  const pos = new Map(DIVISIONS.map((d) => [d.name, d]))
  const dist = (x: string, y: string) => { const p = pos.get(x), q = pos.get(y); return p && q ? Math.hypot(p.lat - q.lat, p.lng - q.lng) : 0 }
  const moves: Move[] = []
  for (const [to, n] of Object.entries(take).sort((x, y) => y[1] - x[1])) {
    let left = n
    for (const from of Object.keys(give).filter((f) => give[f] > 0).sort((x, y) => dist(x, to) - dist(y, to))) {
      if (left <= 0) break
      const t = Math.min(left, give[from])
      give[from] -= t
      left -= t
      moves.push({ from, to, tankers: t, tripsCovered: t * trips })
    }
  }
  return moves.sort((x, y) => y.tankers - x.tankers)
}

/** Expected unmet bookings over the week for each division at given capacities. */
function weekUnmet(capacity: Record<string, number>, forecasts: DivisionForecast[]) {
  return forecasts.reduce((s, d) => s + days(d, 7).reduce((t, x) => t + expectedShort(x.mu, x.sigma, capacity[d.division]), 0), 0)
}

export interface WeekSummary {
  /** Mean bookings per day over the next 7 days, all divisions. Range = sum of division P10s / P90s (conservative). */
  bookings: { p10: number; p50: number; p90: number }
  /** Daily totals for the next 7 days, for the demand-vs-capacity graphic */
  daily: { date: string; p10: number; p50: number; p90: number }[]
  capacity: number
  divisionsShort: string[]
  moves: Move[]
  bookingsWeek: number
  unfilledBefore: number
  unfilledAfter: number
  /** Bookings filled thanks to rebalancing × domestic tariff (instead of going to private tankers) */
  revenueKept: number
  /** Reactive hiring (today's fleet + emergency trips) minus the planned week (cheapest fleet) */
  emergencyAvoided: { reactive: number; planned: number; saved: number }
  backlogHoursAvoided: number
}

export function weekSummary(a: Assumptions = ASSUMPTIONS, forecasts: DivisionForecast[] = DIVISION_FORECASTS): WeekSummary {
  const daily = Array.from({ length: 7 }, (_, i) => ({
    date: forecasts[0].forecast[i].date,
    p10: forecasts.reduce((s, d) => s + d.forecast[i].p10, 0),
    p50: forecasts.reduce((s, d) => s + d.forecast[i].p50, 0),
    p90: forecasts.reduce((s, d) => s + d.forecast[i].p90, 0),
  }))
  const avg = (k: 'p10' | 'p50' | 'p90') => daily.reduce((s, x) => s + x[k], 0) / 7
  const capacity = forecasts.reduce((s, d) => s + d.capacity, 0)
  const divisionsShort = forecasts.filter((d) => week(d).reduce((s, f) => s + f.p50, 0) / 7 > d.capacity).map((d) => d.division)

  const moves = rebalancePlan(a, forecasts)
  const before: Record<string, number> = Object.fromEntries(forecasts.map((d) => [d.division, d.capacity]))
  const after = { ...before }
  for (const m of moves) { after[m.from] -= m.tankers * a.tripsPerTankerPerDay; after[m.to] += m.tankers * a.tripsPerTankerPerDay }
  const unfilledBefore = weekUnmet(before, forecasts)
  const unfilledAfter = weekUnmet(after, forecasts)
  const filledByRebalancing = Math.max(0, unfilledBefore - unfilledAfter)

  const plan = planProcurement(7, 'P50', a, forecasts)
  return {
    bookings: { p10: avg('p10'), p50: avg('p50'), p90: avg('p90') },
    daily,
    capacity,
    divisionsShort,
    moves,
    bookingsWeek: daily.reduce((s, x) => s + x.p50, 0),
    unfilledBefore,
    unfilledAfter,
    revenueKept: filledByRebalancing * a.tariffDomestic5kl,
    emergencyAvoided: { reactive: plan.total.reactiveCost, planned: plan.total.totalCost, saved: plan.savingsVsReactive },
    backlogHoursAvoided: filledByRebalancing * a.backlogHoursPerUnfilledTrip,
  }
}

/* ---------- division shortfall and reactive vs planned (Water Board pages) ---------- */

/** Expected bookings above capacity over the next `nDays` (E[(D − capacity)+] summed per day). Default: 72 h. */
export function expectedShortfall(d: DivisionForecast, nDays = 3, capacity = d.capacity) {
  return days(d, nDays).reduce((s, x) => s + expectedShort(x.mu, x.sigma, capacity), 0)
}

export interface BeforeAfter { reactive: number; planned: number }
/**
 * Reactive (today's fleet, every booking above it hired at the emergency rate) vs planned (the recommended
 * contract, with only the residual shortfall hired) over the plan's horizon. Needs a plan computed locally
 * (per-division reactive figures).
 */
export function reactiveVsPlanned(plan: Plan, a: Assumptions = ASSUMPTIONS) {
  const reactiveUnmet = plan.divisions.reduce((s, d) => s + d.reactive.unmet, 0)
  const plannedUnmet = plan.total.expectedUnmetTrips
  return {
    emergencySpend: { reactive: reactiveUnmet * a.emergencyHireCostPerTrip, planned: plan.total.emergencyCost } as BeforeAfter,
    bookingsLost: { reactive: reactiveUnmet, planned: plannedUnmet } as BeforeAfter,
    backlogHours: { reactive: reactiveUnmet * a.backlogHoursPerUnfilledTrip, planned: plannedUnmet * a.backlogHoursPerUnfilledTrip } as BeforeAfter,
  }
}

/* ---------- money formatting (Indian units) ---------- */
/** ₹ in lakh / crore with one decimal: ₹8.4 crore, ₹3.2 lakh, ₹42,000. */
/** ₹ split for display: { value: 9.2, unit: 'lakh' }. */
export function rupeeParts(n: number): { value: number; unit: 'crore' | 'lakh' | '' } {
  const v = Math.round(n)
  if (Math.abs(v) >= 1e7) return { value: +(v / 1e7).toFixed(1), unit: 'crore' }
  if (Math.abs(v) >= 1e5) return { value: +(v / 1e5).toFixed(1), unit: 'lakh' }
  return { value: v, unit: '' }
}

export function rupees(n: number) {
  const v = Math.round(n)
  if (Math.abs(v) >= 1e7) return `₹${(v / 1e7).toFixed(1)} crore`
  if (Math.abs(v) >= 1e5) return `₹${(v / 1e5).toFixed(1)} lakh`
  return `₹${v.toLocaleString('en-IN')}`
}
