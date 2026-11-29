import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // /api -> the FastAPI backend (uvicorn api.main:app --port 8000). If it is not running, the app falls back to
  // its local model (src/generated/*.json), so nothing breaks.
  server: { port: 5173, open: true, proxy: { '/api': { target: 'http://localhost:8000', changeOrigin: true } } },
})
