import { tuning } from '../config/tuning'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import type { RunState, createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import type { MaterialId } from '../content/materials'
import { sellMinerals } from './economy'
import { HALF, distance, hoverGoal, hoverStep, sphereDirection, unit, type Vec3 } from './geometry'
import { groundPoint, surfaceNormal } from './structures'
import { onDepotGround, stationOnlyProtection } from './depotGround'
import { worldTick } from './history'
import { spaceportSpot } from './trainArrival'

// D-114: the planet's station and warehouse. The Rigger builds both, the station first, at the flattest open ground it
// can find (over the whole planet under Autopilot, inside its own area otherwise). Once the warehouse stands, Miners
// carry what they dig back to it after every site; ore waits there, unsold, until the company's freight takes it away,
// and the Star Poacher can take it from there once the ground has nothing left.
type Store = ReturnType<typeof createRunStore>
const rules = tuning.depot

/** The station's frame on the ground: its middle, the rail's direction (`along`), the passenger side (`across`), up. */
export interface StationFrame { origin: Vec3; along: Vec3; across: Vec3; up: Vec3 }

export interface Depot {
  /** On the ground: the station's middle, and the warehouse behind its cargo side. */
  station: Vec3
  warehouse: Vec3
  /** How the station lies. Older saves lack it: it is worked out again from `station`. */
  frame?: StationFrame
  /** D-118: how the warehouse lies: its own ground's tilt, x still along the rail. Older saves lack it: worked out again. */
  warehouseFrame?: StationFrame
  stationBuilt: boolean
  warehouseBuilt: boolean
  /** D-118: the small warehouse (docs/boards/warehouse.html's shed) or the large one it is expanded into. Older saves lack it: small. */
  warehouseSize?: WarehouseSize
  /** D-118: the small warehouse is full and waits for a Rigger to expand it into the large one. Older saves lack it: no. */
  expandPending?: boolean
  /** Ticks of building on the part under construction. */
  progress: number
  /** World tick of the freight's last call. */
  lastPickup: number
  /** D-118: how much ore that call took away, so the warehouse can show it going (docs/boards/warehouse.html's freight). */
  freightLoad?: number
}

export type DepotJob = 'station' | 'warehouse' | 'expand'
export type WarehouseSize = 'small' | 'large'

/** Which warehouse stands (or will): an older save's is the small one. */
export const warehouseSizeOf = (depot: Pick<Depot, 'warehouseSize'>): WarehouseSize => depot.warehouseSize ?? 'small'

/** The pier's posts, in the station page's units (docs/boards/stations-trains.html): x along the rail, z toward the passengers. */
const pagePosts: [number, number][] = []
for (const x of [-3.5, -1.75, 0, 1.75, 3.5]) pagePosts.push([x, 2.1], [x, -1.45], [x, 0])
const footprint = () => pagePosts.map(([x, z]) => [x * rules.stationScale, z * rules.stationScale] as const)

const density = (world: Pick<PlanetWorld, 'densityAt'>, p: Vec3) => world.densityAt(p[0], p[1] + HALF, p[2])
const along3 = (p: Vec3, d: Vec3, k: number): Vec3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/**
 * The ground under `point` along `up`, searched from `reach` above to `reach` below (solid is negative density). Not
 * along the planet's radius: on a donut or an apple the radius can run along the ground. The point itself if none.
 */
export function groundAlong(world: Pick<PlanetWorld, 'densityAt'>, point: Vec3, up: Vec3, reach = 0.5): Vec3 {
  const step = 0.02
  let above = along3(point, up, reach), before = density(world, above)
  for (let s = reach - step; s >= -reach; s -= step) {
    const here = along3(point, up, s), now = density(world, here)
    if (before >= 0 && now < 0) {
      let a = above, b = here
      for (let i = 0; i < 7; i++) {
        const mid = along3(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], 0.5)
        if (density(world, mid) < 0) b = mid
        else a = mid
      }
      return a
    }
    above = here; before = now
  }
  return point
}

