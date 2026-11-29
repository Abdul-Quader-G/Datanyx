import rainfallJson from '../generated/rainfall.json'
import { AS_OF } from './city'
import { HERO_ID, addDays, borewellsOf, buildFanChart, bundlesOf, firstFailingWell, getCommunity, runWhatIf } from './community'

/*
 * Plain-language facts for the story pages (landing, 3D twin, How it works), all derived from the pipeline's
 * exports so the copy never drifts from the data.
 */

const hero = getCommunity(HERO_ID)
const wells = borewellsOf(HERO_ID)
const ffName = firstFailingWell(HERO_ID)
const ff = wells.find((w) => w.name === ffName)!
const stagger = runWhatIf({ stagger: true, demandCut: 0, pits: 0, tankers: false }, HERO_ID)
const bundleA = bundlesOf(HERO_ID)[0]

export const HERO_FACTS = {
  name: hero.name,
  locality: hero.locality,
  residents: hero.residents,
  wellCount: wells.length,
  /** Median fall over the next 30 days, m (Model estimate); the same figure the resident home shows */
  declinePerMonth: (() => { const f = buildFanChart(false, HERO_ID).forecast; return f[Math.min(30, f.length - 1)].p50 - f[0].p50 })(),
  firstWell: ff.name,
  firstWellShort: ff.name.replace('Borewell ', 'BW'),
  firstWellIntake: ff.intake_m,
  firstWellDays: { p10: ff.win_p10, p50: ff.win_p50, p90: ff.win_p90 },
  firstWellPremonsoon: ff.p_premonsoon,
  staggerGain: { p10: stagger.days_p10, p50: stagger.days_p50, p90: stagger.days_p90 },
  bundleA,
  dateIn: (days: number | null) => (days == null ? null : addDays(AS_OF, days)),
}

/** IMD 2026: share of normal rain that fell (Observed). */
export const MONSOON_RATIO = (rainfallJson as { ratio: number }).ratio
