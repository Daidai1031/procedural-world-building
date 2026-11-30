import { tuning } from '../config/tuning'
import type { RunState, createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import type { MaterialId } from '../content/materials'
import { sellMinerals } from './economy'
import { HALF, distance, hoverGoal, hoverStep, sphereDirection, unit, type Vec3 } from './geometry'
import { groundPoint, surfaceNormal } from './structures'
import { onDepotGround } from './depotGround'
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
  stationBuilt: boolean
  warehouseBuilt: boolean
  /** Ticks of building on the part under construction. */
  progress: number
  /** World tick of the freight's last call. */
  lastPickup: number
}

export type DepotJob = 'station' | 'warehouse'

/** The pier's posts, in the station page's units (docs/stations-trains.html): x along the rail, z toward the passengers. */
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
 * The station at `origin`: up is the ground's own normal there, and the rail lies along the flattest of `headings`
 * directions (docs/stations-trains.html: "along the locally flattest direction"). Null where the ground leans more
 * than `maxTilt` from the planet's radius (the side of a donut, a cliff): a train comes down from the sky.
 */
export function frameAt(world: Pick<PlanetWorld, 'densityAt'>, origin: Vec3, headings: number = rules.headings,
  posts: readonly (readonly [number, number])[] = footprint()): { frame: StationFrame; spread: number; tilt: number } | null {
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
    const spread = unevenness(world, frame, posts)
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
  for (const { origin } of shortlist) {
    const full = frameAt(world, origin)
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
export function depotSpots(world: Pick<PlanetWorld, 'densityAt'>, state: Pick<RunState, 'seed' | 'autopilot' | 'riggers' | 'residents'>): Pick<Depot, 'station' | 'warehouse' | 'frame'> {
  const frame = chooseStation(world, state)
  return { station: frame.origin, warehouse: onStationGround(world, frame, 0, -rules.warehouseOffset), frame }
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
    store.setState({ depot: { ...depotSpots(world, state), stationBuilt: false, warehouseBuilt: false, progress: 0, lastPickup: worldTick(store) } })
    clearDepotGround(store)
    state = store.getState()
  }
  const depot = state.depot
  if (!depot) return

  const missing: DepotJob | null = !depot.stationBuilt ? 'station' : !depot.warehouseBuilt ? 'warehouse' : null
  if (missing) build(world, store, depot, missing)
  else {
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
  const goal = hoverGoal(world.densityAt, unit(spot), tuning.rigger.hoverHeight)
  const patchRigger = (change: Partial<typeof builder>) => store.setState(now => ({ riggers: now.riggers.map(r => r.id === builder.id ? { ...r, ...change } : r) }))
  if (distance(builder.position, goal) > tuning.rigger.arriveDistance) {
    return patchRigger({ job, site: null, phase: 'moving', position: hoverStep(world.densityAt, builder.position, unit(spot), tuning.rigger.travelSpeed, tuning.rigger.hoverHeight) })
  }
  const progress = depot.progress + 1
  if (progress < rules.buildTicks) {
    store.setState({ depot: { ...depot, progress } })
    return patchRigger({ job, phase: 'working', position: goal })
  }
  store.setState({ depot: { ...depot, progress: 0, ...(job === 'station' ? { stationBuilt: true } : { warehouseBuilt: true }) } })
  // Station done: straight on to the warehouse. Both done: back to antennas.
  patchRigger(job === 'station' ? { job: 'warehouse', phase: 'working' } : { job: null, phase: 'scanning', phaseTicks: 0, stopReason: null })
}

function pickup(store: Store, depot: Depot) {
  const tick = worldTick(store)
  if (tick - depot.lastPickup < rules.pickupEvery) return
  store.setState({ depot: { ...depot, lastPickup: tick } })
  sellMinerals(store)
}