/** A point `x` along the rail and `z` toward the passenger side of the station, in world units, on the ground. */
export function onStationGround(world: Pick<PlanetWorld, 'densityAt'>, frame: StationFrame, x: number, z: number): Vec3 {
  return groundAlong(world, along3(along3(frame.origin, frame.along, x), frame.across, z), frame.up)
}

/** How far the ground under the pier departs from a flat deck, for a frame (the larger, the longer some posts). */
function unevenness(world: Pick<PlanetWorld, 'densityAt'>, frame: StationFrame, posts: readonly (readonly [number, number])[]) {
  let spread = 0
  for (const [x, z] of posts) {
    const ground = onStationGround(world, frame, x, z)
    spread = Math.max(spread, Math.abs(dot([ground[0] - frame.origin[0], ground[1] - frame.origin[1], ground[2] - frame.origin[2]], frame.up)))
  }
  return spread
}

/**
 * D-118: the ground both warehouses stand on, in their model units (docs/boards/warehouse.html: x along the model, which is
 * -along the rail; z toward the station): from the small one's back corners to the large one's material shelf.
 */
const warehousePad = { x0: -1.2, x1: 2.08, z0: -1.4, z1: 1.2 }
const padGrid = () => {
  const s = rules.warehouseScale, points: [number, number][] = []
  for (const a of [0, 0.5, 1]) for (const b of [0, 0.5, 1]) points.push([-(warehousePad.x0 + (warehousePad.x1 - warehousePad.x0) * a) * s, (warehousePad.z0 + (warehousePad.z1 - warehousePad.z0) * b) * s])
  return points
}

/**
 * D-118: the ground read between the voxel samples (trilinear), not from the nearest one: the samples are about 0.1
 * apart, half the small warehouse's height, so the nearest one would set its pad a step too high or too low.
 */
export function smoothGround(world: Pick<PlanetWorld, 'densityAt'>): Pick<PlanetWorld, 'densityAt'> {
  const scale = (tuning.grid.resolution - 1) / VOXEL_WORLD_SIZE
  return {
    densityAt(x, y, z) {
      const gx = (x + VOXEL_WORLD_SIZE / 2) * scale, gy = y * scale, gz = (z + VOXEL_WORLD_SIZE / 2) * scale
      const x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz), fx = gx - x0, fy = gy - y0, fz = gz - z0
      const at = (i: number, j: number, k: number) => world.densityAt((x0 + i) / scale - VOXEL_WORLD_SIZE / 2, (y0 + j) / scale, (z0 + k) / scale - VOXEL_WORLD_SIZE / 2)
      const l = (a: number, b: number, t: number) => a + (b - a) * t
      return l(l(l(at(0, 0, 0), at(1, 0, 0), fx), l(at(0, 1, 0), at(1, 1, 0), fx), fy), l(l(at(0, 0, 1), at(1, 0, 1), fx), l(at(0, 1, 1), at(1, 1, 1), fx), fy), fz)
    },
  }
}

/**
 * D-118: the warehouse's own frame, behind the station's cargo side: up is the tilt of the ground it stands on (a plane
 * through that ground, not the station's up: on a small planet the two differ by 20 degrees or more), along still
 * follows the rail.
 */
export function warehouseFrameAt(field: Pick<PlanetWorld, 'densityAt'>, frame: StationFrame): StationFrame {
  const world = smoothGround(field)
  const origin = onStationGround(world, frame, 0, -rules.warehouseOffset)
  const s = rules.warehouseScale
  const at = (x: number, z: number) => groundAlong(world, along3(along3(origin, frame.along, -x * s), frame.across, z * s), frame.up)
  const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  // Across the pad, then along it, each the mean of two edges: a plane fitted to the ground, not one point's normal.
  const { x0, x1, z0, z1 } = warehousePad
  const ex = minus(minus(at(x1, z0), at(x0, z0)), minus(at(x0, z1), at(x1, z1)))
  const ez = minus(minus(at(x0, z1), at(x0, z0)), minus(at(x1, z0), at(x1, z1)))
  let up = unit(cross(ex, ez))
  if (dot(up, frame.up) < 0) up = [-up[0], -up[1], -up[2]]
  const k = dot(frame.along, up)
  const along = unit([frame.along[0] - up[0] * k, frame.along[1] - up[1] * k, frame.along[2] - up[2] * k])
  return { origin, along, across: cross(up, along), up }
}

