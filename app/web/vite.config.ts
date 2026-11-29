import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    // /api -> the FastAPI backend (uvicorn api.main:app --port 8000). If it is not running, the proxy answers
    // { api_unreachable: true } instead of a 500, and the app uses its local model (src/generated/*.json).
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (_err, _req, res) => {
            const r = res as import('node:http').ServerResponse
            if (r.headersSent || typeof r.writeHead !== 'function') return
            r.writeHead(200, { 'Content-Type': 'application/json', 'X-JalRakShak-Offline': '1' })
            r.end(JSON.stringify({ api_unreachable: true }))
          })
        },
      },
    },
  },
})
