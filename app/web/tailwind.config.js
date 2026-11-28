/** @type {import('tailwindcss').Config} */
// JalRakShak design tokens (DESIGN.md §5).
// The workspace tokens (canvas, surface, slate, line, forest, emerald, risk …) are CSS variables defined in
// src/index.css: light values on :root, Story-palette values under `.dark`. Every workspace root carries
// `.dark`, so pages restyle without per-class changes. `--a-*` gives a token its own alpha (glass surfaces).
const v = (name) => `rgb(var(--c-${name}) / calc(var(--a-${name}, 1) * <alpha-value>))`

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: v('canvas'),   // page background / sunken fills
        soft: v('soft'),       // sunken surfaces, table headers
        surface: v('surface'), // cards
        mist: v('mist'),       // soft fills
        line: { DEFAULT: v('line'), strong: v('line-strong') },
        forest: { DEFAULT: v('forest'), 600: v('forest-600'), 50: v('forest-50') },
        emerald: { DEFAULT: v('emerald'), 50: v('emerald-50'), 100: v('emerald-100'), glow: '#34D399' },
        sage: { DEFAULT: v('sage'), 50: v('sage-50') },
        teal: { DEFAULT: v('teal'), 50: v('teal-50') },
        slate: { DEFAULT: v('slate'), 2: v('slate-2') },
        muted: v('muted'),
        pri: '#D88B5A',      // priority index bars
        voi: v('voi'),       // value-of-information figures (lighter on dark)
        risk: {
          low: v('risk-low'), lowbg: v('risk-lowbg'),
          med: v('risk-med'), medbg: v('risk-medbg'),
          high: v('risk-high'), highbg: v('risk-highbg'),
          crit: v('risk-crit'), critbg: v('risk-critbg'),
          info: v('risk-info'), infobg: v('risk-infobg'),
          'crit-dark': '#FF4D3D', // critical risk on dark
        },
        // Workspace hues: ambient glows and accent tint only, set per role (never a meaning colour).
        sky: '#3B82F6',
        indigo: '#6366F1',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        // Story palette (DESIGN.md §5): dark, cinematic. Amber = dryness/risk, aqua = water.
        night: { DEFAULT: '#05090B', 2: '#0A1417' },
        glass: { DEFAULT: 'rgba(255,255,255,0.04)', line: 'rgba(255,255,255,0.09)' },
        ink: { DEFAULT: '#EAF2F0', 2: '#A9BAB6', 3: '#6E807C' },
        amber: '#F5A524',
        ember: '#E8692E',
        aqua: { DEFAULT: '#3FD6CB', deep: '#147C86' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        telugu: ['"Noto Sans Telugu"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'Consolas', 'monospace'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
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
      // Cards 20px and controls 12px on dark (DESIGN.md §9); `.dark` sets the variables.
      borderRadius: { card: 'var(--r-card)', ctl: 'var(--r-ctl)' },
      // No drop shadows on dark (DESIGN.md §9): `.dark` sets these to none.
      boxShadow: { card: 'var(--shadow-card)', lift: 'var(--shadow-lift)', pop: 'var(--shadow-pop)' },
      transitionTimingFunction: {
        calm: 'cubic-bezier(.2,.7,.2,1)',
        'out-strong': 'cubic-bezier(0.23, 1, 0.32, 1)',     // entrances, press feedback
        'in-out-strong': 'cubic-bezier(0.77, 0, 0.175, 1)', // on-screen movement (cross-section water table)
      },
      keyframes: {
        fadeUp: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        scaleIn: { from: { opacity: '0', transform: 'translateY(8px) scale(.98)' }, to: { opacity: '1', transform: 'none' } },
        shimmer: { from: { backgroundPosition: '-400px 0' }, to: { backgroundPosition: '400px 0' } },
        wordRise: { from: { transform: 'translateY(110%)' }, to: { transform: 'none' } },
        drawerIn: { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        popIn: { from: { opacity: '0', transform: 'scale(0.96)' }, to: { opacity: '1', transform: 'none' } },
        msgIn: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        drain: { '0%': { transform: 'translateY(-100%)' }, '100%': { transform: 'translateY(100%)' } },
      },
      animation: {
        fadeUp: 'fadeUp .35s cubic-bezier(.2,.7,.2,1) both',
        fadeIn: 'fadeIn .2s ease-out both',
        scaleIn: 'scaleIn .22s cubic-bezier(.2,.7,.2,1) both',
        shimmer: 'shimmer 1.4s linear infinite',
        rise: 'fadeUp 300ms cubic-bezier(0.23, 1, 0.32, 1) both', // landing hero, first load only
        drawerIn: 'drawerIn 300ms cubic-bezier(0.32, 0.72, 0, 1) both', // right-side drawer (iOS sheet curve)
        popIn: 'popIn 180ms cubic-bezier(0.23, 1, 0.32, 1) both', // dropdowns, from the trigger origin
        chatIn: 'popIn 220ms cubic-bezier(0.23, 1, 0.32, 1) both', // assistant panel, from the button origin
        msgIn: 'msgIn 200ms cubic-bezier(0.23, 1, 0.32, 1) both', // chat messages
        'word-rise': 'wordRise 700ms cubic-bezier(0.23, 1, 0.32, 1) both', // hero headline, words rise from a mask
        drain: 'drain 2s cubic-bezier(0.77, 0, 0.175, 1) infinite', // scroll cue: water draining down a line
      },
    },
  },
  plugins: [
    // Hover motion only on devices with a real pointer, so taps on touch screens don't trigger it.
    ({ addVariant }) => addVariant('can-hover', '@media (hover: hover) and (pointer: fine)'),
  ],
}