/** How far the warehouse's ground departs from a flat pad, in its own frame. */
const warehouseUnevenness = (world: Pick<PlanetWorld, 'densityAt'>, frame: StationFrame) => unevenness(smoothGround(world), warehouseFrameAt(world, frame), padGrid())

/**
 * The station at `origin`: up is the ground's own normal there, and the rail lies along the flattest of `headings`
 * directions (docs/boards/stations-trains.html: "along the locally flattest direction"). Null where the ground leans more
 * than `maxTilt` from the planet's radius (the side of a donut, a cliff): a train comes down from the sky.
 */
export function frameAt(world: Pick<PlanetWorld, 'densityAt'>, origin: Vec3, headings: number = rules.headings,
  posts: readonly (readonly [number, number])[] = footprint(),
  extra?: (frame: StationFrame) => number): { frame: StationFrame; spread: number; tilt: number } | null {
  const up = surfaceNormal(world, origin)
  const tilt = Math.acos(Math.max(-1, Math.min(1, dot(up, unit(origin)))))
  if (tilt > rules.maxTilt) return null
  const helper: Vec3 = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const east = unit(cross(helper, up)), north = cross(up, east)
  let best: { frame: StationFrame; spread: number; tilt: number } | null = null
  for (let i = 0; i < headings; i += 1) {
    const a = i / headings * Math.PI
    const along: Vec3 = [0, 1, 2].map(k => east[k] * Math.cos(a) + north[k] * Math.sin(a)) as Vec3
    const frame = { origin, along, across: cross(up, along), up }
    const spread = unevenness(world, frame, posts) + (extra ? extra(frame) : 0)
    if (!best || spread < best.spread) best = { frame, spread, tilt }
  }
  return best
}

/**
 * Where the station goes: the flattest open ground among `siteSamples` places over the whole planet (Autopilot, or no
 * Rigger with an area), or inside the first Rigger's area (Auto with areas the player set). Flattest means the pier's
 * posts stay short and the ground leans least; places within `clearOfHomes` of a resident's home are left alone.
 * Falls back to the seeded spaceport spot when nothing qualifies.
 */
export function chooseStation(world: Pick<PlanetWorld, 'densityAt'>, state: Pick<RunState, 'seed' | 'autopilot' | 'riggers' | 'residents'>): StationFrame {
  const area = state.autopilot.enabled ? null : state.riggers.find(rigger => rigger.area)?.area ?? null
  const homes = state.residents.map(resident => resident.home ?? resident.position)
  const candidates: Vec3[] = []
  for (let k = 0; k < rules.siteSamples; k += 1) {
    const direction = sphereDirection(k, rules.siteSamples)
    if (area && Math.acos(Math.max(-1, Math.min(1, dot(direction, unit(area.center))))) * Math.hypot(...area.center) > area.radius) continue
    candidates.push(direction)
  }
  // Two passes: a quick look (one heading, the middle row of posts) at every place, then every heading at the best few.
  const quickPosts = footprint().filter(([, z]) => z === 0)
  const shortlist = candidates.map(direction => groundPoint(world, direction))
    .filter(origin => !homes.some(home => distance(home, origin) < rules.clearOfHomes))
    .map(origin => ({ origin, look: frameAt(world, origin, 1, quickPosts) }))
    .filter(entry => !!entry.look)
    .sort((a, b) => (a.look!.spread + a.look!.tilt * 0.1) - (b.look!.spread + b.look!.tilt * 0.1))
    .slice(0, rules.shortlist)
  let best: { frame: StationFrame; cost: number } | null = null
  // D-118: each heading is judged by the warehouse's ground too (it stands behind the cargo side, so it turns with it).
  for (const { origin } of shortlist) {
    const full = frameAt(world, origin, rules.headings, footprint(), frame => warehouseUnevenness(world, frame))
    if (!full) continue
    const cost = full.spread + full.tilt * 0.1
    if (!best || cost < best.cost) best = { frame: full.frame, cost }
  }
  if (best) return best.frame
  const fallback = spaceportSpot(world, state.seed)
  const up = unit(fallback), helper: Vec3 = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], along = unit(cross(helper, up))
  return { origin: fallback, up, along, across: cross(up, along) }
}

