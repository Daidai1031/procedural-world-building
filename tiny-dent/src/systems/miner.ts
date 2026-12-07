import { stationTerrainProtection } from './depotGround'
import { recordDig } from './history'
import { notifyGroundChanged } from './workSites'
import { recordDisturbance } from './residents'
import type { createRunStore } from '../state/runState'
import { tuning } from '../config/tuning'
import { collectExposedResources, creditMinerals, markExposedResources } from '../tools/collector'
import { warehouseHover, warehousePoint, warehouseReady, warehouseRoom, warehouseWaitModel } from './depot'
import { createPlanetField, hashSeed, surfaceOf, type PlanetWorld } from '../world/planet'
import { randomStream, type ResourceCluster } from '../world/resourceClusters'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { distance, hoverGoal, hoverStep, isEmptyAt, scale, surfaceRadius, unit, type Vec3 } from './geometry'
import { pruneStructures } from './structures'
import { crackBurrows } from './surface'
import { deposit, nativeMaterial, unitsFor } from './inventory'
import { reportSurvey, tracingSurveys } from './surveyTrace'

// AUT-01–12. Positions are centered world coordinates, see geometry.ts.
export type { Vec3 } from './geometry'
export { isEmptyAt, surfaceRadius } from './geometry'
type RunStore = ReturnType<typeof createRunStore>

// D-114: 'hauling' flies a site's ore and material back to the warehouse, 'unloading' puts them in.
// D-118: 'waiting' holds ore beside a warehouse with no room left, until there is.
export type RobotPhase = 'idle' | 'scanning' | 'moving' | 'digging' | 'collecting' | 'hauling' | 'unloading' | 'waiting' | 'paused' | 'stopped'
export type StopReason = 'no-targets' | 'blocked'
export interface WorkArea { center: Vec3; radius: number }

export interface MiningRobotState {
  id: string
  position: Vec3
  area: WorkArea | null
  phase: RobotPhase
  knownTargetIds: string[]
  targetId: string | null
  collectedMinerals: number
  stopReason: StopReason | null
  phaseTicks: number
  stall: number
  resumePhase: RobotPhase | null
  /** D-114: what it carries back to the warehouse from the site it is working; absent before the warehouse stands. */
  hold?: { ore: number; material: number }
}

const HALF = VOXEL_WORLD_SIZE / 2
const miner = tuning.miner

// A seeded Miner above a random surface point; its work area starts under it. Index 0 is the Auto-mode Miner.
export function spawnRobot(seed: string, index = 0): MiningRobotState {
  const random = randomStream(hashSeed(`${seed}:miner:${index}`))
  const height = random() * 2 - 1
  const angle = random() * Math.PI * 2
  const ring = Math.sqrt(1 - height * height)
  const direction: Vec3 = [Math.cos(angle) * ring, height, Math.sin(angle) * ring]
  const radius = surfaceRadius(createPlanetField(seed), direction)
  return {
    id: `miner-${index}`,
    position: scale(direction, radius + miner.hoverHeight),
    area: { center: scale(direction, radius), radius: miner.area.default },
    phase: 'idle', knownTargetIds: [], targetId: null, collectedMinerals: 0, stopReason: null,
    phaseTicks: 0, stall: 0, resumePhase: null,
  }
}

function update(store: RunStore, id: string, change: (robot: MiningRobotState) => MiningRobotState) {
  store.setState((state) => ({ robots: state.robots.map((robot) => robot.id === id ? change(robot) : robot) }))
}

// AUT-01/08: a new center discards the old task and waits for Start; a new radius only resizes the area.
export function setWorkArea(store: RunStore, id: string, area: WorkArea) {
  update(store, id, (robot) => {
    const moved = !robot.area || distance(robot.area.center, area.center) > 1e-6
    if (!moved) return { ...robot, area }
    return { ...robot, area, phase: 'idle', targetId: null, knownTargetIds: [], stopReason: null,
      phaseTicks: 0, stall: 0, resumePhase: null }
  })
}

