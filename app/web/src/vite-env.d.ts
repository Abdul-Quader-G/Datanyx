/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the JalRakShak API (default: http://localhost:8000; in dev the Vite proxy serves /api) */
  readonly VITE_API_URL?: string
}
