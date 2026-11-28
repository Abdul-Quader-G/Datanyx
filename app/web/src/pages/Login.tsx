import { ArrowRight, BookOpen } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../components/AppShell'
import { ROLES } from '../lib/roles'
import { useStore } from '../lib/store'

const FACTS = [
  { value: '11.10 m', label: 'Hyderabad district average depth to water, Nov 2026', sub: 'was 4.80 m a year earlier' },
  { value: '6,000–7,000', label: 'Tanker bookings a day in October', sub: 'normally an off-season month' },
  { value: '≈ 90%', label: 'Share of tanker demand from west Hyderabad', sub: 'Kukatpally, Serilingampally, Gachibowli, Madhapur' },
  { value: '0.5–25.4 m', label: 'Fall in one year, inside the same district', sub: 'Nallakunta vs Golconda' },
]

export default function Login() {
  const { setRole } = useStore()
  const nav = useNavigate()
  const homes: Record<string, string> = { rwa: '/rwa', board: '/board', tanker: '/tanker', research: '/research', admin: '/admin' }

  return (
    <div className="min-h-full bg-paper">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <Link to="/how" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-sunk hover:text-ink">
          <BookOpen size={16} /> How it works
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <section className="grid gap-10 py-6 lg:grid-cols-[1.1fr_1fr] lg:py-10">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-aqua-600">Community water stress forecasting and early warning</p>
            <h1 className="mt-3 text-balance font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">
              Know when the borewells will run dry, before the tank is empty.
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-ink-soft">
              A neighbourhood groundwater digital twin for Hyderabad. It combines monitoring wells, rainfall, borewell records and tanker data on a hexagon grid of about 0.7 km², forecasts each borewell's failure window with honest ranges, and tells every group what to do next.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              {['Forecast with uncertainty', 'Borewell failure windows', 'Days of water left', 'Costed actions', 'Where to act first'].map((t) => (
                <span key={t} className="rounded-full border border-paper-line bg-white px-3 py-1 text-ink-soft">{t}</span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 self-start">
            {FACTS.map((f) => (
              <div key={f.value} className="rounded-xl border border-paper-line bg-white p-4">
                <p className="font-display text-2xl font-bold tabular-nums text-aqua-700">{f.value}</p>
                <p className="mt-1 text-[13px] font-medium leading-snug text-ink">{f.label}</p>
                <p className="mt-1 text-xs text-ink-mute">{f.sub}</p>
              </div>
            ))}
            <p className="col-span-2 text-[11px] text-ink-mute">Sources: Telangana Today (Nov 2026), The South First (Nov 2026), The News Minute (2025).</p>
          </div>
        </section>

        <section className="mt-4">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Sign in to your view</h2>
              <p className="text-sm text-ink-mute">Demo accounts. Each role opens on the one decision it has to make.</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {ROLES.map((r) => (
              <button
                key={r.id}
                onClick={() => { setRole(r.id); nav(homes[r.id]) }}
                className="group flex flex-col rounded-xl border border-paper-line bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-aqua-300 hover:shadow-md"
              >
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-aqua-50 text-aqua-700"><r.icon size={18} /></span>
                <span className="mt-3 font-display text-[15px] font-semibold text-ink">{r.label}</span>
                <span className="mt-0.5 text-xs text-ink-mute">{r.who}</span>
                <span className="mt-3 flex-1 text-[13px] italic leading-snug text-ink-soft">"{r.question}"</span>
                <span className="mt-4 flex items-center gap-1 text-xs font-semibold text-aqua-700">
                  Continue <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
