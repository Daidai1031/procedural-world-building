import type { createRunStore } from '../state/runState'
import { tuning } from '../config/tuning'
import { registryFor } from '../state/planets'
import type { PlanetWorld } from '../world/planet'
import { distance, type Vec3 } from './geometry'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { pauseRobot, setWorkArea, spawnRobot, startRobot, type WorkArea } from './miner'
import { bestGardenerSite, pauseGardener, setGardenerArea, spawnGardener, startGardener } from './gardener'
import { bestRiggerSite, pauseRigger, setRiggerArea, spawnRigger, startRigger } from './rigger'
import { placerFull } from './placer'
import { measureLevel, pauseBuilder, planSectors, setBuilderArea, spawnBuilder, startBuilder } from './builder'
import { antennaCount, broadcast, visiblePlanetCount } from './signal'

type RunStore = ReturnType<typeof createRunStore>
const rules = tuning.autopilot

export type CrewKind = 'miner' | 'gardener' | 'rigger' | 'builder'
export const crewKinds: CrewKind[] = ['miner', 'gardener', 'rigger', 'builder']

// What the controller remembers about one robot between ticks.
export interface CrewProgress {
  // Times in a row that nothing was found to do; each one doubles the next rest.
  laps: number
  // Output counter at the last tick, to notice that the robot did something.
  progress: number
  restUntil: number
  // Builders: the progress counter on arrival in the current area.
  sectorStart: number
}

export interface AutopilotState {
  enabled: boolean
  counts: Record<CrewKind, number>
  autoBroadcast: boolean
  // Funds are low: Gardeners, Riggers and Builders wait while the Miners earn.
  holding: boolean
  // Stable Builder reference height measured when Autopilot starts.
  level: number | null
  // Builder areas of this round, largest deviation first; they are taken in order, then the planet is surveyed again.
  queue: WorkArea[]
  nextPlanTick: number
  lastBroadcastTick: number | null
  crew: Record<string, CrewProgress>
}

const clampCount = (n: number) => Math.max(0, Math.min(rules.maxPerKind, Math.round(n)))

// What each kind of robot needs from the controller. Everything else is shared.
const crews = {
  miner: {
    list: (state: ReturnType<RunStore['getState']>) => state.robots,
    setArea: setWorkArea, start: startRobot, pause: pauseRobot,
    holdable: false,
  },
  gardener: {
    list: (state: ReturnType<RunStore['getState']>) => state.gardeners,
    setArea: setGardenerArea, start: startGardener, pause: pauseGardener,
    holdable: true,
  },
  rigger: {
    list: (state: ReturnType<RunStore['getState']>) => state.riggers,
    setArea: setRiggerArea, start: startRigger, pause: pauseRigger,
    holdable: true,
  },
  builder: {
    list: (state: ReturnType<RunStore['getState']>) => state.builders,
    setArea: setBuilderArea, start: startBuilder, pause: pauseBuilder,
    holdable: true,
  },
} as const

type Robot = { id: string; phase: string; stopReason: string | null; position: Vec3; area: WorkArea | null; collectedMinerals?: number; placed?: number; done?: number }
const working = (phase: string) => !['idle', 'paused', 'stopped'].includes(phase)
// What each kind has produced so far: minerals mined, structures placed, terrain jobs done.
const progressOf = (kind: CrewKind, robot: Robot) => (kind === 'miner' ? robot.collectedMinerals : kind === 'builder' ? robot.done : robot.placed) as number

const fresh = (progress: number): CrewProgress => ({ laps: 0, progress, restUntil: 0, sectorStart: progress })

// Where a Miner, Gardener or Rigger should work next, chosen over the whole planet: the nearest mineral, the flattest
// sowable ground, the sowable ground farthest from the centre. Areas of the other robots of its kind are left alone,
// and so is its own when it is looking for a second job (a stopped robot has finished that one).
function pick(store: RunStore, world: PlanetWorld, kind: Exclude<CrewKind, 'builder'>, robot: Robot, skipOwn: boolean): WorkArea | null {
  const state = store.getState()
  const radius = rules[kind].radius
  const avoid = (crews[kind].list(state) as unknown as Robot[])
    .filter(other => skipOwn || other.id !== robot.id).flatMap(other => other.area ? [other.area] : [])
  if (kind === 'miner') {
    // The planet is small next to a work area, so a Miner only keeps clear of the spot another Miner works.
    const apart = avoid.map(area => ({ center: area.center, radius: rules.minerApart }))
    const done = new Set(state.collectedIds)
    let best: { center: Vec3; away: number } | null = null
    for (const { category, id, position } of state.resourceClusters) {
      if (category !== 'mineral' || done.has(id) || apart.some(area => distance(position, area.center) <= area.radius)) continue
      const away = distance(position, robot.position)
      if (!best || away < best.away) best = { center: position, away }
    }
    return best && { center: best.center, radius }
  }
  const site = (kind === 'gardener' ? bestGardenerSite : bestRiggerSite)(world, store, rules.globalSamples, avoid)
  return site && { center: site.anchor, radius }
}

