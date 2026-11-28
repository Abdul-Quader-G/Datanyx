import clsx from 'clsx'
import { ArrowDownRight, ArrowUpRight, Lock } from 'lucide-react'
import { useState } from 'react'
import { DemandChart, Sparkline } from '../../components/charts'
import { Card, Explain, Fresh, PageHeader } from '../../components/ui'
import { DATA_AS_OF, DIVISION_FORECASTS } from '../../data/operations'

export default function TankerDemand() {
  const [sel, setSel] = useState('Gachibowli–Madhapur')
  const d = DIVISION_FORECASTS.find((x) => x.division === sel)!
  const total = (i: number) => DIVISION_FORECASTS.reduce((s, x) => s + x.forecast[i].p50, 0)
  const rows = DIVISION_FORECASTS.map((x) => {
    const now = x.forecast[0].p50 / total(0)
    const next = x.forecast.slice(7, 14).reduce((s, f) => s + f.p50, 0) / x.forecast.slice(7, 14).reduce((s, _, i) => s + total(7 + i), 0)
    const week = x.forecast.slice(7, 14).reduce((s, f) => s + f.p50, 0)
    return { x, shift: next - now, week }
  }).sort((a, b) => b.week - a.week)

  return (
    <div>
      <PageHeader eyebrow="Tanker operator · Sai Ram Water Carriers" title="Where will demand be next week?" right={<Fresh iso={DATA_AS_OF['Tanker bookings (HMWSSB)']} />}>
        Forecast bookings by division for the next 4 weeks, so you can position your fleet before demand moves, at the authorised price.
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card title={`${d.division}: bookings per day`} subtitle="Band shows the range we expect 8 days in 10 (P10–P90)">
            <DemandChart d={d} />
          </Card>
          <Card title="Next week by division" subtitle="Expected bookings 15–21 Mar and change in share of city demand">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="border-b border-paper-line text-left font-mono text-[10px] uppercase tracking-wider text-ink-mute"><th className="py-2 font-medium">Division</th><th className="font-medium">Last 4 weeks</th><th className="text-right font-medium">Next week</th><th className="text-right font-medium">Share shift</th></tr></thead>
                <tbody>
                  {rows.map(({ x, shift, week }) => (
                    <tr key={x.division} onClick={() => setSel(x.division)} className={clsx('cursor-pointer border-b border-paper-line last:border-0 hover:bg-paper', sel === x.division && 'bg-aqua-50')}>
                      <td className="py-2 font-medium text-ink">{x.division}</td>
                      <td className="w-32 py-1"><Sparkline values={x.history.slice(-28).map((h) => h.bookings)} /></td>
                      <td className="text-right font-mono tabular-nums">{week.toLocaleString('en-IN')}</td>
                      <td className="text-right">
                        <span className={clsx('inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums', shift > 0.001 ? 'text-risk-high' : shift < -0.001 ? 'text-risk-low' : 'text-ink-mute')}>
                          {shift > 0.001 ? <ArrowUpRight size={13} /> : shift < -0.001 ? <ArrowDownRight size={13} /> : null}
                          {(shift * 100).toFixed(1)} pts
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Authorised price bands" subtitle="Set by the Water Board · per trip">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-paper-line text-left font-mono text-[10px] uppercase tracking-wider text-ink-mute"><th className="py-2 font-medium">Division</th><th className="text-right font-medium">5 kL</th><th className="text-right font-medium">10 kL</th></tr></thead>
              <tbody>
                {DIVISION_FORECASTS.slice(0, 6).map((x) => (
                  <tr key={x.division} className="border-b border-paper-line last:border-0">
                    <td className="py-2 text-ink">{x.division}</td>
                    <td className="text-right font-mono text-xs tabular-nums">₹{x.price_band.kl5[0]}–{x.price_band.kl5[1]}</td>
                    <td className="text-right font-mono text-xs tabular-nums">₹{x.price_band.kl10[0]}–{x.price_band.kl10[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-ink-mute">Illustrative bands for the demo.</p>
          </Card>
          <Card title="Your fleet" subtitle="18 tankers · optional position sharing">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {[['Gachibowli–Madhapur', 9], ['Serilingampally', 5], ['Kukatpally', 4]].map(([n, v]) => (
                <div key={n as string} className="rounded-lg bg-paper p-2.5"><p className="font-display text-xl font-semibold">{v}</p><p className="text-ink-mute">{n}</p></div>
              ))}
            </div>
            <div className="mt-3"><Explain>Serilingampally is forecast to run short over the next 72 hours. Each tanker does about 6 trips a day, so moving 3 tankers there from Gachibowli–Madhapur covers about 54 bookings over the next 3 days.</Explain></div>
          </Card>
          <p className="flex items-start gap-2 text-xs text-ink-mute"><Lock size={13} className="mt-0.5 shrink-0" /> You see division totals and price bands only. Individual communities and borewells are never shown to operators (§13.2).</p>
        </div>
      </div>
    </div>
  )
}
