import { tuning } from '../config/tuning'
import { distance, HALF, type Vec3 } from './geometry'
import type { TerrainProtection } from '../world/planet'

// D-114: the ground the station and the warehouse take, kept clear of plants and antennas from the moment the Rigger has
// chosen it. Pure geometry on the depot's record, so systems/structures.ts can ask without importing systems/depot.ts
// (which imports it).

interface Frame { origin: Vec3; along: Vec3; across: Vec3; up: Vec3 }
interface DepotLike {
  station: Vec3
  warehouse: Vec3
  frame?: Frame
  /** D-118: the warehouse's own frame (its ground's tilt); the station's when absent. */
  warehouseFrame?: Frame
}

/** The station's ground in its page units (docs/boards/stations-trains.html): the pier, the cargo side and the ramp's foot. */
const pier = { x: 4.3, zBack: -2.3, zFront: 5.6 }
/**
 * D-118: the ground both warehouses of docs/boards/warehouse.html stand on, in their model units (x along the model, which is
 * -along the rail; z toward the station): the small one's pad and sign, the large one's pad, material shelf and belt.
 */
const warehouseGround = { x0: -1.65, x1: 2.1, z0: -1.42, z1: 2.3 }

export function stationTerrainProtection(depot: DepotLike | null | undefined): TerrainProtection | undefined {
  if (!depot) return
  // D-118: the warehouse's levelled pad is kept as it is too.
  return (x, y, z) => onStationFootprint(depot, [x, y - HALF, z], tuning.depot.keepClear, true) || onWarehouseFootprint(depot, [x, y - HALF, z], tuning.depot.keepClear)
}

/** The station's ground only: what levelling the warehouse's pad must leave alone. */
export function stationOnlyProtection(depot: DepotLike): TerrainProtection {
  return (x, y, z) => onStationFootprint(depot, [x, y - HALF, z], 0, true)
}

/** True if `point` is on the station's or the warehouse's ground, with `margin` world units to spare. */
export function onDepotGround(depot: DepotLike | null | undefined, point: Vec3, margin: number = tuning.depot.keepClear) {
  if (!depot) return false
  if (distance(point, depot.warehouse) <= tuning.depot.warehouseClear + margin) return true
  if (onWarehouseFootprint(depot, point, margin)) return true
  return onStationFootprint(depot, point, margin)
}

function onWarehouseFootprint(depot: DepotLike, point: Vec3, margin: number) {
  const frame = depot.warehouseFrame ?? depot.frame
  if (!frame) return false
  const d: Vec3 = [point[0] - depot.warehouse[0], point[1] - depot.warehouse[1], point[2] - depot.warehouse[2]]
  if (Math.abs(d[0] * frame.up[0] + d[1] * frame.up[1] + d[2] * frame.up[2]) > 0.5 + margin) return false
  const scale = tuning.depot.warehouseScale, pad = margin / scale
  const x = -(d[0] * frame.along[0] + d[1] * frame.along[1] + d[2] * frame.along[2]) / scale
  const z = (d[0] * frame.across[0] + d[1] * frame.across[1] + d[2] * frame.across[2]) / scale
  return x >= warehouseGround.x0 - pad && x <= warehouseGround.x1 + pad && z >= warehouseGround.z0 - pad && z <= warehouseGround.z1 + pad
}

function onStationFootprint(depot: DepotLike, point: Vec3, margin: number, local = false) {
  const frame = depot.frame
  if (!frame) return distance(point, depot.station) <= (local ? Math.hypot(pier.x, pier.zFront) : pier.x) * tuning.depot.stationScale + margin
  const d: Vec3 = [point[0] - frame.origin[0], point[1] - frame.origin[1], point[2] - frame.origin[2]]
  // The station searches for support within half a unit along its local up axis.
  if (local && Math.abs(d[0] * frame.up[0] + d[1] * frame.up[1] + d[2] * frame.up[2]) > 0.5 + margin) return false
  const x = (d[0] * frame.along[0] + d[1] * frame.along[1] + d[2] * frame.along[2]) / tuning.depot.stationScale
  const z = (d[0] * frame.across[0] + d[1] * frame.across[1] + d[2] * frame.across[2]) / tuning.depot.stationScale
  const pad = margin / tuning.depot.stationScale
  return Math.abs(x) <= pier.x + pad && z >= pier.zBack - pad && z <= pier.zFront + pad
}