/** Where the station and the warehouse stand: the warehouse behind the robots' (cargo) side of the rail. */
export function depotSpots(world: Pick<PlanetWorld, 'densityAt'>, state: Pick<RunState, 'seed' | 'autopilot' | 'riggers' | 'residents'>): Pick<Depot, 'station' | 'warehouse' | 'frame' | 'warehouseFrame'> {
  const frame = chooseStation(world, state)
  const warehouseFrame = warehouseFrameAt(world, frame)
  return { station: frame.origin, warehouse: warehouseFrame.origin, frame, warehouseFrame }
}

/** The warehouse's frame on a planet whose depot has one; an older save's is worked out again from the station's. */
export function depotWarehouseFrame(world: Pick<PlanetWorld, 'densityAt'>, depot: Depot): StationFrame {
  if (depot.warehouseFrame) return depot.warehouseFrame
  return { ...warehouseFrameAt(world, depotFrame(world, depot)), origin: depot.warehouse }
}

/**
 * D-118: the warehouse's ground is levelled to a flat pad (docs/boards/warehouse.html stands both on flat ground) when the
 * Rigger starts on it: a plane through the ground under its middle, across the ground both sizes need, so the
 * expansion never levels again. The station's own ground is left as it is. Costs nothing and gives no material.
 */
export function levelWarehouseGround(world: PlanetWorld, depot: Depot) {
  const frame = depotWarehouseFrame(world, depot)
  const s = rules.warehouseScale, radius = rules.levelRadius
  const keep = stationOnlyProtection(depot)
  // Every `levelStep` from one edge, and the far edge itself.
  const steps = (a: number, b: number) => { const n = Math.ceil((b - a) / rules.levelStep); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n) }
  for (let pass = 0; pass < rules.levelPasses; pass += 1) {
    for (const x of steps(warehousePad.x0, warehousePad.x1)) for (const z of steps(warehousePad.z0, warehousePad.z1)) {
      const p = along3(along3(frame.origin, frame.along, -x * s), frame.across, z * s)
      world.edit('flatten', { x: p[0], y: p[1] + HALF, z: p[2] }, radius, 'radial', false, keep, frame.up)
    }
  }
}

/** The station's frame on a planet whose depot has one; an older save's is worked out again from where it stands. */
export function depotFrame(world: Pick<PlanetWorld, 'densityAt'>, depot: Depot): StationFrame {
  if (depot.frame) return depot.frame
  const found = frameAt(world, depot.station)
  if (found) return found.frame
  const up = unit(depot.station), helper: Vec3 = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], along = unit(cross(helper, up))
  return { origin: depot.station, up, along, across: cross(up, along) }
}

/** Where trains stop and the cart sets out: the station once there is one, else the seeded spaceport spot. */
export function portSpot(world: Pick<PlanetWorld, 'densityAt'>, state: Pick<RunState, 'seed' | 'depot'>): Vec3 {
  return state.depot?.station ?? spaceportSpot(world, state.seed)
}

