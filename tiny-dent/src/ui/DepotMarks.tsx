import { warehouseSizeOf, type Depot } from '../systems/depot'
import { mapPoint } from '../systems/exploration'

// D-114: the station and the warehouse on the planet's map, as soon as the Rigger has chosen their ground. The station
// is an amber bar (a platform), the warehouse a small house; while not yet built each is a dashed outline. D-118: the
// large warehouse is a graphite dot in an amber ring, as it looks from above (its intake).
// `size` scales both for the small map, which is drawn smaller than the large one.
export function DepotMarks({ depot, size = 1 }: { depot: Depot | null | undefined; size?: number }) {
  if (!depot) return null
  const [sx, sy] = mapPoint(depot.station)
  const [wx, wy] = mapPoint(depot.warehouse)
  const outline = (built: boolean) => built ? {} : { fillOpacity: 0.15, strokeDasharray: `${3 * size} ${2 * size}` }
  return <g pointerEvents="none">
    <g transform={`translate(${wx} ${wy}) scale(${size})`}>
      <title>{depot.warehouseBuilt ? 'Warehouse' : 'Warehouse (being built)'}</title>
      {depot.warehouseBuilt && warehouseSizeOf(depot) === 'large' ? <>
        <circle r="8.5" fill="none" stroke="#fbfaf6" strokeWidth="5" />
        <circle r="8.5" fill="none" stroke="#c9892f" strokeWidth="2.6" />
        <circle r="5" fill="#3b3a37" stroke="#fbfaf6" strokeWidth="1.2" />
      </> : <path d="M-7 -1 L0 -8 L7 -1 V7 H-7 Z" fill="#3b3a37" stroke="#fbfaf6" strokeWidth="1.5" {...outline(depot.warehouseBuilt)} />}
    </g>
    <g transform={`translate(${sx} ${sy}) scale(${size})`}>
      <title>{depot.stationBuilt ? 'Station' : 'Station (being built)'}</title>
      <rect x="-14" y="-4" width="28" height="8" rx="2" fill="#c9892f" stroke="#fbfaf6" strokeWidth="1.5" {...outline(depot.stationBuilt)} />
    </g>
  </g>
}
