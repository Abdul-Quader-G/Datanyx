import { useEffect, useState } from 'react'

/*
 * Client for the JalRakShak API (FastAPI, `uvicorn api.main:app --port 8000`).
 * In dev, calls go to /api and Vite proxies them to http://localhost:8000. Elsewhere VITE_API_URL is used
 * (default http://localhost:8000). Every call has a 2 s timeout and returns null on failure, so callers can fall
 * back to the local model (the same results, precomputed by the pipeline) and the app keeps working offline.
 */

const BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'http://localhost:8000')
const TIMEOUT_MS = 2000
const RETRY_MS = 30000 // after a failure, use the local model for 30 s before asking the API again
let lastFail = 0

type Status = 'checking' | 'live' | 'offline'
let status: Status = 'checking'
const listeners = new Set<(s: Status) => void>()
const setStatus = (s: Status) => { if (s !== status) { status = s; listeners.forEach((l) => l(s)) } }

async function call<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (status === 'offline' && Date.now() - lastFail < RETRY_MS) return null
  const ctrl = new AbortController()
  const t = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: ctrl.signal, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } })
    if (!res.ok) throw new Error(String(res.status))
    const body = (await res.json()) as T & { api_unreachable?: boolean }
    if (body && body.api_unreachable) throw new Error('unreachable') // dev proxy: backend not running
    setStatus('live')
    return body
  } catch {
    lastFail = Date.now()
    setStatus('offline')
    return null
  } finally {
    window.clearTimeout(t)
  }
}

export const apiGet = <T,>(path: string) => call<T>(path)
export const apiPost = <T,>(path: string, body: unknown) => call<T>(path, { method: 'POST', body: JSON.stringify(body) })

let pinged: Promise<unknown> | null = null
/** "live" when the API answers /api/health, "offline" when it doesn't (the app then uses its local model). */
export function useApiStatus(): Status {
  const [s, set] = useState<Status>(status)
  useEffect(() => {
    listeners.add(set)
    if (!pinged) pinged = apiGet('/api/health')
    return () => { listeners.delete(set) }
  }, [])
  return s
}
