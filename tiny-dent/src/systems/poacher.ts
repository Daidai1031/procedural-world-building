import { stationTerrainProtection } from './depotGround'
import { tuning } from '../config/tuning'
import type { Resident, ResidentState, RunState, createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import { findPath, nearestNode } from '../graph/surfaceGraph'
import { hashSeed, surfaceOf, type PlanetWorld } from '../world/planet'
import type { ResourceCluster } from '../world/resourceClusters'
import { markExposedResources, creditMinerals } from '../tools/collector'
import { groundRadius } from './exploration'
import { HALF, distance, scale, unit, type Vec3 } from './geometry'
import { recordDig, worldTick } from './history'
import { deposit, nativeMaterial, unitsFor } from './inventory'
import { notifyGroundChanged } from './workSites'
import { recordDisturbance } from './residents'
import { pruneStructures } from './structures'
import { crackBurrows } from './surface'
import { edgeId, navGraph, routeFor } from './traffic'
import { spaceportSpot } from './trainArrival'
import { portSpot, richestMaterial, warehouseGoods, warehouseStealSpot } from './depot'
import { isWitnessed } from './poacherWitness'
import { arrest, arrive, depart, goodsCount, poacherId, take, currentVisit, type Goods, type Loot } from './poacherLedger'
import type { Pit } from './history'

// D-113: the Star Poacher on a planet, and the prison cart that takes him away. The record about him lives in
// systems/poacherLedger.ts; this file is the body that stands on a planet's ground and the world-wide step that moves him
// between planets. He is not a Resident and never rides a train.
type Store = ReturnType<typeof createRunStore>
const rules = tuning.poacher
const dayTicks = 24 * 60 * tuning.clock.ticksPerMinute

// D-114: 'lurking' waits near the warehouse for the robots to go, 'stealing' takes from it.
export type PoacherPhase = 'seeking' | 'walking' | 'digging' | 'lurking' | 'stealing' | 'leaving' | 'seized'
/** The target id while he goes for the warehouse rather than a site in the ground. */
export const warehouseTarget = 'warehouse'
export type Captor = 'patrol' | 'player'

export interface PoacherBody {
  id: typeof poacherId
  position: Vec3
  phase: PoacherPhase
  /** The resource cluster he is going for. */
  targetId: string | null
  /** Points still to walk, ending where he starts to dig (or at the depot when leaving). */
  path: Vec3[]
  /** The radius of his digging head while he digs down. */
  head: number
  phaseTicks: number
  stayTicks: number
  /** Ore taken on this stay. */
  taken: number
  /** Ticks in a row a Nut Sentinel has had him in sight. */
  spotted: number
  seizedBy: Captor | null
  /** Sites he gave up on. */
  skipped: string[]
  /** While seized: where the captor walks him so the cart can reach him. */
  meet: Vec3 | null
  /** Loaded on the cart: he is not drawn on the ground. */
  aboard: boolean
  /** A Sentinel has recognised him but the Drifter is not around: the catch waits, and he stands still, until it can be seen. Holds that Sentinel's id. */
  pending?: string | null
  /** The Sentinel that caught him, if one did (patrol, or called). */
  captorId?: string | null
}

export interface PrisonCart {
  id: string
  poacherId: typeof poacherId
  position: Vec3
  /** Graph nodes to drive through, and which one it is heading for. */
  nodes: number[]
  at: number
  home: Vec3
  phase: 'driving' | 'loading' | 'returning'
  phaseTicks: number
  by: Captor
  /** Called by the player where no Sentinel could walk to him: one rides out on the cart, holds him, and rides back. */
  sentinel?: boolean
}

/** A Nut Sentinel the player called: it walks to him, holds him until the cart has him, and walks home again. */
export interface SentinelDeputy {
  residentId: string
  phase: 'coming' | 'holding' | 'going-home'
  /** Ground points still to walk. */
  path: Vec3[]
  /** Where it set out from, on the ground, and exactly where and how it was before: it goes back to that. */
  home: Vec3
  origin: Vec3
  was: ResidentState
  /** When it next looks for a new way to him (he keeps moving). */
  replan: number
  /** It made the catch itself; if someone else caught him first, it just goes home. */
  caught: boolean
}

export type CallResult = 'coming' | 'cart' | 'slipped' | 'refused'

const ledgerOf = (store: Store) => registryFor(store).poachers

// ---------------------------------------------------------------- the ground

function ground(world: PlanetWorld, point: Vec3): Vec3 {
  const direction = unit(point)
  const radius = groundRadius(world, direction)
  return radius < 0.5 ? point : scale(direction, radius)
}

// Distances here are measured along the ground: a point is first brought to the goal's own radius, because the walked surface
// (the outermost solid) and a graph node's height can differ a little, and a walker must still be able to arrive.
function stepToward(world: PlanetWorld, from: Vec3, goal: Vec3, speed: number): { position: Vec3; arrived: boolean } {
  const level = scale(unit(from), Math.hypot(...goal))
  const away = distance(level, goal)
  if (away <= speed) return { position: ground(world, goal), arrived: true }
  const k = speed / away
  return { position: ground(world, [level[0] + (goal[0] - level[0]) * k, level[1] + (goal[1] - level[1]) * k, level[2] + (goal[2] - level[2]) * k]), arrived: false }
}

// A site is undug when nobody has taken it and no pit lies over it. The pit test compares directions, since the ore is under ground.
function dugOver(pits: readonly Pit[], cluster: ResourceCluster) {
  const radius = Math.hypot(...cluster.position)
  return pits.some(pit => distance(scale(unit(pit.centre), radius), cluster.position) <= pit.radius + cluster.radius + 0.1)
}
export function undugSites(state: Pick<RunState, 'resourceClusters' | 'collectedIds' | 'pits'>) {
  const done = new Set(state.collectedIds)
  return state.resourceClusters.filter(cluster => !done.has(cluster.id) && !dugOver(state.pits, cluster))
}

// ---------------------------------------------------------------- choosing a site

function chooseSite(world: PlanetWorld, state: RunState, body: PoacherBody): { cluster: ResourceCluster; path: Vec3[] } | null {
  const graph = navGraph(world, state.seed)
  const from = nearestNode(graph, body.position)
  if (from < 0) return null
  const radius = Math.hypot(...body.position)
  const sites = undugSites(state).filter(cluster => !body.skipped.includes(cluster.id))
    .map(cluster => ({ cluster, away: distance(scale(unit(cluster.position), radius), body.position) }))
    .sort((a, b) => a.away - b.away || (a.cluster.id < b.cluster.id ? -1 : 1))
  for (const { cluster } of sites.slice(0, 5)) {
    const to = nearestNode(graph, cluster.position)
    const route = to >= 0 ? routeFor(state, graph, from, to) : null
    if (!route) continue
    // He stands beside the hole, not in it, so he stays in sight (and in reach) while he digs.
    const above = unit(cluster.position)
    const helper: Vec3 = Math.abs(above[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    const east = unit([helper[1] * above[2] - helper[2] * above[1], helper[2] * above[0] - helper[0] * above[2], helper[0] * above[1] - helper[1] * above[0]])
    const stand = unit([0, 1, 2].map(axis => above[axis] + east[axis] * (0.26 / Math.max(radius, 0.5))) as Vec3)
    return { cluster, path: [...route.nodes.map(node => graph.nodes[node].pos), ground(world, scale(stand, HALF))] }
  }
  return null
}

// ---------------------------------------------------------------- the warehouse (D-114)

/** A way to stand beside the warehouse, when it holds anything; null otherwise. */
function warehousePath(world: PlanetWorld, state: RunState, body: PoacherBody): Vec3[] | null {
  const goods = warehouseGoods(state)
  if (!state.depot || goods.ore + goods.materials === 0) return null
  const graph = navGraph(world, state.seed)
  const from = nearestNode(graph, body.position), to = nearestNode(graph, state.depot.warehouse)
  const route = from >= 0 && to >= 0 ? routeFor(state, graph, from, to) : null
  // D-118: to where docs/boards/warehouse.html has him steal (round to the small one's back wall, or by the large one's lever).
  const spot = warehouseStealSpot(world, state.depot)
  return route ? [...route.nodes.map(node => graph.nodes[node].pos), ...spot.via, spot.stand] : null
}

/** A robot at work near the warehouse would see him: he waits. One parked there with nothing to do does not look. */
const lookingPhases = ['moving', 'digging', 'collecting', 'hauling', 'unloading', 'working']
function warehouseWatched(state: RunState) {
  const at = state.depot?.warehouse
  if (!at) return false
  const robots = [...state.robots, ...state.gardeners, ...state.riggers, ...state.builders]
  return robots.some(robot => lookingPhases.includes(robot.phase) && distance(robot.position, at) <= rules.warehouse.watch)
}

/** How much ore he takes from the warehouse on this steal: as much as he can still carry (at least one), if it is there. */
export const warehouseOreTake = (state: Pick<RunState, 'economy'>, body: Pick<PoacherBody, 'taken'>) =>
  Math.min(Math.max(1, rules.carryLimit - body.taken), state.economy.mineralStock)

function stepWarehouse(world: PlanetWorld, store: Store, body: PoacherBody) {
  const state = store.getState()
  const goods = warehouseGoods(state)
  if (goods.ore + goods.materials === 0) return startLeaving(world, store, body)
  const phaseTicks = body.phaseTicks + 1
  if (body.phase === 'lurking') {
    if (!warehouseWatched(state)) return patch(store, { ...body, phase: 'stealing', phaseTicks: 0 })
    if (phaseTicks > rules.warehouse.patience) return startLeaving(world, store, body)
    return patch(store, { ...body, phaseTicks })
  }
  if (phaseTicks < rules.warehouse.stealTicks) return patch(store, { ...body, phaseTicks })
  // Ore first, as much as he can carry; then a load of whatever material the warehouse holds most of.
  const ore = warehouseOreTake(state, body)
  const richest = richestMaterial(state)
  const units = richest ? Math.min(rules.warehouse.materialTake, richest.units) : 0
  store.setState(now => ({
    economy: { ...now.economy, mineralStock: now.economy.mineralStock - ore },
    inventory: richest ? { ...now.inventory, [richest.material]: now.inventory[richest.material] - units } : now.inventory,
  }))
  const gained: Goods = { ...(ore > 0 ? { ore } : {}), ...(richest && units > 0 ? { [richest.material]: units } : {}) }
  if (Object.keys(gained).length > 0) ledgerOf(store).setState(ledger => take(ledger, gained))
  patch(store, { taken: body.taken + ore })
  return startLeaving(world, store, body)
}

// ---------------------------------------------------------------- one planet's step

function patch(store: Store, change: Partial<PoacherBody>) {
  store.setState(state => ({ poachers: (state.poachers ?? []).map(body => ({ ...body, ...change })) }))
}

// The line of sight follows the ground's curve at eye height, so a hill or a ridge between them blocks it and the
// planet's own roundness does not. (A straight chord sinks below the surface past about 0.8 on a planet of radius 2.)
// The first and last `doorway` of the line are not checked: a Sentinel looks out of its own doorway, and he stands at
// the rim of the hole he is digging, so the ground right around either of them is not what hides one from the other.
export function clearLine(world: PlanetWorld, a: Vec3, b: Vec3) {
  const ra = Math.hypot(...a), rb = Math.hypot(...b), span = distance(a, b)
  const steps = Math.max(6, Math.ceil(span / 0.1))
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps
    if (Math.min(t, 1 - t) * span < rules.doorway) continue
    const across = unit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
    const lifted = scale(across, ra + (rb - ra) * t + rules.eyeHeight)
    if (world.densityAt(lifted[0], lifted[1] + HALF, lifted[2]) < 0) return false
  }
  return true
}

// D-113 (patrol, as confirmed): a Nut Sentinel standing or walking on the surface, with open ground between, sees him.
function spotterOf(world: PlanetWorld, state: RunState, body: PoacherBody): Resident | null {
  for (const resident of state.residents) {
    if (resident.species !== 'sentinel' || resident.state === 'hiding' || resident.life === 'traveling' || resident.onDuty) continue
    if (distance(resident.position, body.position) <= rules.sight && clearLine(world, resident.position, body.position)) return resident
  }
  return null
}

/** He leaves of his own accord. Goes into outer space with what he carries. */
function sail(store: Store, how: 'sailed' | 'slipped-away') {
  const tick = worldTick(store)
  const spot = store.getState().poachers?.[0]?.position ?? null
  ledgerOf(store).setState(ledger => depart(ledger, how, tick, tick + rules.sailTicks, spot))
  store.setState({ poachers: [], carts: [] })
}

function startLeaving(world: PlanetWorld, store: Store, body: PoacherBody) {
  const state = store.getState()
  const graph = navGraph(world, state.seed)
  const depot = portSpot(world, state)
  const from = nearestNode(graph, body.position), to = nearestNode(graph, depot)
  const route = from >= 0 && to >= 0 ? routeFor(state, graph, from, to) : null
  patch(store, { phase: 'leaving', targetId: null, phaseTicks: 0, path: [...(route ? route.nodes.map(node => graph.nodes[node].pos) : []), depot] })
}

export function stepPoacher(world: PlanetWorld, store: Store) {
  if (store.getState().deputy) stepDeputy(world, store)
  const state = store.getState()
  if (!state.poachers?.length) return
  const body = state.poachers[0]
  const watched = isWitnessed(store, body.position)
  // The catch is a scene: it plays only while the Drifter is around to see it, and otherwise waits where it stopped.
  if (body.seizedBy) {
    if (!watched) return
    if (state.carts?.length) stepCart(world, store)
    if (!store.getState().poachers.length) return
    return stepSeized(world, store)
  }
  if (body.pending) {
    if (!watched) return
    patch(store, { pending: null })
    // Held by a Sentinel the player called: the catch is the player's, and that Sentinel stays to hold him.
    const called = store.getState().deputy?.residentId === body.pending
    if (called) store.setState(now => ({ deputy: now.deputy ? { ...now.deputy, phase: 'holding', caught: true } : null }))
    seizePoacher(world, store, called ? 'player' : 'patrol', body.pending)
    return
  }

  // Sight: a Sentinel that keeps him in view long enough recognises him and calls the cart. Only once he has started
  // digging on this stay: he is caught at it, and his record has something in it (Q14, 2026-11-29).
  const atIt = body.phase === 'digging' || body.phase === 'stealing' || goodsCount(currentVisit(ledgerOf(store).getState())?.taken ?? {}) > 0
  const spotter = atIt ? spotterOf(world, state, body) : null
  const spotted = spotter ? body.spotted + 1 : 0
  if (spotter && spotted >= rules.recognizeTicks) {
    if (watched) seizePoacher(world, store, 'patrol', spotter.id)
    else patch(store, { spotted, pending: spotter.id })
    return
  }
  const stay = body.stayTicks + 1
  const base = { ...body, spotted, stayTicks: stay }

  if (body.phase === 'seeking') {
    if (body.phaseTicks > 0) return patch(store, { ...base, phaseTicks: body.phaseTicks - 1 })
    if (stay >= rules.maxStayTicks || body.taken >= rules.carryLimit) return startLeaving(world, store, body)
    // D-114: the ground first, where fewer eyes are on him; with nothing left in it, the warehouse.
    const site = chooseSite(world, state, body)
    if (site) return patch(store, { ...base, phase: 'walking', targetId: site.cluster.id, path: site.path, phaseTicks: 0 })
    const toWarehouse = warehousePath(world, state, body)
    if (toWarehouse) return patch(store, { ...base, phase: 'walking', targetId: warehouseTarget, path: toWarehouse, phaseTicks: 0 })
    return startLeaving(world, store, body)
  }

  if (body.phase === 'walking' || body.phase === 'leaving') {
    const done = new Set(state.collectedIds)
    if (body.phase === 'walking' && (!body.targetId || done.has(body.targetId))) return patch(store, { ...base, phase: 'seeking', path: [], phaseTicks: 0 })
    const [goal, ...rest] = body.path
    if (!goal) {
      if (body.phase === 'leaving') return sail(store, 'sailed')
      if (body.targetId === warehouseTarget) return patch(store, { ...base, phase: 'lurking', phaseTicks: 0 })
      return patch(store, { ...base, phase: 'digging', head: Math.hypot(...body.position), phaseTicks: 0 })
    }
    const move = stepToward(world, body.position, goal, rules.speed)
    return patch(store, { ...base, position: move.position, path: move.arrived ? rest : body.path })
  }

  if (body.phase === 'digging') return stepDig(world, store, base)
  if (body.phase === 'lurking' || body.phase === 'stealing') return stepWarehouse(world, store, base)
}

function stepDig(world: PlanetWorld, store: Store, body: PoacherBody) {
  const state = store.getState()
  const target = state.resourceClusters.find(cluster => cluster.id === body.targetId)
  if (!target || state.collectedIds.includes(target.id)) return patch(store, { ...body, phase: 'seeking', targetId: null, phaseTicks: 0 })
  const { hardness } = surfaceOf(state.seed)
  const phaseTicks = body.phaseTicks + 1
  const give = () => patch(store, { ...body, phase: 'seeking', targetId: null, phaseTicks: rules.seekPause, skipped: [...body.skipped, target.id] })
  if (phaseTicks > tuning.miner.maxDigTicks * hardness / rules.digFactor) return give()
  const step = tuning.miner.digStep * rules.digFactor / hardness
  const head = body.head - step
  if (head < 0.3) return give()
  const point = scale(unit(target.position), head)
  const edit = world.edit('dig', { x: point[0], y: point[1] + HALF, z: point[2] }, rules.digRadius, 'radial', false, stationTerrainProtection(store.getState().depot))
  let gained: Goods = {}
  if (edit.changed) {
    store.setState({ planetRemaining: world.planetRemaining })
    // What the Miner would have deposited into the planet goes into his own goods.
    const units = unitsFor(edit.removedSamples)
    if (units > 0) gained = { [nativeMaterial(state.seed)]: units }
    pruneStructures(world, store)
    if (edit.removedSamples > 0) recordDig(store, point, rules.digRadius, poacherId)
    notifyGroundChanged(store, point, edit.reach, world)
    recordDisturbance(store, point, 'robot', edit.removedSamples > 0)
    crackBurrows(world, store, point)
  }
  // D-113: he marks the ore taken without crediting the planet.
  const found = markExposedResources(world, store)
  if (found.length > 0) gained = { ...gained, ore: found.length }
  if (Object.keys(gained).length > 0) ledgerOf(store).setState(ledger => take(ledger, gained))
  const wasTarget = found.some(cluster => cluster.id === target.id)
  const taken = body.taken + found.length
  const next = { ...body, head, phaseTicks, taken }
  patch(store, wasTarget ? { ...next, phase: 'seeking', targetId: null, phaseTicks: rules.seekPause } : next)
}

// ---------------------------------------------------------------- seizing and the cart

function nodePath(world: PlanetWorld, state: RunState, from: number, to: number) {
  const route = routeFor(state, navGraph(world, state.seed), from, to)
  return route ? route.nodes : null
}

// Brief §7: the cart drives to the node nearest him; if no path reaches it, to the nearest reachable node within the meeting
// radius, and the captor walks him there. Null when nothing is reachable.
function planRendezvous(world: PlanetWorld, state: RunState, body: PoacherBody): { nodes: number[]; meet: Vec3 } | null {
  const graph = navGraph(world, state.seed)
  const depot = nearestNode(graph, portSpot(world, state))
  if (depot < 0) return null
  const near = nearestNode(graph, body.position)
  const direct = near >= 0 ? nodePath(world, state, depot, near) : null
  if (direct) return { nodes: direct, meet: graph.nodes[near].pos }
  const candidates = graph.nodes.map((node, index) => ({ index, away: distance(node.pos, body.position), valid: node.valid }))
    .filter(candidate => candidate.valid && candidate.away <= rules.cart.meetRadius)
    .sort((a, b) => a.away - b.away || a.index - b.index).slice(0, rules.cart.meetCandidates)
  for (const { index } of candidates) {
    const nodes = nodePath(world, state, depot, index)
    if (nodes) return { nodes, meet: graph.nodes[index].pos }
  }
  return null
}

/**
 * The one gate (D-113). Whoever finds him first sets `seizedBy`; every later call, from another Sentinel, the player, or the
 * same one again, changes nothing. Returns what happened: a cart is on its way, he slipped away because no cart could
 * reach him, or the call was refused.
 */
export function seizePoacher(world: PlanetWorld, store: Store, by: Captor, callerId?: string, bringSentinel = false): 'cart' | 'slipped' | 'refused' {
  const state = store.getState()
  const body = state.poachers?.[0]
  if (!body || body.seizedBy || (state.carts ?? []).some(cart => cart.poacherId === body.id)) return 'refused'
  const plan = planRendezvous(world, state, body)
  if (!plan) { sail(store, 'slipped-away'); return 'slipped' }
  const home = portSpot(world, state)
  const cart: PrisonCart = { id: 'cart-0', poacherId: body.id, position: home, nodes: plan.nodes, at: 0, home, phase: 'driving', phaseTicks: 0, by, sentinel: bringSentinel }
  const tick = state.habitat.tick
  store.setState({
    poachers: [{ ...body, phase: 'seized', seizedBy: by, captorId: callerId ?? null, meet: plan.meet, path: [], phaseTicks: 0, aboard: false }],
    carts: [cart],
    residents: callerId ? state.residents.map(resident => resident.id === callerId ? { ...resident, feeling: { name: 'angry', tick } } : resident) : state.residents,
  })
  return 'cart'
}

/** The Drifter at `feet` is close enough to call a Sentinel on him and see it happen, and no call or catch is under way. */
export const canCall = (state: Pick<RunState, 'poachers' | 'deputy'>, feet: Vec3) => {
  const body = state.poachers?.[0]
  return !!body && !body.seizedBy && !body.pending && !body.aboard && !state.deputy && distance(body.position, feet) <= rules.callReach
}

// ---------------------------------------------------------------- a Sentinel the player calls

// A walking resident's position is `surfaceLift` above the ground (the residents' convention); the call works on the ground.
const lifted = (point: Vec3) => scale(unit(point), Math.hypot(...point) + tuning.residents.surfaceLift)
const lowered = (point: Vec3) => scale(unit(point), Math.hypot(...point) - tuning.residents.surfaceLift)

function groundRoute(world: PlanetWorld, state: RunState, from: Vec3, to: Vec3): Vec3[] | null {
  const graph = navGraph(world, state.seed)
  const a = nearestNode(graph, from), b = nearestNode(graph, to)
  const route = a >= 0 && b >= 0 ? routeFor(state, graph, a, b) : null
  return route ? [...route.nodes.map(node => graph.nodes[node].pos), to] : null
}

/**
 * The player calls a Nut Sentinel to hold him (2026-11-29; replaces the Drifter's own catch). The nearest Sentinel that
 * can walk to him comes; where none lives or none can get there, the prison cart brings one. Either way the catch goes
 * through `seizePoacher`, so the one-gate rule holds.
 */
export function callSentinel(world: PlanetWorld, store: Store): CallResult {
  const state = store.getState()
  const body = state.poachers?.[0]
  if (!body || body.seizedBy || body.pending || body.aboard || state.deputy) return 'refused'
  const sentinels = state.residents
    .filter(resident => resident.species === 'sentinel' && resident.life !== 'traveling' && !resident.onDuty)
    .map(resident => ({ resident, start: ground(world, resident.position) }))
    .sort((a, b) => distance(a.start, body.position) - distance(b.start, body.position) || (a.resident.id < b.resident.id ? -1 : 1))
  for (const { resident, start } of sentinels) {
    const path = groundRoute(world, state, start, body.position)
    if (!path) continue
    const deputy: SentinelDeputy = {
      residentId: resident.id, phase: 'coming', path, home: start, origin: resident.position, was: resident.state,
      replan: state.habitat.tick + rules.deputy.replanTicks, caught: false,
    }
    store.setState({
      deputy,
      residents: state.residents.map(other => other.id === resident.id ? { ...other, onDuty: true, state: 'moving' as const, path: [], position: lifted(start) } : other),
    })
    return 'coming'
  }
  return seizePoacher(world, store, 'player', undefined, true)
}

function stepDeputy(world: PlanetWorld, store: Store) {
  const state = store.getState()
  const deputy = state.deputy
  if (!deputy) return
  const resident = state.residents.find(candidate => candidate.id === deputy.residentId)
  if (!resident) return store.setState({ deputy: null })
  const body = state.poachers?.[0]
  const at = lowered(resident.position)
  const put = (position: Vec3, change: Partial<SentinelDeputy>, look: ResidentState = 'moving') => store.setState(now => ({
    deputy: { ...deputy, ...change },
    residents: now.residents.map(other => other.id === deputy.residentId ? { ...other, position: lifted(position), state: look } : other),
  }))
  const goHome = () => put(at, { phase: 'going-home', path: groundRoute(world, state, at, deputy.home) ?? [deputy.home] })

  // He is gone, loaded, or someone else caught him first: its work is over.
  if (deputy.phase !== 'going-home' && (!body || body.aboard || (body.seizedBy && !deputy.caught))) return goHome()
  if (deputy.phase === 'going-home') {
    const [goal, ...rest] = deputy.path
    if (!goal) {
      return store.setState(now => ({
        deputy: null,
        residents: now.residents.map(other => other.id === deputy.residentId ? { ...other, onDuty: false, state: deputy.was, position: deputy.origin, path: [] } : other),
      }))
    }
    const move = stepToward(world, at, goal, rules.deputy.speed)
    return put(move.position, { path: move.arrived ? rest : deputy.path })
  }
  if (!body) return
  if (deputy.phase === 'holding') {
    // Stays at his side while he is walked to the cart.
    if (distance(at, body.position) <= rules.deputy.reach) return put(at, {}, 'searching')
    return put(stepToward(world, at, body.position, rules.deputy.speed).position, {}, 'searching')
  }
  // It keeps coming whether or not the Drifter watches, so he cannot simply walk off. The catch itself is a scene:
  // with the Drifter there it plays now; otherwise it holds him where he stands, like a patrol does, until he comes.
  if (distance(at, body.position) <= rules.deputy.reach) {
    if (body.pending) return put(at, {}, 'searching')
    if (!isWitnessed(store, body.position)) {
      patch(store, { pending: deputy.residentId })
      return put(at, { phase: 'holding', path: [] }, 'searching')
    }
    const result = seizePoacher(world, store, 'player', deputy.residentId)
    if (result === 'cart') return put(at, { phase: 'holding', caught: true, path: [] }, 'searching')
    return goHome()
  }
  // He keeps moving, so it looks for a new way to him now and then, and whenever it has walked its way out.
  const tick = state.habitat.tick
  let path = deputy.path, replan = deputy.replan
  if (!path.length || tick >= replan) {
    path = groundRoute(world, state, at, body.position) ?? [body.position]
    replan = tick + rules.deputy.replanTicks
  }
  const [goal, ...rest] = path
  const move = stepToward(world, at, goal, rules.deputy.speed)
  put(move.position, { path: move.arrived ? rest : path, replan })
}

function stepSeized(world: PlanetWorld, store: Store) {
  const state = store.getState()
  const body = state.poachers[0], cart = state.carts?.[0]
  if (!cart) return sail(store, 'slipped-away')
  const phaseTicks = body.phaseTicks + 1
  if (phaseTicks > rules.cart.patienceTicks && !body.aboard) return sail(store, 'slipped-away')
  if (body.aboard) return patch(store, { position: cart.position, phaseTicks })
  if (body.meet && distance(body.position, body.meet) > rules.cart.loadReach / 2) {
    const move = stepToward(world, body.position, body.meet, rules.speed)
    return patch(store, { position: move.position, phaseTicks })
  }
  patch(store, { phaseTicks })
}

function patchCart(store: Store, change: Partial<PrisonCart>) {
  store.setState(state => ({ carts: (state.carts ?? []).map(cart => ({ ...cart, ...change })) }))
}

function finishCatch(store: Store, cart: PrisonCart) {
  const tick = worldTick(store)
  let returned: Goods = {}
  ledgerOf(store).setState(ledger => {
    const result = arrest(ledger, cart.by, tick, tick + rules.spaceTicks)
    returned = result.returned
    return result.ledger
  })
  // What he took here this stay goes back to this planet.
  for (const [key, amount] of Object.entries(returned) as [Loot, number][]) {
    if (key === 'ore') creditMinerals(store, amount)
    else deposit(store, key, amount)
  }
  store.setState({ poachers: [], carts: [] })
}

function stepCart(world: PlanetWorld, store: Store) {
  const state = store.getState()
  const cart = state.carts[0], body = state.poachers[0]
  if (!cart || !body) return
  const graph = navGraph(world, state.seed)
  const speed = rules.cart.speed

  if (cart.phase === 'loading') {
    const phaseTicks = cart.phaseTicks + 1
    if (phaseTicks < rules.cart.loadTicks) return patchCart(store, { phaseTicks })
    patch(store, { aboard: true })
    return patchCart(store, { phase: 'returning', nodes: [...cart.nodes].reverse(), at: 1, phaseTicks: 0 })
  }

  // D-114: the rover is long; it stops beside him as soon as it is near enough, wherever it is on its way, rather than
  // driving on to the node under him.
  if (cart.phase === 'driving' && !body.aboard && distance(cart.position, body.position) <= rules.cart.loadReach) {
    return patchCart(store, { phase: 'loading', phaseTicks: 0, at: cart.at > 0 ? cart.at - 1 : 0, nodes: cart.nodes.slice(0, Math.max(1, cart.at)) })
  }
  const lastNode = cart.nodes[cart.nodes.length - 1]
  const goal = cart.at < cart.nodes.length ? graph.nodes[cart.nodes[cart.at]].pos : cart.home
  const move = stepToward(world, cart.position, goal, speed)
  if (!move.arrived) return patchCart(store, { position: move.position })

  // Reached a node: make sure the next stretch is still passable, otherwise find another way (the same re-route a walker makes).
  const reached = cart.nodes[cart.at]
  let nodes = cart.nodes, at = cart.at + 1
  if (reached !== undefined && at < nodes.length) {
    const edge = graph.edges[graph.byId.get(edgeId(reached, nodes[at])) ?? -1]
    if (!edge?.passable) {
      const route = findPath(graph, reached, cart.phase === 'driving' ? lastNode : nodes[nodes.length - 1], edge2 => edge2.passable ? edge2.len : Infinity)
      if (!route) return sail(store, 'slipped-away')
      nodes = route.nodes; at = 1
    }
  }
  if (cart.phase === 'driving' && reached === lastNode && at >= nodes.length) {
    if (distance(move.position, body.position) <= rules.cart.loadReach) return patchCart(store, { position: move.position, phase: 'loading', phaseTicks: 0, nodes, at })
    return patchCart(store, { position: move.position, nodes, at: nodes.length - 1 })
  }
  if (cart.phase === 'returning' && cart.at >= cart.nodes.length) return finishCatch(store, cart)
  patchCart(store, { position: move.position, nodes, at })
}

// ---------------------------------------------------------------- between planets

/** How many resource sites nobody has taken yet, on a planet the game knows. */
function undugCount(state: RunState) {
  const done = new Set(state.collectedIds)
  return state.resourceClusters.filter(cluster => !done.has(cluster.id)).length
}

function landable(store: Store) {
  const registry = registryFor(store)
  return registry.list.getState().planets
    .map(({ seed }) => ({ seed, state: registry.snapshot(seed) }))
    .filter((entry): entry is { seed: string; state: RunState } => !!entry.state)
    // D-114: a planet whose warehouse holds something is worth a visit too, after any with ground left to dig.
    .map(({ seed, state }) => {
      const goods = warehouseGoods(state)
      return { seed, count: undugCount(state) + (goods.ore + goods.materials > 0 ? 0.5 : 0) }
    })
    .filter(entry => entry.count > 0)
    .sort((a, b) => a.seed < b.seed ? -1 : 1)
}

/** The planet with the most undug resources in the whole world; a tie goes to the smaller seed. */
export function richestPlanet(store: Store, exclude: string | null = null) {
  let best: { seed: string; count: number } | null = null
  for (const entry of landable(store)) if (entry.seed !== exclude && (!best || entry.count > best.count)) best = entry
  return best?.seed ?? null
}

function land(store: Store, seed: string, tick: number) {
  const registry = registryFor(store)
  const there = registry.snapshot(seed)
  const spot = there ? portSpot(registry.world(seed), there) : spaceportSpot(registry.world(seed), seed)
  const body: PoacherBody = {
    id: poacherId, position: spot, phase: 'seeking', targetId: null, path: [], head: 0, phaseTicks: 0, stayTicks: 0, taken: 0,
    spotted: 0, seizedBy: null, skipped: [], meet: null, aboard: false, pending: null,
  }
  registry.patchSnapshot(seed, () => ({ poachers: [body], carts: [] }))
  registry.poachers.setState(ledger => arrive(ledger, seed, tick))
}

/** The announcement for the planet board while a catch is waiting for the Drifter, or undefined. Looks at every planet the game knows. */
export function pendingCatchNote(store: Store, nameOf: (seed: string) => string): string | undefined {
  const registry = registryFor(store)
  for (const { seed } of registry.list.getState().planets) {
    if (registry.snapshot(seed)?.poachers?.[0]?.pending) return `A Nut Sentinel has caught the Star Poacher on ${nameOf(seed)}. Land there to watch him taken away.`
  }
  return undefined
}

/** Debug: put him on `seed` now, as if the roll had gone his way. Does nothing if he is already on a planet. */
export function summonPoacher(store: Store, seed: string = store.getState().seed) {
  const registry = registryFor(store)
  if (registry.poachers.getState().place.kind === 'planet') return false
  land(store, seed, worldTick(store))
  return true
}

// The world-wide step. It runs once per tick wherever the transport clock runs: appearing, and landing from outer space.
export function stepPoacherWorld(store: Store) {
  const registry = registryFor(store)
  const ledgers = registry.poachers
  const ledger = ledgers.getState()
  const tick = worldTick(store)

  if (ledger.place.kind === 'planet') {
    // A record that says he is on a planet whose saved state has no body (an old save): he went back to space.
    const there = registry.snapshot(ledger.place.seed)
    if (there && !(there.poachers ?? []).length) ledgers.setState(depart(ledger, 'sailed', tick, tick + rules.sailTicks))
    return
  }

  if (ledger.place.kind === 'unborn') {
    const day = Math.floor(tick / dayTicks)
    if (day <= ledger.lastRollDay) return
    ledgers.setState({ ...ledger, lastRollDay: day })
    const roll = (hashSeed(`poacher:${registry.homeSeed}:roll:${day}`) % 10000) / 10000
    const planets = landable(store)
    if (roll >= rules.appearChance || planets.length === 0) return
    land(store, planets[hashSeed(`poacher:${registry.homeSeed}:where:${day}`) % planets.length].seed, tick)
    return
  }

  if (tick < ledger.place.until) return
  const last = currentVisit(ledger) ?? ledger.visits[ledger.visits.length - 1]
  // One who sailed off of his own accord does not come straight back to the planet he left.
  const left = last && (last.how === 'sailed' || last.how === 'slipped-away') ? last.planet : null
  const seed = richestPlanet(store, left) ?? richestPlanet(store)
  if (seed) land(store, seed, tick)
  else ledgers.setState({ ...ledger, place: { ...ledger.place, until: tick + rules.retryTicks } })
}
