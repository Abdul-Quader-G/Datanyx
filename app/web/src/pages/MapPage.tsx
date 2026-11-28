import { MousePointerClick, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import HexMap, { type Metric } from '../components/HexMap'
import HexPanel from '../components/HexPanel'
import { Button, EmptyState, Fresh, PageHeader, Segmented, Switch } from '../components/ui'
import { CELLS, CELL_BY_ID, DEMO_RUN_ID, GM_HEX } from '../data/city'
import { useStore, type Area } from '../lib/store'

export default function MapPage() {
  const { role, area, setArea } = useStore()
  const [params, setParams] = useSearchParams()
  const [metric, setMetric] = useState<Metric>(role === 'research' ? 'voi' : 'pri')
  const [minPri, setMinPri] = useState(0)
  const [conf, setConf] = useState<'all' | 'hm'>('all')
  const [wells, setWells] = useState(true)
  const selected = params.get('h3') ?? (role === 'rwa' ? GM_HEX : null)
  const cell = selected ? CELL_BY_ID.get(selected) : null
  const options: Metric[] = role === 'research' ? ['voi', 'pri', 'dtw', 'decline', 'ci'] : ['pri', 'dtw', 'decline', 'ci']
  const cells = useMemo(() => CELLS.filter((c) => c.pri >= minPri && (conf === 'all' || c.ci_band !== 'Low')), [minPri, conf])
  const filtered = minPri > 0 || conf !== 'all'

  return (
    <div>
      <PageHeader
        eyebrow="Groundwater Intelligence"
        title="Hyderabad groundwater map"
        meta={<><Fresh iso={DEMO_RUN_ID} label="Model run" /><span className="text-[13px] text-muted">{CELLS.length} hexes · H3 resolution 8 · about 0.74 km² each</span></>}
        actions={<Segmented<Area> label="Map area" value={area} onChange={setArea} options={[{ value: 'city', label: 'Hyderabad · GHMC' }, { value: 'pilot', label: 'Western pilot' }]} />}
      >
        Depth, decline, confidence and priority for every neighbourhood. Faded and hatched hexagons have less data behind them.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-4 rounded-card border border-line bg-surface px-5 py-4 shadow-card">
        <label className="min-w-[220px] flex-1 sm:max-w-xs">
          <span className="flex justify-between text-sm font-medium text-slate"><span>Minimum priority</span><span className="num text-emerald">{minPri}</span></span>
          <input id="min-pri" type="range" min={0} max={90} step={5} value={minPri} onChange={(e) => setMinPri(+e.target.value)} className="mt-1 w-full" />
        </label>
        <div>
          <p className="mb-1.5 text-sm font-medium text-slate">Confidence</p>
          <Segmented label="Confidence filter" value={conf} onChange={setConf} options={[{ value: 'all', label: 'All hexes' }, { value: 'hm', label: 'Medium and High only' }]} />
        </div>
        <div className="w-full sm:w-auto sm:min-w-[260px]"><Switch on={wells} onChange={setWells} label="Monitoring wells" sub="Recorders, sensor kits and survey wells" /></div>
        <div className="flex items-center gap-3 sm:ml-auto">
          <span className="num text-sm text-muted">{cells.length} of {CELLS.length} hexes shown</span>
          {filtered && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => { setMinPri(0); setConf('all') }}>Reset</Button>}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <HexMap
          cells={cells}
          metric={metric}
          onMetricChange={setMetric}
          metricOptions={options}
          selected={selected}
          onSelect={(h) => setParams({ h3: h })}
          area={area}
          showWells={wells}
          className="h-[640px] xl:h-[calc(100vh-280px)] xl:min-h-[640px]"
        />
        {cell ? (
          <HexPanel cell={cell} onClose={() => setParams({})} />
        ) : (
          <div className="rounded-card border border-line bg-surface p-6 shadow-card">
            <EmptyState icon={MousePointerClick} title="Select a neighbourhood">
              Click any hexagon to see its depth range, forecast, confidence, priority and registered borewells.
            </EmptyState>
          </div>
        )}
      </div>
    </div>
  )
}
