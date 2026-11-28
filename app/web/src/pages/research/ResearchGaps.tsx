import { useMemo, useState } from 'react'
import HexMap, { MapLegend, type Metric } from '../../components/HexMap'
import { Card, ConfidenceBadge, Explain, PageHeader, Segmented } from '../../components/ui'
import { CELLS, OBS_WELLS } from '../../data/city'

const CI_PARTS = [
  ['Observation support', '0.35', 'How much good nearby data the hex has in the last 30 days'],
  ['Freshness', '0.20', 'Age of the newest reading in the hex or its six neighbours'],
  ['Variance reduction', '0.30', 'How much the data narrowed the forecast compared with the prior'],
  ['Filter health', '0.15', 'Whether the model is behaving in this zone'],
]

export default function ResearchGaps() {
  const [metric, setMetric] = useState<Metric>('voi')
  const [sel, setSel] = useState<string | null>(null)
  const top = useMemo(() => [...CELLS].sort((a, b) => b.voi - a.voi).slice(0, 8), [])
  const bands = { High: 0, Medium: 0, Low: 0 }
  CELLS.forEach((c) => bands[c.ci_band]++)

  return (
    <div>
      <PageHeader eyebrow="Researchers & planners" title="Where is the evidence weakest?">
        Value of information = priority × (1 − confidence). It points to stressed areas where a new monitoring well would improve decisions the most.
      </PageHeader>
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-3">
          <Segmented label="Map layer" value={metric} onChange={setMetric} options={[{ value: 'voi', label: 'Value of a new well' }, { value: 'ci', label: 'Confidence' }, { value: 'decline', label: 'Decline rate' }, { value: 'dtw', label: 'Depth to water' }]} />
          <HexMap cells={CELLS} metric={metric} selected={sel} onSelect={setSel} className="h-[540px]" showConfidence={metric !== 'voi'} />
          <MapLegend metric={metric} showConfidence={metric !== 'voi'} />
        </div>
        <div className="space-y-5">
          <Card title="Best places for the next monitoring wells" subtitle="Ranked by value of information">
            <ol className="space-y-1.5">
              {top.map((c, i) => (
                <li key={c.h3}>
                  <button onClick={() => setSel(c.h3)} className="grid w-full grid-cols-[22px_1fr_auto] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-paper">
                    <span className="font-mono text-xs text-ink-mute">{i + 1}</span>
                    <span className="min-w-0"><span className="block truncate font-medium text-ink">{c.locality}</span><span className="block font-mono text-[10px] text-ink-mute">PRI {c.pri} · nearest data {c.nearest_obs_km} km</span></span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#5a2f99]">{c.voi}</span>
                  </button>
                </li>
              ))}
            </ol>
          </Card>
          <Card title="Confidence across the city">
            <div className="flex h-3 overflow-hidden rounded-full">
              <div className="bg-aqua-600" style={{ width: `${(bands.High / CELLS.length) * 100}%` }} />
              <div className="hatch bg-aqua-300" style={{ width: `${(bands.Medium / CELLS.length) * 100}%` }} />
              <div className="bg-paper-sunk" style={{ width: `${(bands.Low / CELLS.length) * 100}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              {(['High', 'Medium', 'Low'] as const).map((b) => <span key={b} className="flex items-center gap-1.5"><ConfidenceBadge band={b} short /> {bands[b]} hexes</span>)}
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-ink-mute">How the index is built</p>
            <ul className="mt-2 space-y-2 text-xs">
              {CI_PARTS.map(([n, w, d]) => (
                <li key={n} className="grid grid-cols-[1fr_auto] gap-2"><span><b className="text-ink">{n}</b><span className="block text-ink-mute">{d}</span></span><span className="font-mono text-ink-mute">^{w}</span></li>
              ))}
            </ul>
            <div className="mt-3"><Explain>Components are multiplied, so any one near zero pulls the whole index down. {OBS_WELLS.length} monitoring wells feed this demo; hexes more than 3 km from fresh data are capped at Low.</Explain></div>
          </Card>
        </div>
      </div>
    </div>
  )
}
