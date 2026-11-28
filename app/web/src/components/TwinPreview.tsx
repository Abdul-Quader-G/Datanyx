import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { AquiferSim } from '../sim/aquifer'
import { storyFrame } from '../sim/story'
import GroundSection from './GroundSection'

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * Live preview of the 3D twin: the cinematic scene at the point in the story where Borewell 2 has failed.
 * Three.js loads lazily; the scene renders only while on screen (AquiferSim pauses itself off screen).
 */
export default function TwinPreview({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [state, setState] = useState<'pending' | 'ok' | 'none'>('pending')
  useEffect(() => {
    if (!hasWebGL()) { setState('none'); return }
    let disposed = false
    let sim: AquiferSim | null = null
    import('../sim/aquifer').then(({ AquiferSim }) => {
      if (disposed || !host.current) return
      try {
        sim = new AquiferSim(host.current, { cinematic: true })
        const f = storyFrame(0.56) // about day 42: Borewell 2 dry, Borewell 3 at risk soon
        sim.setCameraLerp('overview', 'section', 0.25)
        sim.update({ dtw: f.dtw, p05: f.p05, p95: f.p95, wells: f.wells, stagger: false, raining: false, monsoon: false, pits: false, showRange: true, showCones: true, labels: false })
        if (reduced) { sim.setStill(true); sim.setAutoOrbit(0) }
        setState('ok')
      } catch {
        setState('none')
      }
    }).catch(() => setState('none'))
    return () => { disposed = true; sim?.dispose() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className={className}>
      <div ref={host} aria-hidden className={state === 'ok' ? 'absolute inset-0 transition-opacity duration-700 ease-out-strong opacity-100' : 'absolute inset-0 opacity-0'} />
      {state === 'none' && <div className="absolute inset-0 grid place-items-center p-6"><div className="w-full max-w-md"><GroundSection /></div></div>}
    </div>
  )
}
