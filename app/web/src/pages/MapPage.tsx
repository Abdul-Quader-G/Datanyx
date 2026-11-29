import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import HexMap, { type Metric } from '../components/HexMap'
import HexPanel from '../components/HexPanel'
import BoardOpsMap from '../components/map/BoardOpsMap'
import StationClusterMap from '../components/map/StationClusterMap'
import { CELLS, CELL_BY_ID } from '../data/city'
import { communityInfo } from '../data/community'
import { useStore } from '../lib/store'

/*
 * Groundwater map: the map IS the page. It fills the viewport under the nav (edge to edge on phones), every
 * control floats on it, and each role has its own visual language:
 *   residents: the original hexes; Water Board: operations heat + division layer; Urban Planners: station circles.
 */

// Full height under the nav; cancels <main>'s padding so the map sits flush (rounded inside max-w-7xl from md up)
const FRAME = 'h-[calc(100dvh-96px)] min-h-[480px] -mx-4 -mt-8 -mb-20 sm:-mx-6 md:mx-0 md:-mt-4 md:rounded-[20px] md:border md:border-line lg:-mt-6'

export default function MapPage() {
  const { role } = useStore()
  return (
    <div>
      <h1 className="sr-only">Hyderabad groundwater map</h1>
      {role === 'board' ? <BoardOpsMap className={FRAME} /> : role === 'research' ? <StationClusterMap className={FRAME} /> : <ResidentMap />}
    </div>
  )
}

function ResidentMap() {
  const { role, area, setArea, communityId } = useStore()
  const [params, setParams] = useSearchParams()
  const [metric, setMetric] = useState<Metric>('pri')
  const myHex = communityInfo(communityId).hex
  const selected = params.get('h3') ?? (role === 'rwa' ? myHex : null)
  const cell = selected ? CELL_BY_ID.get(selected) : null
  const [panelClosed, setPanelClosed] = useState(false)
  // Residents open on their own hex (zoom 13.5) with its panel open
  const home = CELL_BY_ID.get(myHex)
  const focus = role === 'rwa' && home ? { lng: home.lng, lat: home.lat, zoom: 13.5 } : undefined
  const select = (h3: string) => { setPanelClosed(false); setParams({ h3 }) }
  return (
    <HexMap
      cells={CELLS}
      metric={metric}
      onMetricChange={setMetric}
      metricOptions={['pri', 'dtw', 'decline', 'ci']}
      selected={selected}
      onSelect={select}
      area={area}
      onAreaChange={setArea}
      focus={focus}
      fresh
      className={FRAME}
      panel={cell && !panelClosed ? <HexPanel cell={cell} /> : null}
      panelLabel={cell ? `Details for ${cell.locality}` : undefined}
      onPanelClose={() => { setPanelClosed(true); if (params.get('h3')) setParams({}) }}
    />
  )
}
