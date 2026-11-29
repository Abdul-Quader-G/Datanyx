import { ArrowDown, ArrowLeft, CloudRain, Cpu, Database, Hexagon, LayoutDashboard, RotateCcw, Users, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/BrandMark'
import { AS_OF, META } from '../data/city'
import { BRAND_NAME } from '../lib/brand'
import { shortDate } from '../lib/format'
import { SectionTitle } from '../components/ui'

const LAYERS = [
  { icon: Waves, title: 'Sources', body: 'Monitoring wells and recorders, rainfall history and forecasts, borewell records, tanker bookings, community logs and sensor kits.', chips: ['CGWB / India-WRIS', 'CHIRPS · IMD', 'Open-Meteo', 'HMWSSB tankers', 'RWA logs'] },
  { icon: Database, title: 'Quality control and storage', body: 'Every reading is checked for range, spikes, flatlines and pumping versus rest level, given an error estimate, and stored once. Gaps are never filled in.', chips: ['11 QC checks', 'Error per source', 'No imputation'] },
  { icon: Cpu, title: 'Twin core', body: 'A daily water balance on about 900 hexagons, run 100 times with different aquifer properties, rainfall and monsoon dates. Each morning new observations correct it.', chips: ['Hex water balance', '100-member ensemble', 'Ensemble Kalman filter', 'Failure engine', 'Scenario engine'] },
  { icon: LayoutDashboard, title: 'Role views and alerts', body: 'One website, three roles. Each opens on the decision it has to make, with a range and confidence on every number.', chips: ['Residents & RWAs', 'Water Board', 'Urban Planners'] },
]

const TERMS = [
  { t: 'Days of water cover', d: 'Water in your tanks divided by the expected daily shortfall (what you use minus what borewells and municipal supply give), from 2,000 simulated futures.' },
  { t: 'Order-by date', d: 'The last day you can book a tanker and still be 95% sure the tank does not run dry while you wait for delivery.' },
  { t: 'Borewell failure window', d: 'The range of days in which water above the pump drops below 3 m, counting drawdown from your own and nearby pumps.' },
  { t: 'Confidence (High / Medium / Low)', d: 'How much nearby, recent data supports a number. Shown as a meter, a pattern and a word. Low means "read it as a range".' },
  { t: 'Action Priority Index', d: 'A 0–100 score for the Water Board: hazard, people exposed, urgency, ability to cope, and how much can be done per rupee. Ranked with a range.' },
  { t: 'Season of benefit', d: 'Every action is tagged Immediate, Next rain event or Next monsoon, so recharge pits are never presented as a summer fix.' },
]

export default function HowItWorks({ standalone = false }: { standalone?: boolean }) {
  const content = (
    <div className="mx-auto max-w-4xl">
      <p className="eyebrow">How it works</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate sm:text-4xl">From sparse wells to a dated warning for one housing society</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-2">
        State monitoring reports district averages once a month, but borewells fail one apartment complex at a time. {BRAND_NAME} combines the few official wells with community logs and tanker records in one model, so every neighbourhood gets a forecast, a failure window and costed actions, with honest uncertainty.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Hexagon, k: '≈ 900 hexagons', v: 'each about 0.74 km², across GHMC' },
          { icon: CloudRain, k: '100 futures', v: 'rainfall, monsoon onset and aquifer properties vary' },
          { icon: RotateCcw, k: 'Every morning', v: 'new data corrects the model before 07:30' },
        ].map((x) => (
          <div key={x.k} className="rounded-card border border-line bg-surface p-5 shadow-card">
            <x.icon size={20} className="text-emerald" />
            <p className="mt-3 text-xl font-semibold text-slate">{x.k}</p>
            <p className="mt-0.5 text-[15px] text-muted">{x.v}</p>
          </div>
        ))}
      </div>

      <SectionTitle sub="What residents log flows back as new data for the next morning's run">Four layers, one loop</SectionTitle>
      <ol>
        {LAYERS.map((l, i) => (
          <li key={l.title}>
            <div className="rounded-card border border-line bg-surface p-6 shadow-card">
              <div className="flex items-center gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-ctl bg-emerald-50 text-forest"><l.icon size={20} /></span>
                <div>
                  <p className="text-[13px] font-semibold uppercase tracking-wider text-muted">Layer {i + 1}</p>
                  <h3 className="text-lg font-semibold text-slate">{l.title}</h3>
                </div>
              </div>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-2">{l.body}</p>
              <div className="mt-4 flex flex-wrap gap-2">{l.chips.map((c) => <span key={c} className="rounded-md bg-soft px-2.5 py-1 text-[13px] text-slate-2">{c}</span>)}</div>
            </div>
            {i < LAYERS.length - 1 && <div className="flex justify-center py-2 text-muted"><ArrowDown size={20} /></div>}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex items-start gap-3 rounded-card bg-emerald-50 px-5 py-4 text-[15px] text-forest">
        <RotateCcw size={18} className="mt-0.5 shrink-0" />
        <span>Borewell status, tanker deliveries and actions taken return to Layer 1 and correct the next run. That two-way loop is what makes it a digital twin.</span>
      </div>

      <SectionTitle>The words on screen</SectionTitle>
      <dl className="grid gap-4 sm:grid-cols-2">
        {TERMS.map((x) => (
          <div key={x.t} className="rounded-card border border-line bg-surface p-5 shadow-card">
            <dt className="text-md font-semibold text-slate">{x.t}</dt>
            <dd className="mt-1.5 text-[15px] leading-relaxed text-slate-2">{x.d}</dd>
          </div>
        ))}
      </dl>

      <SectionTitle>Who it serves</SectionTitle>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Users, t: 'Residents, RWAs and builders', d: 'Days of water cover, when to order tankers, which borewell is at risk, and which actions buy the most days.' },
          { icon: LayoutDashboard, t: 'HMWSSB and the Groundwater Department', d: 'A ranked city map of where to act first, tanker capacity gaps by division, and advisories.' },
          { icon: Database, t: 'GHMC urban planners and researchers', d: 'Where a new monitoring well helps most, model scores, limitations, and open aggregated data.' },
        ].map((x) => (
          <div key={x.t} className="flex gap-4 rounded-card border border-line bg-surface p-5 shadow-card">
            <x.icon size={20} className="mt-0.5 shrink-0 text-emerald" />
            <div><p className="text-md font-semibold text-slate">{x.t}</p><p className="mt-1 text-[15px] text-slate-2">{x.d}</p></div>
          </div>
        ))}
      </div>

      <p className="mt-10 rounded-card border border-dashed border-line-strong p-5 text-[15px] leading-relaxed text-slate-2">
        <b className="text-slate">About the data.</b> Data as of {shortDate(AS_OF)} {AS_OF.slice(0, 4)}. Groundwater levels are real CGWB telemetry (DWLR, to {META.dwlr_months[1]}) and rainfall is real IMD data (19 Aug–27 Nov 2026); forecasts, priority and confidence are model estimates built from them. Communities, borewells, tanker bookings and population are simulated and labelled that way. Green Meadows is an illustrative community.
      </p>
    </div>
  )

  if (!standalone) return content
  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between px-4 sm:px-8">
          <Logo light />
          <Link to="/login" className="inline-flex items-center gap-2 rounded-ctl px-3 py-2 text-[15px] font-medium text-slate-2 hover:bg-soft hover:text-slate"><ArrowLeft size={18} /> Sign in</Link>
        </div>
      </header>
      <main className="px-4 py-12 sm:px-8">{content}</main>
    </div>
  )
}
