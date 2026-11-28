import { useInView, useReducedMotion } from 'motion/react'
import { useRef } from 'react'

/**
 * One-time entrance for the key-number graphics: `on` flips to true the first time the element is in view.
 * With reduced motion it is true from the start, so graphics render in their final state.
 */
export function useOnce<T extends Element>(amount = 0.35) {
  const ref = useRef<T>(null)
  const inView = useInView(ref, { once: true, amount })
  const reduced = useReducedMotion()
  return { ref, on: inView || !!reduced }
}

/** Risk level -> fixed meaning colour classes (DESIGN.md §5): low = aqua, medium = amber, high = ember. */
export const RISK_TEXT = { Low: 'text-risk-low', Medium: 'text-risk-med', High: 'text-risk-high' } as const
export const RISK_STROKE = { Low: 'stroke-risk-low', Medium: 'stroke-risk-med', High: 'stroke-risk-high' } as const
export const RISK_FILL = { Low: 'fill-risk-low', Medium: 'fill-risk-med', High: 'fill-risk-high' } as const