/** What grows or stands on the station's and the warehouse's ground goes when that ground is chosen. */
export function clearDepotGround(store: Store) {
  const { depot, structures } = store.getState()
  if (!depot) return
  const kept = structures.filter(structure => !onDepotGround(depot, structure.position))
  if (kept.length !== structures.length) store.setState({ structures: kept })
}

export const warehouseReady = (state: Pick<RunState, 'depot'>) => !!state.depot?.warehouseBuilt

/** What the warehouse holds that can be taken: its ore and the planet's materials. */
export function warehouseGoods(state: Pick<RunState, 'depot' | 'economy' | 'inventory'>) {
  if (!warehouseReady(state)) return { ore: 0, materials: 0 }
  return { ore: state.economy.mineralStock, materials: Object.values(state.inventory).reduce((sum, units) => sum + units, 0) }
}

/**
 * D-118: where a Miner hovers to unload, in the warehouse's model units (docs/boards/warehouse.html's D.hover): over the small
 * one's roof hatch, over the large one's intake.
 */
export const warehouseHoverModel: Record<WarehouseSize, Vec3> = { small: [0, 0.14 + 1.05 + 1.6, -0.55], large: [0, 2.9 + 1.75, 0] }

/** A point given in the warehouse's model units (x along -along, y up, z toward the station), in the world. */
export function warehousePoint(world: Pick<PlanetWorld, 'densityAt'>, depot: Depot, [x, y, z]: Vec3): Vec3 {
  const f = depotWarehouseFrame(world, depot), s = rules.warehouseScale
  return [0, 1, 2].map(i => f.origin[i] - f.along[i] * x * s + f.up[i] * y * s + f.across[i] * z * s) as Vec3
}

/** Where a Miner hovers over this warehouse to unload. */
export const warehouseHover = (world: Pick<PlanetWorld, 'densityAt'>, depot: Depot) => warehousePoint(world, depot, warehouseHoverModel[warehouseSizeOf(depot)])

/**
 * D-118: where the Star Poacher stands to steal from each warehouse, in its model units (docs/boards/warehouse.html's
 * steal.stand and steal.face; `face` is a turn about up, 0 facing the station). At the small one he goes round to the
 * back wall by its loose flap, by way of the page's corner `via` (its scene units divided by K); at the large one he
 * stands by the chute's lever.
 */
export const warehouseSteal: Record<WarehouseSize, { stand: [number, number]; face: number; via: [number, number] | null }> = {
  small: { stand: [-0.43, -1.2 - 0.42], face: 0, via: [-1.7 / 1.25, -1.9 / 1.25] },
  large: { stand: [0.62, 1.0], face: -2.2, via: null },
}

/** The ground at a point of the warehouse's model plan (x, z in its model units). */
export function warehouseGround(world: Pick<PlanetWorld, 'densityAt'>, depot: Depot, x: number, z: number): Vec3 {
  const frame = depotWarehouseFrame(world, depot), s = rules.warehouseScale
  return onStationGround(smoothGround(world), frame, -x * s, z * s)
}

/** Where he stands to steal, the way round to it, and the direction he faces there (in the world). */
export function warehouseStealSpot(world: Pick<PlanetWorld, 'densityAt'>, depot: Depot) {
  const plan = warehouseSteal[warehouseSizeOf(depot)], frame = depotWarehouseFrame(world, depot)
  const stand = warehouseGround(world, depot, plan.stand[0], plan.stand[1])
  const via = plan.via ? [warehouseGround(world, depot, plan.via[0], plan.via[1])] : []
  // A turn of `face` about up from the model's +z: x is -along in the world.
  const sx = Math.sin(plan.face), cz = Math.cos(plan.face)
  const facing = unit([0, 1, 2].map(i => -frame.along[i] * sx + frame.across[i] * cz) as Vec3)
  return { stand, via, facing }
}

