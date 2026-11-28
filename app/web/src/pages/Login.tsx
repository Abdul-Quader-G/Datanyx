import { ArrowRight, BookOpen } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../components/AppShell'
import { ROLES } from '../lib/roles'
import { useStore } from '../lib/store'

const FACTS = [
  { value: '11.10 m', label: 'Average depth to water in Hyderabad district, Nov 2026', sub: '4.80 m a year earlier' },
  { value: '6,000–7,000', label: 'Tanker bookings a day in October', sub: 'normally an off-season month' },
  { value: '≈ 90%', label: 'Share of tanker demand from west Hyderabad', sub: 'Kukatpally, Serilingampally, Gachibowli, Madhapur' },
  { value: '0.5–25.4 m', label: 'Fall in one year within the same district', sub: 'Nallakunta compared with Golconda' },
]

export default function Login() {
  const { setRole } = useStore()
  const nav = useNavigate()

  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between px-4 sm:px-8">
          <Logo />
          <Link to="/how" className="inline-flex items-center gap-2 rounded-ctl px-3 py-2 text-[15px] font-medium text-slate-2 hover:bg-soft hover:text-slate"><BookOpen size={18} /> How it works</Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-8">
        <section className="grid gap-12 py-14 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div className="min-w-0 animate-fadeUp">
            <p className="eyebrow">Community water stress forecasting and early warning</p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.12] tracking-tight text-slate sm:text-5xl sm:leading-[1.1]">
              Know when the borewells will run dry, before the tank is empty.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-2">
              NGDT is a neighbourhood groundwater digital twin for Hyderabad. It combines monitoring wells, rainfall, borewell records and tanker data on hexagons of about 0.7 km², forecasts each borewell's failure window with honest ranges, and tells every group what to do next.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {['Forecasts with uncertainty', 'Borewell failure windows', 'Days of water cover', 'Costed actions', 'Where to act first'].map((t) => (
                <span key={t} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm text-slate-2">{t}</span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 self-start sm:grid-cols-2">
            {FACTS.map((f, i) => (
              <div key={f.value} className="animate-fadeUp rounded-card border border-line bg-surface p-5" style={{ animationDelay: `${80 + i * 60}ms` }}>
                <p className="num text-3xl font-semibold tracking-tight text-forest">{f.value}</p>
                <p className="mt-2 text-[15px] font-medium leading-snug text-slate">{f.label}</p>
                <p className="mt-1 text-sm text-muted">{f.sub}</p>
              </div>
            ))}
            <p className="text-[13px] text-muted sm:col-span-2">Sources: Telangana Today (Nov 2026), The South First (Nov 2026), The News Minute (2025).</p>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-slate">Sign in to your workspace</h2>
          <p className="mt-1 text-md text-muted">Demo accounts. Each role opens on the decision it has to make.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {ROLES.map((r) => (
              <button
                key={r.id}
                onClick={() => { setRole(r.id); nav(r.home) }}
                className="group flex flex-col rounded-card border border-line bg-surface p-5 text-left transition-all duration-200 ease-calm hover:-translate-y-0.5 hover:border-emerald/40 hover:shadow-lift"
              >
                <span className="grid h-11 w-11 place-items-center rounded-ctl bg-emerald-50 text-forest"><r.icon size={21} /></span>
                <span className="mt-4 text-lg font-semibold text-slate">{r.label}</span>
                <span className="mt-1 text-sm text-muted">{r.who}</span>
                <span className="mt-4 flex-1 text-[15px] leading-snug text-slate-2">“{r.question}”</span>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald">
                  Continue <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