// Placing the Miner: the user clicks the surface and the robot (and its area) start there.
export function placeRobot(store: RunStore, world: Pick<PlanetWorld, 'densityAt'>, id: string, center: Vec3, radius: number) {
  setWorkArea(store, id, { center, radius })
  const direction = unit(center)
  const position = scale(direction, surfaceRadius(world.densityAt, direction) + miner.hoverHeight)
  update(store, id, (robot) => ({ ...robot, position }))
}

export function startRobot(store: RunStore, id: string) {
  const robot = store.getState().robots.find((candidate) => candidate.id === id)
  if (!robot?.area) return false
  update(store, id, (current) => {
    if (current.phase === 'paused') return { ...current, phase: current.resumePhase ?? 'scanning', resumePhase: null }
    if (current.phase === 'idle' || current.phase === 'stopped') {
      return { ...current, phase: 'scanning', stopReason: null, phaseTicks: 0, stall: 0 }
    }
    return current
  })
  return true
}

export function pauseRobot(store: RunStore, id: string) {
  update(store, id, (robot) => ['scanning', 'moving', 'digging', 'collecting', 'hauling', 'unloading'].includes(robot.phase)
    ? { ...robot, phase: 'paused', resumePhase: robot.phase } : robot)
}

function stop(robot: MiningRobotState, reason: StopReason) {
  robot.phase = 'stopped'
  robot.stopReason = reason
  robot.targetId = null
}