function send(store: RunStore, kind: CrewKind, id: string, area: WorkArea) {
  crews[kind].setArea(store, id, area)
  // Give every Builder area the same stable reference sample.
  if (kind === 'builder') {
    const { level } = store.getState().autopilot
    store.setState((state) => ({ builders: state.builders.map((robot) => robot.id === id ? { ...robot, level } : robot) }))
  }
  crews[kind].start(store, id)
}

// D-043: give every robot its work and start it. Existing robots keep their state; extras are built at their seeded spots.
export function startAutopilot(store: RunStore, world: PlanetWorld, requested: Record<CrewKind, number>) {
  const counts = { miner: clampCount(requested.miner), gardener: clampCount(requested.gardener), rigger: clampCount(requested.rigger), builder: clampCount(requested.builder) }
  if (crewKinds.every(kind => counts[kind] === 0)) return false
  const { seed } = store.getState()
  const fit = <T extends { id: string },>(list: T[], count: number, make: (index: number) => T) => {
    let next = Math.max(-1, ...list.map(robot => Number(robot.id.split('-').at(-1)))) + 1
    return Array.from({ length: count }, (_, index) => list[index] ?? make(next++))
  }
  store.setState((state) => ({
    robots: fit(state.robots, counts.miner, (index) => spawnRobot(seed, index)),
    gardeners: fit(state.gardeners, counts.gardener, (index) => spawnGardener(seed, index)),
    riggers: fit(state.riggers, counts.rigger, (index) => spawnRigger(seed, index)),
    builders: fit(state.builders, counts.builder, (index) => spawnBuilder(seed, index)),
    loadout: { ...state.loadout, activeTool: 'auto' },
    autopilot: { ...state.autopilot, enabled: true, counts, holding: false, lastBroadcastTick: null, crew: {}, queue: [], nextPlanTick: 0,
      level: measureLevel(world, seed, { id: 'autopilot', area: { center: [0, 0, 0], radius: 2 * VOXEL_WORLD_SIZE } }) },
  }))
  const crew: Record<string, CrewProgress> = {}
  const queue: WorkArea[] = counts.builder > 0 ? planSectors(world, store, rules.planSectors, rules.builder.radius, rules.planSamples, []) : []
  for (const kind of crewKinds) {
    for (const source of crews[kind].list(store.getState())) {
      const robot = source as unknown as Robot
      crew[robot.id] = fresh(progressOf(kind, robot))
      const area = kind === 'builder' ? queue.shift() ?? robot.area : pick(store, world, kind, robot, false) ?? robot.area
      if (area) send(store, kind, robot.id, area)
    }
  }
  store.setState((state) => ({ autopilot: { ...state.autopilot, crew, queue, nextPlanTick: state.simTick + rules.replanEvery } }))
  return true
}

// Back to the human-in-the-loop Auto mode with one paused robot of each kind, as the player would have set up.
export function cancelAutopilot(store: RunStore) {
  if (!store.getState().autopilot.enabled) return
  const { seed } = store.getState()
  store.setState((state) => ({
    robots: [state.robots[0] ?? spawnRobot(seed, 0)],
    gardeners: [state.gardeners[0] ?? spawnGardener(seed, 0)],
    riggers: [state.riggers[0] ?? spawnRigger(seed, 0)],
    builders: [state.builders[0] ?? spawnBuilder(seed, 0)],
    loadout: { ...state.loadout, activeTool: 'auto' },
    autopilot: { ...state.autopilot, enabled: false, holding: false, crew: {} },
  }))
  const state = store.getState()
  const defaults = { miner: tuning.miner.area.default, gardener: tuning.gardener.area.default, rigger: tuning.rigger.area.default, builder: tuning.builder.area.default }
  for (const kind of crewKinds) {
    const [robot] = crews[kind].list(state)
    crews[kind].pause(store, robot.id)
    if (robot.area) crews[kind].setArea(store, robot.id, { ...robot.area, radius: defaults[kind] })
  }
}

