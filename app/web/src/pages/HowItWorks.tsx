import { ArrowDown, ArrowLeft, CloudRain, Cpu, Database, Hexagon, LayoutDashboard, RotateCcw, Truck, Users, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/AppShell'

const LAYERS = [
  { icon: Waves, title: 'Sources', body: 'Monitoring wells and recorders, rainfall history and forecasts, borewell records, tanker bookings, community logs and sensor kits.', chips: ['CGWB / India-WRIS', 'CHIRPS · IMD', 'Open-Meteo', 'HMWSSB tankers', 'RWA logs'] },
  { icon: Database, title: 'Quality control and storage', body: 'Every reading is checked (range, spikes, flatlines, pumping vs rest level), given an error estimate, and stored once. Gaps are never filled in.', chips: ['11 QC checks', 'Error per source', 'No imputation'] },
  { icon: Cpu, title: 'Twin core', body: 'A daily water balance on about 900 hexagons, run 100 times with different aquifer properties, rainfall and monsoon dates. Each morning it is corrected with new observations.', chips: ['Hex water balance', '100-member ensemble', 'Ensemble Kalman filter', 'Failure engine', 'Scenario engine'] },
  { icon: LayoutDashboard, title: 'Role views and alerts', body: 'One website, five roles. Each opens on the decision it has to make, with ranges and confidence on every number.', chips: ['Residents', 'Water Board', 'Tanker operators', 'Researchers', 'Admin'] },
]

const TERMS = [
  { t: 'Days of water left', d: 'Water in your tanks ÷ expected daily shortfall (what you use minus what borewells and municipal supply give), from 2,000 simulated futures.' },
  { t: 'Order-by date', d: 'The last day you can book a tanker and still be 95% sure the tank does not run dry while you wait for delivery.' },
  { t: 'Borewell failure window', d: 'The range of days in which water above the pump drops below 3 m, counting drawdown from your own and nearby pumps.' },
  { t: 'Confidence (High / Medium / Low)', d: 'How much nearby, recent data supports a number. Shown as colour, pattern and words. Low means "read it as a range".' },
  { t: 'Action Priority Index', d: '0–100 score for the board: hazard, people exposed, urgency, ability to cope, and how much can be done per rupee. Ranked with a range.' },
  { t: 'Season of benefit', d: 'Every action is tagged Immediate, Next rain event or Next monsoon, so recharge pits are never sold as a summer fix.' },
]

export default function HowItWorks({ standalone = false }: { standalone?: boolean }) {
  const content = (
    <div className="mx-auto max-w-4xl">
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-aqua-600">How it works</p>
      <h1 className="mt-1 text-balance font-display text-3xl font-bold text-ink sm:text-4xl">From sparse wells to a dated warning for one housing society</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
        State monitoring reports district averages once a month, but borewells fail one apartment complex at a time. The twin combines the few official wells with community logs and tanker records in one model, so each neighbourhood gets a forecast, a failure window and costed actions, with honest uncertainty.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Hexagon, k: '≈ 900 hexagons', v: 'each about 0.74 km², across GHMC' },
          { icon: CloudRain, k: '100 futures', v: 'rainfall, monsoon onset and aquifer properties vary' },
          { icon: RotateCcw, k: 'Every morning', v: 'new data corrects the model before 07:30' },
        ].map((x) => (
          <div key={x.k} className="rounded-xl border border-paper-line bg-white p-4">
            <x.icon size={18} className="text-aqua-600" />
            <p className="mt-2 font-display text-lg font-semibold text-ink">{x.k}</p>
            <p className="text-xs text-ink-mute">{x.v}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 font-display text-xl font-semibold text-ink">Four layers, one loop</h2>
      <div className="relative mt-4 grid gap-0 lg:grid-cols-[1fr_56px]">
        <ol className="space-y-0">
          {LAYERS.map((l, i) => (
            <li key={l.title}>
              <div className="rounded-xl border border-paper-line bg-white p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-aqua-50 text-aqua-700"><l.icon size={18} /></span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-ink-mute">Layer {i + 1}</p>
                    <h3 className="font-display text-base font-semibold text-ink">{l.title}</h3>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{l.body}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {l.chips.map((c) => <span key={c} className="rounded-md bg-paper-sunk px-2 py-0.5 font-mono text-[11px] text-ink-soft">{c}</span>)}
                </div>
              </div>
              {i < LAYERS.length - 1 && <div className="flex justify-center py-1.5 text-ink-mute"><ArrowDown size={18} /></div>}
            </li>
          ))}
        </ol>
        <div className="hidden lg:flex lg:flex-col lg:items-center lg:py-10">
          <div className="relative flex-1 w-6 rounded-r-xl border-y-2 border-r-2 border-aqua-500">
            <span className="absolute -left-1.5 top-[-7px] h-3 w-3 rotate-45 border-b-2 border-l-2 border-aqua-500 bg-paper" />
          </div>
          <p className="mt-2 w-24 text-center text-[11px] leading-snug text-aqua-700">What users log returns as new data</p>
        </div>
        <p className="mt-3 rounded-lg bg-aqua-50 px-3 py-2 text-xs text-aqua-900 lg:hidden">Loop: what residents log (borewell status, tanker deliveries, actions taken) flows back to Layer 1 and corrects the next morning's run.</p>
      </div>

      <h2 className="mt-12 font-display text-xl font-semibold text-ink">The words on screen</h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {TERMS.map((x) => (
          <div key={x.t} className="rounded-xl border border-paper-line bg-white p-4">
            <dt className="font-medium text-ink">{x.t}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-ink-soft">{x.d}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-12 font-display text-xl font-semibold text-ink">Who it serves</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          { icon: Users, t: 'Residents, RWAs and builders', d: 'Days of water left, when to order tankers, which borewell is at risk, and which actions buy the most days.' },
          { icon: LayoutDashboard, t: 'HMWSSB and the Groundwater Department', d: 'A ranked city map of where to act first, tanker capacity gaps by division, and advisories.' },
          { icon: Truck, t: 'Tanker operators', d: 'A forward demand signal by division at authorised prices, without seeing any individual community.' },
          { icon: Database, t: 'Researchers and planners', d: 'Where a new monitoring well helps most, model scores, limitations, and open aggregated data.' },
        ].map((x) => (
          <div key={x.t} className="flex gap-3 rounded-xl border border-paper-line bg-white p-4">
            <x.icon size={18} className="mt-0.5 shrink-0 text-aqua-600" />
            <div><p className="font-medium text-ink">{x.t}</p><p className="mt-0.5 text-sm text-ink-soft">{x.d}</p></div>
          </div>
        ))}
      </div>

      <p className="mt-10 rounded-xl border border-dashed border-ink-mute/40 p-4 text-xs leading-relaxed text-ink-mute">
        <b className="text-ink-soft">About this demo.</b> The scenario is set on 8 March 2027, the date of the specification's worked example. Rainfall, terrain and population layers are real open data; borewells, recorders, communities and tanker bookings are synthetic, generated from the specification and scaled to published figures. Green Meadows is an illustrative community.
      </p>
    </div>
  )

  if (!standalone) return content
  return (
    <div className="min-h-full bg-paper">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <Link to="/" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-sunk hover:text-ink"><ArrowLeft size={16} /> Sign in</Link>
      </header>
      <main className="px-4 pb-16 pt-4 sm:px-6">{content}</main>
    </div>
  )
}
