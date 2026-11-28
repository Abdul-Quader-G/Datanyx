/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#10232b', soft: '#3b5560', mute: '#6b818a' },
        paper: { DEFAULT: '#f3f6f6', card: '#ffffff', line: '#dde5e7', sunk: '#e9eff0' },
        aqua: { 50: '#e6f3f4', 100: '#c8e5e8', 300: '#5fb3bd', 500: '#0f7480', 600: '#0b5f69', 700: '#084a52', 900: '#062f34' },
        risk: { high: '#c2410c', highbg: '#fdeee6', med: '#b7791f', medbg: '#fbf2df', low: '#2f7d4f', lowbg: '#e5f3ea' },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        display: ['"Space Grotesk"', '"IBM Plex Sans"', 'ui-sans-serif', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'Consolas', 'monospace'],
        telugu: ['"Noto Sans Telugu"', '"IBM Plex Sans"', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(16,35,43,.06), 0 1px 1px rgba(16,35,43,.04)' },
    },
  },
  plugins: [],
}