export function setAutopilotCount(store: RunStore, kind: CrewKind, count: number) {
  store.setState((state) => ({ autopilot: { ...state.autopilot, counts: { ...state.autopilot.counts, [kind]: clampCount(count) } } }))
}

export function setAutoBroadcast(store: RunStore, on: boolean) {
  store.setState((state) => ({ autopilot: { ...state.autopilot, autoBroadcast: on } }))
}

// One fixed step of the controller: keep every robot busy, send idle ones to the next sector, pause the spenders when funds are low.
export function stepAutopilot(world: PlanetWorld, store: RunStore) {
  const first = store.getState()
  if (!first.autopilot.enabled) return
  const tick = first.simTick
  const capital = first.metrics.capital
  const holding = first.autopilot.holding ? capital < rules.resumeAbove : capital <= rules.holdBelow
  const crewProgress: Record<string, CrewProgress> = { ...first.autopilot.crew }
  let changed = holding !== first.autopilot.holding
  let queue = first.autopilot.queue ?? []
  let nextPlanTick = first.autopilot.nextPlanTick ?? 0

  for (const kind of crewKinds) {
    crews[kind].list(first).forEach((source) => {
      const robot = source as unknown as Robot
      const known = crewProgress[robot.id] ?? fresh(progressOf(kind, robot))
      const mine = { ...known }
      const progress = progressOf(kind, robot)
      if (progress > mine.progress) { mine.progress = progress; mine.laps = 0 }
      if (mine.laps !== known.laps || mine.progress !== known.progress || !crewProgress[robot.id]) { crewProgress[robot.id] = mine; changed = true }

      if (crews[kind].holdable && holding) {
        if (working(robot.phase)) crews[kind].pause(store, robot.id)
        return
      }
      if (robot.phase === 'paused' || robot.phase === 'idle') {
        crews[kind].start(store, robot.id)
        return
      }
      if (kind === 'builder') {
        // A Builder leaves its area when the job budget is spent or the ground there is done, then takes the next
        // area of the round. When the round is used up the planet is surveyed again. It never retires.
        const spent = working(robot.phase) && progress - mine.sectorStart >= rules.builderJobsPerSector
        if (robot.phase !== 'stopped' && !spent) return
        if (queue.length === 0 && tick >= nextPlanTick) {
          const busy = (first.builders as unknown as Robot[]).filter(other => other.id !== robot.id && working(other.phase) && other.area).map(other => other.area!.center)
          queue = planSectors(world, store, rules.planSectors, rules.builder.radius, rules.planSamples, busy)
          nextPlanTick = tick + (queue.length > 0 ? rules.replanEvery : rules.restTicks)
          changed = true
        }
        const area = queue.shift()
        if (!area) return
        mine.sectorStart = progress
        send(store, kind, robot.id, area)
        crewProgress[robot.id] = mine
        changed = true
        return
      }
      if (robot.phase !== 'stopped' || tick < mine.restUntil) return
      // A Gardener or Rigger whose structure cap is reached has nothing left to do anywhere.
      if (kind === 'gardener' && (placerFull(first, 'plant') || robot.stopReason === 'barren')) return
      if (kind === 'rigger' && placerFull(first, 'antenna')) return
      // A Miner on a planet with no mineral left has nothing to look for.
      if (kind === 'miner' && !first.resourceClusters.some(({ category, id }) => category === 'mineral' && !first.collectedIds.includes(id))) return
      const area = pick(store, world, kind, robot, kind !== 'miner' || robot.stopReason === 'blocked')
      if (area) send(store, kind, robot.id, area)
      else {
        mine.restUntil = tick + rules.restTicks * Math.min(2 ** mine.laps, rules.maxRestFactor)
        mine.laps += 1
      }
      crewProgress[robot.id] = mine
      changed = true
    })
  }

  const { autopilot, signal, simTick } = store.getState()
  const due = autopilot.autoBroadcast && !registryFor(store).atCapacity && antennaCount(store.getState()) > 0 && visiblePlanetCount(signal.broadcastCount) < tuning.signal.maxPlanets
    && (autopilot.lastBroadcastTick === null || simTick - autopilot.lastBroadcastTick >= rules.broadcastEvery)
  const sent = due && broadcast(store)
  if (changed || sent) {
    store.setState((state) => ({ autopilot: { ...state.autopilot, holding, crew: crewProgress, queue, nextPlanTick,
      lastBroadcastTick: sent ? simTick : state.autopilot.lastBroadcastTick } }))
  }
}