/** D-118: how much ore the warehouse can hold: the small one `smallCapacity`, the large one `largeCapacity`. */
export const warehouseCapacity = (depot: Pick<Depot, 'warehouseSize'>) => warehouseSizeOf(depot) === 'large' ? rules.largeCapacity : rules.smallCapacity

/** D-118: room left for ore in the warehouse (none before it stands). */
export function warehouseRoom(state: Pick<RunState, 'depot' | 'economy'>) {
  if (!state.depot?.warehouseBuilt) return 0
  return Math.max(0, warehouseCapacity(state.depot) - state.economy.mineralStock)
}

/**
 * D-118: where the Rigger hovers while it expands the warehouse: the page's H = (0, 6.0, 0.2), in that page's scene
 * units (U = 0.12 world units, not multiplied by K), so 0.72 world units up; here in model units.
 */
export const expandHoverModel: Vec3 = [0, 6.0 * 0.12 / 0.15, 0.2 * 0.12 / 0.15]

/**
 * D-118: where a Miner with ore and no room waits: beside the warehouse on the side away from the large one's shelf,
 * clear of the expansion's scaffold, at its unloading height, one place per Miner.
 */
export const warehouseWaitModel = (slot: number): Vec3 => [-3.4, warehouseHoverModel.small[1], ((slot % 3) - 1) * 1.6]

/**
 * D-118: what the warehouse model shows: how full of ore (0 to 1 of its capacity), and how many of its three bales
 * (none; up to 33% of `materialShown`; up to 66%; more).
 */
export function warehouseDisplay(state: Pick<RunState, 'depot' | 'economy' | 'inventory'>, size?: WarehouseSize) {
  const goods = warehouseGoods(state)
  if (!state.depot) return { ore01: 0, materialSlots: 0 }
  const share = Math.round(goods.materials / rules.materialShown * 100)
  const materialSlots = goods.materials <= 0 ? 0 : share <= 33 ? 1 : share <= 66 ? 2 : 3
  return { ore01: Math.min(1, goods.ore / warehouseCapacity({ warehouseSize: size ?? warehouseSizeOf(state.depot) })), materialSlots }
}

/** The material the warehouse holds most of, with the amount; null when it is empty. */
export function richestMaterial(state: Pick<RunState, 'inventory'>): { material: MaterialId; units: number } | null {
  let best: { material: MaterialId; units: number } | null = null
  for (const [material, units] of Object.entries(state.inventory) as [MaterialId, number][]) {
    if (units > 0 && (!best || units > best.units)) best = { material, units }
  }
  return best
}

const activeRigger = ['scanning', 'moving', 'working', 'stopped']

/**
 * One tick of the depot. The first Rigger at work builds what is missing (station, then warehouse): it leaves its own
 * job, flies to the spot, builds for `buildTicks`, and returns to raising antennas. With both standing, the company's
 * freight calls every `pickupEvery` ticks of the world clock and sells the ore in the warehouse.
 */
export function stepDepot(world: PlanetWorld, store: Store) {
  let state = store.getState()
  if (!state.depot && state.riggers.length > 0) {
    store.setState({ depot: { ...depotSpots(world, state), stationBuilt: false, warehouseBuilt: false, warehouseSize: 'small', progress: 0, lastPickup: worldTick(store) } })
    clearDepotGround(store)
    state = store.getState()
  }
  let depot = state.depot
  if (!depot) return
  // D-118: a save from before the warehouse had its own frame gets one; if it already stands, its pad is levelled now.
  if (!depot.warehouseFrame) {
    depot = { ...depot, warehouseFrame: depotWarehouseFrame(world, depot) }
    if (depot.warehouseBuilt || depot.progress > 0) levelWarehouseGround(world, depot)
    store.setState({ depot })
  }

  // D-118: the small warehouse full of ore is to be expanded into the large one; the large one never is.
  if (depot.warehouseBuilt && warehouseSizeOf(depot) === 'small' && !depot.expandPending && state.economy.mineralStock >= rules.smallCapacity) {
    depot = { ...depot, expandPending: true, progress: 0 }
    store.setState({ depot })
  }

  const missing: DepotJob | null = !depot.stationBuilt ? 'station' : !depot.warehouseBuilt ? 'warehouse' : depot.expandPending ? 'expand' : null
  if (missing) {
    build(world, store, depot, missing)
    // The freight keeps calling while the warehouse is being expanded.
    if (missing === 'expand') pickup(store, store.getState().depot!)
  } else {
    // Both stand (built, or stood up some other way while a Rigger was on its way): no Rigger keeps a build job.
    if (state.riggers.some(rigger => rigger.job)) {
      store.setState(now => ({ riggers: now.riggers.map(r => r.job ? { ...r, job: null, phase: 'scanning' as const, phaseTicks: 0, stopReason: null } : r) }))
    }
    pickup(store, depot)
  }
}

