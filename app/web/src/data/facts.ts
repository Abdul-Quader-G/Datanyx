import rainfallJson from '../generated/rainfall.json'
import { AS_OF } from './city'
import { HERO_ID, addDays, borewellsOf, buildFanChart, bundlesOf, firstFailingWell, getCommunity, runWhatIf } from './community'

/*
 * Plain-language facts for the story pages (landing, 3D twin, How it works), all derived from the pipeline's
 * exports so the copy never drifts from the data. `factsFor(id)` per community; HERO_FACTS = Green Meadows.
 */

export interface Facts {
  name: string
  locality: string
  residents: number
  wellCount: number
  /** Median fall over the next 30 days, m (Model estimate); the same figure the resident home shows */
  declinePerMonth: number
  firstWell: string
  firstWellShort: string
  firstWellIntake: number
  /** True when the first well to fail also has the shallowest pump intake */
  firstIsShallowest: boolean
  firstWellDays: { p10: number | null; p50: number | null; p90: number | null }
  firstWellPremonsoon: number
  staggerGain: { p10: number; p50: number; p90: number }
  bundleA: ReturnType<typeof bundlesOf>[number]
  dateIn: (days: number | null) => string | null
}

const cache = new Map<string, Facts>()

export function factsFor(id: string = HERO_ID): Facts {
  const hit = cache.get(id)
  if (hit) return hit
  const c = getCommunity(id)
  const wells = borewellsOf(c.id)
  const ffName = firstFailingWell(c.id)
  const ff = wells.find((w) => w.name === ffName) ?? wells[0]
  const stagger = runWhatIf({ stagger: true, demandCut: 0, pits: 0, tankers: false }, c.id)
  const fan = buildFanChart(false, c.id).forecast
  const f: Facts = {
    name: c.name,
    locality: c.locality,
    residents: c.residents,
    wellCount: wells.length,
    declinePerMonth: fan[Math.min(30, fan.length - 1)].p50 - fan[0].p50,
    firstWell: ff?.name ?? 'the first borewell',
    firstWellShort: (ff?.name ?? '').replace('Borewell ', 'BW'),
    firstWellIntake: ff?.intake_m ?? 0,
    firstIsShallowest: !!ff && ff.intake_m <= Math.min(...wells.map((w) => w.intake_m)),
    firstWellDays: { p10: ff?.win_p10 ?? null, p50: ff?.win_p50 ?? null, p90: ff?.win_p90 ?? null },
    firstWellPremonsoon: ff?.p_premonsoon ?? 0,
    staggerGain: { p10: stagger.days_p10, p50: stagger.days_p50, p90: stagger.days_p90 },
    bundleA: bundlesOf(c.id)[0],
    dateIn: (days: number | null) => (days == null ? null : addDays(AS_OF, days)),
  }
  cache.set(id, f)
  return f
}

export const HERO_FACTS = factsFor(HERO_ID)

/** IMD 2026: share of normal rain that fell (Observed). */
export const MONSOON_RATIO = (rainfallJson as { ratio: number }).ratio
