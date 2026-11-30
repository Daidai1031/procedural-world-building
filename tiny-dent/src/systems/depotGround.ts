import { tuning } from '../config/tuning'
import { distance, type Vec3 } from './geometry'

// D-114: the ground the station and the warehouse take, kept clear of plants and antennas from the moment the Rigger has
// chosen it. Pure geometry on the depot's record, so systems/structures.ts can ask without importing systems/depot.ts
// (which imports it).

interface DepotLike {
  station: Vec3
  warehouse: Vec3
  frame?: { origin: Vec3; along: Vec3; across: Vec3; up: Vec3 }
}

/** The station's ground in its page units (docs/stations-trains.html): the pier, the cargo side and the ramp's foot. */
const pier = { x: 4.3, zBack: -2.3, zFront: 5.6 }

/** True if `point` is on the station's or the warehouse's ground, with `margin` world units to spare. */
export function onDepotGround(depot: DepotLike | null | undefined, point: Vec3, margin: number = tuning.depot.keepClear) {
  if (!depot) return false
  if (distance(point, depot.warehouse) <= tuning.depot.warehouseClear + margin) return true
  const frame = depot.frame
  if (!frame) return distance(point, depot.station) <= pier.x * tuning.depot.stationScale + margin
  const d: Vec3 = [point[0] - frame.origin[0], point[1] - frame.origin[1], point[2] - frame.origin[2]]
  const x = (d[0] * frame.along[0] + d[1] * frame.along[1] + d[2] * frame.along[2]) / tuning.depot.stationScale
  const z = (d[0] * frame.across[0] + d[1] * frame.across[1] + d[2] * frame.across[2]) / tuning.depot.stationScale
  const pad = margin / tuning.depot.stationScale
  return Math.abs(x) <= pier.x + pad && z >= pier.zBack - pad && z <= pier.zFront + pad
}