function build(world: PlanetWorld, store: Store, depot: Depot, job: DepotJob) {
  const state = store.getState()
  const builder = state.riggers.find(rigger => rigger.job) ?? state.riggers.find(rigger => rigger.area && activeRigger.includes(rigger.phase))
  if (!builder || builder.phase === 'paused' || builder.phase === 'idle') return
  const spot = job === 'station' ? depot.station : depot.warehouse
  const patchRigger = (change: Partial<typeof builder>) => store.setState(now => ({ riggers: now.riggers.map(r => r.id === builder.id ? { ...r, ...change } : r) }))
  // D-118: an expansion is worked from docs/boards/warehouse.html's H, above the warehouse: over the planet at the usual
  // height first, then straight there.
  const over = job === 'expand' ? warehousePoint(world, depot, expandHoverModel) : null
  const goal = hoverGoal(world.densityAt, unit(over ?? spot), tuning.rigger.hoverHeight)
  const speed = tuning.rigger.travelSpeed
  if (over && depot.progress === 0 && distance(builder.position, over) > 1e-9) {
    const near = distance(builder.position, goal) <= tuning.rigger.arriveDistance || distance(builder.position, over) < distance(goal, over)
    const d = distance(builder.position, over)
    const position = !near ? hoverStep(world.densityAt, builder.position, unit(over), speed, tuning.rigger.hoverHeight)
      : d <= speed ? over : builder.position.map((v, i) => v + (over[i] - v) * speed / d) as Vec3
    return patchRigger({ job, site: null, phase: 'moving', position })
  }
  if (!over && distance(builder.position, goal) > tuning.rigger.arriveDistance) {
    return patchRigger({ job, site: null, phase: 'moving', position: hoverStep(world.densityAt, builder.position, unit(spot), speed, tuning.rigger.hoverHeight) })
  }
  // D-118: the warehouse's pad is levelled as the Rigger starts on it.
  if (job === 'warehouse' && depot.progress === 0) levelWarehouseGround(world, depot)
  const progress = depot.progress + 1
  if (progress < (job === 'expand' ? rules.expandTicks : rules.buildTicks)) {
    store.setState({ depot: { ...depot, progress } })
    return patchRigger({ job, phase: 'working', position: over ?? goal })
  }
  const done: Partial<Depot> = job === 'station' ? { stationBuilt: true } : job === 'warehouse' ? { warehouseBuilt: true } : { warehouseSize: 'large', expandPending: false }
  store.setState({ depot: { ...depot, progress: 0, ...done } })
  // Station done: straight on to the warehouse. Both done (or the expansion): back to antennas.
  patchRigger(job === 'station' ? { job: 'warehouse', phase: 'working' } : { job: null, phase: 'scanning', phaseTicks: 0, stopReason: null })
}

function pickup(store: Store, depot: Depot) {
  const tick = worldTick(store)
  if (tick - depot.lastPickup < rules.pickupEvery) return
  store.setState({ depot: { ...depot, lastPickup: tick, freightLoad: store.getState().economy.mineralStock } })
  sellMinerals(store)
}
