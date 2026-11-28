/** @type {import('tailwindcss').Config} */
// NGDT design tokens. Palette: groundwater, aquifer greens and Hyderabad's granite landscape.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F8F5',   // page background, warm off-white
        soft: '#F0F3EF',     // sunken surfaces, table headers
        surface: '#FFFFFF',  // cards
        mist: '#EAF0EF',     // soft blue-grey fills
        line: { DEFAULT: '#E4EAE5', strong: '#D3DCD5' },
        forest: { DEFAULT: '#174D3A', 600: '#1E5C46', 50: '#E8F0EC' },
        emerald: { DEFAULT: '#347A61', 50: '#EBF3EF', 100: '#D3E6DC' },
        sage: { DEFAULT: '#A5BBA8', 50: '#F1F5F1' },
        teal: { DEFAULT: '#6DABA4', 50: '#EAF4F2' },
        slate: { DEFAULT: '#253A38', 2: '#3F524F' },
        muted: '#64736E',
        risk: {
          low: '#3D7A55', lowbg: '#E6F1E9',
          med: '#9A6412', medbg: '#FBF1DD',
          high: '#B54A36', highbg: '#FBE9E4',
          crit: '#8A2A21', critbg: '#F6E1DE',
          info: '#3F6585', infobg: '#E7EEF4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        telugu: ['"Noto Sans Telugu"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
      fontSize: {
        xs: ['12px', '16px'],
        sm: ['14px', '20px'],
        base: ['15px', '24px'],
        md: ['16px', '24px'],
        lg: ['17px', '26px'],
        xl: ['20px', '28px'],
        '2xl': ['24px', '32px'],
        '3xl': ['30px', '38px'],
        '4xl': ['36px', '44px'],
        '5xl': ['44px', '50px'],
        '6xl': ['56px', '60px'],
      },
      borderRadius: { card: '14px', ctl: '10px' },
      boxShadow: {
        card: '0 1px 2px rgba(37,58,56,0.04)',
        lift: '0 6px 20px -8px rgba(37,58,56,0.18)',
        pop: '0 16px 40px -12px rgba(37,58,56,0.28)',
      },
      transitionTimingFunction: { calm: 'cubic-bezier(.2,.7,.2,1)' },
      keyframes: {
        fadeUp: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        scaleIn: { from: { opacity: '0', transform: 'translateY(8px) scale(.98)' }, to: { opacity: '1', transform: 'none' } },
        shimmer: { from: { backgroundPosition: '-400px 0' }, to: { backgroundPosition: '400px 0' } },
      },
      animation: {
        fadeUp: 'fadeUp .35s cubic-bezier(.2,.7,.2,1) both',
        fadeIn: 'fadeIn .2s ease-out both',
        scaleIn: 'scaleIn .22s cubic-bezier(.2,.7,.2,1) both',
        shimmer: 'shimmer 1.4s linear infinite',
      },
    },
  },
  plugins: [],
}