function stepRobot(world: PlanetWorld, store: RunStore, source: MiningRobotState, collected: ResourceCluster[], slot = 0) {
  const robot: MiningRobotState = { ...source }
  const area = robot.area
  if (!area || !['scanning', 'moving', 'digging', 'collecting', 'hauling', 'unloading', 'waiting'].includes(robot.phase)) return robot
  // D-114: a trip to the warehouse with what the last site gave, then back to work.
  const depot = store.getState().depot
  const carrying = !!robot.hold && (robot.hold.ore > 0 || robot.hold.material > 0)
  if (robot.phase === 'hauling' && depot) {
    robot.phaseTicks += 1
    // D-118: over the planet at its usual height, then straight to docs/boards/warehouse.html's hover point (the small one's
    // hatch, the large one's intake), where it unloads. With ore and no room left, to its place beside it, to wait.
    const wait = (robot.hold?.ore ?? 0) > 0 && warehouseRoom(store.getState()) <= 0
    const hover = wait ? warehousePoint(world, depot, warehouseWaitModel(slot)) : warehouseHover(world, depot)
    const goal = hoverGoal(world.densityAt, unit(hover), miner.hoverHeight)
    const near = distance(robot.position, goal) <= miner.arriveDistance || distance(robot.position, hover) < distance(goal, hover)
    if (near && distance(robot.position, hover) <= miner.travelSpeed) {
      robot.position = hover
      robot.phase = wait ? 'waiting' : 'unloading'
      robot.phaseTicks = 0
    } else if (robot.phaseTicks > miner.maxMoveTicks) stop(robot, 'blocked')
    else if (near) {
      const d = distance(robot.position, hover), k = miner.travelSpeed / d
      robot.position = robot.position.map((v, i) => v + (hover[i] - v) * k) as Vec3
    } else robot.position = hoverStep(world.densityAt, robot.position, unit(hover), miner.travelSpeed, miner.hoverHeight)
    return robot
  }
  // D-118: room again (expanded, or the freight came): back over the warehouse to unload.
  if (robot.phase === 'waiting') {
    robot.phaseTicks += 1
    if (depot && warehouseRoom(store.getState()) > 0) { robot.phase = 'hauling'; robot.phaseTicks = 0 }
    return robot
  }
  if (robot.phase === 'unloading') {
    robot.phaseTicks += 1
    if (robot.phaseTicks < tuning.depot.unloadTicks) return robot
    const hold = robot.hold ?? { ore: 0, material: 0 }
    deposit(store, nativeMaterial(store.getState().seed), hold.material)
    // D-118: only as much ore as there is room for; the rest stays on board, and the Miner waits beside the warehouse.
    const put = Math.min(hold.ore, warehouseRoom(store.getState()))
    creditMinerals(store, put)
    robot.hold = { ore: hold.ore - put, material: 0 }
    robot.phase = hold.ore > put ? 'hauling' : 'scanning'
    robot.phaseTicks = 0
    return robot
  }
  const haul = () => { robot.phase = 'hauling'; robot.phaseTicks = 0; robot.targetId = null; return robot }
  const { resourceClusters, collectedIds, detector } = store.getState()
  const done = new Set(collectedIds)
  const inArea = (cluster: ResourceCluster) => distance(cluster.position, area.center) <= area.radius
  const isOpen = (cluster: ResourceCluster) => cluster.category === 'mineral' && !done.has(cluster.id) && inArea(cluster)

  // AUT-07: the target may have been collected, or left the area, since the last tick.
  let target = robot.targetId ? resourceClusters.find(({ id }) => id === robot.targetId) : undefined
  if (robot.targetId && (!target || !isOpen(target)) && robot.phase !== 'collecting') {
    robot.targetId = null
    robot.phase = 'scanning'
    robot.phaseTicks = 0
    target = undefined
  }

  const candidatesIn = (known: Set<string>) => resourceClusters.filter((cluster) => known.has(cluster.id) && isOpen(cluster))

  if (robot.phase === 'scanning') {
    robot.phaseTicks += 1
    if (robot.phaseTicks < miner.scanTicks) return robot
    // AUT-02: only minerals inside the area that the robot (or the manual Detector) can see.
    const known = new Set(robot.knownTargetIds)
    for (const cluster of resourceClusters) {
      if (!isOpen(cluster)) continue
      const detected = detector.center && distance(cluster.position, detector.center) <= detector.radius
      if (detected || distance(cluster.position, robot.position) <= miner.scanRange) known.add(cluster.id)
    }
    robot.knownTargetIds = [...known].sort()
    // A robot that is still far from its area first flies there; scanning only covers its own surroundings.
    if (distance(robot.position, area.center) > area.radius && candidatesIn(known).length === 0) {
      robot.phase = 'moving'
      robot.phaseTicks = 0
      return robot
    }
    // AUT-03: nearest first; equal distances fall back to the smaller ID.
    const candidates = candidatesIn(known)
      .map((cluster) => ({ cluster, away: distance(cluster.position, robot.position) }))
      .sort((a, b) => a.away - b.away || (a.cluster.id < b.cluster.id ? -1 : 1))
    // D-122: every mineral it now knows of nearby; those outside the area are known but not eligible.
    if (tracingSurveys()) reportSurvey({ robot: robot.id, job: 'ore', chosen: candidates[0]?.cluster.position ?? null,
      candidates: resourceClusters.filter(c => known.has(c.id) && c.category === 'mineral' && !done.has(c.id))
        .map(c => ({ point: c.position, score: inArea(c) ? -distance(c.position, robot.position) : null })) })
    if (candidates.length === 0) {
      if (carrying && depot) return haul()
      stop(robot, 'no-targets')
      return robot
    }
    robot.targetId = candidates[0].cluster.id
    robot.phase = 'moving'
    robot.phaseTicks = 0
    robot.stall = 0
    return robot
  }

  if (robot.phase === 'collecting') {
    robot.phaseTicks += 1
    if (robot.phaseTicks >= miner.collectTicks) {
      // D-114: one site done: what it gave goes back to the warehouse first.
      if (carrying && depot && warehouseReady(store.getState())) return haul()
      robot.phase = 'scanning'
      robot.phaseTicks = 0
    }
    return robot
  }

  if (!target && robot.phase !== 'moving') return robot
  const direction = unit(target ? target.position : area.center)

  if (robot.phase === 'moving') {
    // AUT-04: hover shell travel, shared with the Gardener (geometry.ts).
    robot.phaseTicks += 1
    if (robot.phaseTicks > miner.maxMoveTicks) {
      stop(robot, 'blocked')
      return robot
    }
    const goal = hoverGoal(world.densityAt, direction, miner.hoverHeight)
    if (distance(robot.position, goal) <= miner.arriveDistance) {
      robot.position = goal
      robot.phase = target ? 'digging' : 'scanning'
      robot.phaseTicks = 0
      robot.stall = 0
      return robot
    }
    robot.position = hoverStep(world.densityAt, robot.position, direction, miner.travelSpeed, miner.hoverHeight)
    return robot
  }

  // AUT-05: carve one bounded step toward the ore, then advance only if the new position is empty.
  // D-060: the Miner advances more slowly through hard ground, and is given the time to do it.
  const { hardness } = surfaceOf(store.getState().seed)
  const digStep = miner.digStep / hardness
  robot.phaseTicks += 1
  if (robot.phaseTicks > miner.maxDigTicks * hardness) {
    stop(robot, 'blocked')
    return robot
  }
  const next: Vec3 = [
    robot.position[0] - direction[0] * digStep,
    robot.position[1] - direction[1] * digStep,
    robot.position[2] - direction[2] * digStep,
  ]
  const edit = world.edit('dig', { x: next[0], y: next[1] + HALF, z: next[2] }, miner.digRadius, 'radial', false, stationTerrainProtection(depot))
  if (edit.changed) {
    // D-026/D-066: what the Miner removes becomes this planet's native material, which the Builder can fill with.
    store.setState({ planetRemaining: world.planetRemaining })
    // D-114: with a warehouse, the material is carried back to it after the site; before one, it is the planet's at once.
    if (warehouseReady(store.getState())) robot.hold = { ore: robot.hold?.ore ?? 0, material: (robot.hold?.material ?? 0) + unitsFor(edit.removedSamples) }
    else deposit(store, nativeMaterial(store.getState().seed), unitsFor(edit.removedSamples))
    pruneStructures(world, store)
    if (edit.removedSamples > 0) recordDig(store, next, miner.digRadius, robot.id)
    notifyGroundChanged(store, next, edit.reach, world)
    recordDisturbance(store, next, 'robot', edit.removedSamples > 0)
    crackBurrows(world, store, next)
  }
  if (isEmptyAt(world, next)) {
    robot.position = next
    robot.stall = 0
  } else {
    robot.stall += 1
    if (robot.stall >= miner.blockedTicks) {
      stop(robot, 'blocked')
      return robot
    }
  }
  // AUT-06, D-044: Mineral is the only resource.
  // D-114: likewise the ore: carried to the warehouse, not credited where it is found.
  const holding = warehouseReady(store.getState())
  const found = holding ? markExposedResources(world, store) : collectExposedResources(world, store)
  if (holding && found.length > 0) robot.hold = { ore: (robot.hold?.ore ?? 0) + found.length, material: robot.hold?.material ?? 0 }
  if (found.length > 0) {
    collected.push(...found)
    robot.collectedMinerals += found.length
    if (target && found.some(({ id }) => id === target.id)) {
      robot.targetId = null
      robot.phase = 'collecting'
      robot.phaseTicks = 0
    }
  }
  return robot
}

// AUT-11: one fixed step for every Miner, in stable array order. Returns what this step collected.
export function stepMiners(world: PlanetWorld, store: RunStore) {
  const collected: ResourceCluster[] = []
  const robots = store.getState().robots.map((robot, slot) => stepRobot(world, store, robot, collected, slot))
  store.setState({ robots })
  return collected
}
