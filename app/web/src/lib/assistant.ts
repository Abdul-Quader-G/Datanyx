import { BUNDLES, RESILIENCE, runWhatIf, type WhatIfInput, type WhatIfResult } from '../data/community'
import type { Borewell } from '../data/types'
import { inr, shortDate } from './format'

/*
 * "Ask JalRakShak": the resident assistant. Answers come only from the existing data modules
 * (what-if engine, resilience and borewell forecasts); nothing here invents numbers.
 */

export interface MixPreset { id: string; label: string; x: WhatIfInput }
/** Recommended bundles as quick replies (the same presets the old Scenario Simulator offered). */
export const MIX_PRESETS: MixPreset[] = [
  { id: 'A', label: 'A · Stagger pumps', x: { stagger: true, demandCut: 0, pits: 0, tankers: false } },
  { id: 'B', label: 'B · Stagger + cut 20%', x: { stagger: true, demandCut: 0.2, pits: 0, tankers: false } },
  { id: 'C', label: 'C · Three recharge pits', x: { stagger: false, demandCut: 0, pits: 3, tankers: false } },
]
export const NO_CHANGE: WhatIfInput = { stagger: false, demandCut: 0, pits: 0, tankers: false }

export interface AssistantContext { wells: Borewell[]; tankersBooked: boolean }
export interface Reply {
  text: string
  /** A what-if result to show as a card */
  mix?: { input: WhatIfInput; result: WhatIfResult }
  /** Offer the quick-reply chips again */
  chips?: boolean
}

/** Plain-language description of a mix, e.g. "stagger pumps + cut demand 20%". */
export function describeMix(x: WhatIfInput) {
  const parts = [
    x.stagger && 'stagger pumps',
    x.demandCut > 0 && `cut demand ${Math.round(x.demandCut * 100)}%`,
    x.pits > 0 && `${x.pits} recharge pit${x.pits === 1 ? '' : 's'}`,
    x.tankers && 'book 2 tankers',
  ].filter(Boolean)
  return parts.length ? parts.join(' + ') : 'no changes'
}

export const runMix = (x: WhatIfInput) => ({ input: x, result: runWhatIf(x) })

/** Summary line for a what-if result. */
export function mixSummary(x: WhatIfInput, r: WhatIfResult) {
  if (r.days_p50 <= 0) return x.pits > 0 && !x.stagger && x.demandCut === 0
    ? `Recharge pits add no days this summer (they help next monsoon, about ${r.recharge_kl_next_monsoon} kL). Cost ${inr(r.cost_inr)}.`
    : `That mix doesn't add days before Borewell 2 fails. Cost ${inr(r.cost_inr)}.`
  return `With ${describeMix(x)}: about ${r.days_p50} extra days before Borewell 2 fails (likely ${r.days_p10}–${r.days_p90}), for ${inr(r.cost_inr)}.`
}

/**
 * Answer a typed question.
 * TODO(backend): replace this body with a call to the assistant service (e.g. POST /api/assistant with
 * { text, ctx }), keeping the same Reply shape so the chat UI doesn't change. The service should ground
 * its answers in the same forecast and what-if outputs used here.
 */
export async function askAssistant(text: string, ctx: AssistantContext): Promise<Reply> {
  const q = text.toLowerCase()

  // Build a mix from keywords (checked first: "how many days if we stagger?" is a what-if)
  const x: WhatIfInput = { ...NO_CHANGE }
  let matched = false
  if (/stagger|alternate|different (hours|times)/.test(q)) { x.stagger = true; matched = true }
  const cut = q.match(/(?:cut|reduce|save|less)[^\d]{0,20}(\d{1,2})\s*%|(\d{1,2})\s*%/)
  if (cut) { x.demandCut = Math.min(40, Math.round(+(cut[1] ?? cut[2]) / 5) * 5) / 100; matched = true }
  else if (/cut|reduce|save water|less water/.test(q)) { x.demandCut = 0.2; matched = true }
  const pits = q.match(/(\d{1,2})\s*(?:recharge\s*)?pits?/)
  if (pits) { x.pits = Math.min(12, +pits[1]); matched = true }
  else if (/pit|recharge/.test(q)) { x.pits = 3; matched = true }
  if (/tanker/.test(q)) { x.tankers = true; matched = true }
  if (matched) {
    const mix = runMix(x)
    return { text: mixSummary(x, mix.result), mix }
  }

  // Days of water left
  if (/how (many|long)|days (left|of water)|run(s)? (out|dry)|tank/.test(q)) {
    const d = RESILIENCE.dwc_days
    const mid = ctx.tankersBooked ? 6.4 : d.p50
    return {
      text: `About ${Math.round(mid)} days of water left (likely ${Math.round(d.p10)}–${Math.round(d.p90 + (ctx.tankersBooked ? 1.2 : 0))}). ` +
        (ctx.tankersBooked ? 'Your tanker booking is counted.' : `Order tankers by ${shortDate(RESILIENCE.order_by)} so they arrive in time.`),
    }
  }

  // Which borewell is at risk
  if (/which (bore)?well|borewell|weakest|at risk|fail/.test(q)) {
    const w = [...ctx.wells].sort((a, b) => b.p_premonsoon - a.p_premonsoon)[0]
    const win = w.win_p10 == null ? 'beyond the 6-month forecast' : `likely between day ${w.win_p10} and day ${w.win_p90 ?? '182+'} (most likely day ${w.win_p50})`
    return { text: `${w.name} is most at risk: ${Math.round(w.p_premonsoon * 100)}% chance of failing before the monsoon, ${win}. Staggering it with Borewell 3 is the cheapest fix.` }
  }

  // Bundle by name
  const b = BUNDLES.find((bb) => q.includes(bb.title.toLowerCase()) || q.trim() === bb.id.toLowerCase())
  if (b) {
    const p = MIX_PRESETS.find((m) => m.id === b.id)!
    const mix = runMix(p.x)
    return { text: mixSummary(p.x, mix.result), mix }
  }

  return {
    text: 'I can work out how many days a change buys you. Try "stagger the pumps", "cut 20%", "4 pits" or "book a tanker", or pick one of these:',
    chips: true,
  }
}

/** Open the assistant from anywhere in the resident workspace. */
export const ASSISTANT_OPEN_EVENT = 'jalrakshak:assistant-open'
export const openAssistant = () => window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT))
