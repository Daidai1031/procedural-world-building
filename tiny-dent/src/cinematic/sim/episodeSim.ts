import { tuning } from '../../config/tuning'
import { createRunStore, type RunState } from '../../state/runState'
import { registryFor, type PlanetRegistry } from '../../state/planets'
import { startAutopilot } from '../../systems/autopilot'
import { advanceClock } from '../../systems/history'
import { stepSimulation } from '../../systems/simulation'
import { stepSurface } from '../../systems/surface'
import { forgetNavGraph } from '../../systems/traffic'
import type { PlanetWorld, WorldSimState, WorldPlaybackFrame } from '../../world/planet'
import type { Episode, EpisodeAction } from '../model'

export const TICK_RATE = tuning.miner.tickRate
/** Ticks between snapshots: one minute of game time. */
export const SNAPSHOT_EVERY = 1800

type Store = ReturnType<typeof createRunStore>

export interface Snapshot {
  tick: number
  state: RunState
  world: WorldSimState
  clock: number
  logistics: ReturnType<PlanetRegistry['logistics']['getState']>
  poachers: ReturnType<PlanetRegistry['poachers']['getState']>
}

/** Snapshots of one episode, shared by every simulator of it (the visible one and the baker). */
export class SnapshotBank {
  readonly snapshots = new Map<number, Snapshot>()
  get bakedTo() { let tick = 0; while (this.snapshots.has(tick + SNAPSHOT_EVERY)) tick += SNAPSHOT_EVERY; return tick }
  latestAtOrBefore(tick: number) {
    for (let at = Math.floor(tick / SNAPSHOT_EVERY) * SNAPSHOT_EVERY; at >= 0; at -= SNAPSHOT_EVERY) {
      const snapshot = this.snapshots.get(at)
      if (snapshot) return snapshot
    }
    return undefined
  }
}

function applyAction(store: Store, world: PlanetWorld, action: EpisodeAction) {
  if (action.kind === 'autopilot') {
    const deploy = action.deploy
    if (deploy) store.setState(state => ({
      robots: state.robots.map(robot => ({ ...robot, position: [...deploy.miner] })),
      gardeners: state.gardeners.map(robot => ({ ...robot, position: [...deploy.gardener] })),
      riggers: state.riggers.map(robot => ({ ...robot, position: [...deploy.rigger] })),
      builders: state.builders.map(robot => ({ ...robot, position: [...deploy.builder] })),
    }))
    startAutopilot(store, world, action.counts)
  }
}

/**
 * D-119: one episode's run, steppable forwards and seekable to any tick. The state at tick T is defined as the run
 * played from the nearest snapshot below T; at every snapshot tick the derived navigation graph is dropped and rebuilt,
 * so a run reached by scrubbing is the same as one played straight through, whichever way it was reached.
 */
export class EpisodeSim {
  private presenting = false
  readonly store: Store
  readonly registry: PlanetRegistry
  readonly world: PlanetWorld
  private actions: Map<number, EpisodeAction[]>

  constructor(readonly episode: Episode, readonly bank = new SnapshotBank()) {
    this.store = createRunStore(episode.seed)
    this.registry = registryFor(this.store)
    this.world = this.registry.world(episode.seed)
    this.actions = new Map()
    for (const action of episode.actions) this.actions.set(action.tick, [...(this.actions.get(action.tick) ?? []), action])
    this.atBoundary()
  }

  get tick() { return this.store.getState().simTick }
  get isPresenting() { return this.presenting }

  present(state: RunState, world: WorldPlaybackFrame, clock: number, system?: Pick<Snapshot, 'logistics' | 'poachers'>) {
    this.world.presentPlayback(world)
    this.store.setState(state, true)
    this.registry.clock.setState({ tick: clock })
    if (system) {
      this.registry.logistics.setState(system.logistics, true)
      this.registry.poachers.setState(system.poachers, true)
    }
    this.presenting = true
  }

  private capture(): Snapshot {
    return {
      tick: this.tick, state: structuredClone(this.store.getState()), world: this.world.captureSim(),
      clock: this.registry.clock.getState().tick,
      logistics: structuredClone(this.registry.logistics.getState()), poachers: structuredClone(this.registry.poachers.getState()),
    }
  }

  private restore(snapshot: Snapshot) {
    this.store.setState(structuredClone(snapshot.state), true)
    this.world.restoreSim(snapshot.world)
    this.registry.clock.setState({ tick: snapshot.clock })
    this.registry.logistics.setState(structuredClone(snapshot.logistics), true)
    this.registry.poachers.setState(structuredClone(snapshot.poachers), true)
    forgetNavGraph(this.world)
  }

  private atBoundary() {
    if (this.tick % SNAPSHOT_EVERY !== 0) return
    forgetNavGraph(this.world)
    if (!this.bank.snapshots.has(this.tick)) this.bank.snapshots.set(this.tick, this.capture())
  }

  step() {
    for (const action of this.actions.get(this.tick) ?? []) applyAction(this.store, this.world, action)
    advanceClock(this.store)
    stepSimulation(this.world, this.store)
    stepSurface(this.world, this.store, 1 / TICK_RATE)
    this.atBoundary()
  }

  /**
   * Moves to `target`. Forward within reach it steps; otherwise it restores the nearest snapshot first. Stops early when
   * `budgetMs` runs out and returns whether the target was reached, so a preview frame never stalls for long.
   */
  seek(target: number, budgetMs = Infinity) {
    target = Math.max(0, Math.min(this.episode.length, Math.round(target)))
    const snapshot = this.bank.latestAtOrBefore(target)
    if (snapshot && (this.presenting || target < this.tick || snapshot.tick > this.tick)) this.restore(snapshot)
    else if (!snapshot && target < this.tick) throw new Error('no snapshot at tick 0')
    this.presenting = false
    const started = performance.now()
    while (this.tick < target) {
      this.step()
      if (performance.now() - started > budgetMs) break
    }
    return this.tick === target
  }
}

/** Runs a headless copy of the episode forward to fill the bank. Returns the tick reached so far. */
export function bake(episode: Episode, bank: SnapshotBank, budgetMs: number, baker?: EpisodeSim) {
  const sim = baker ?? new EpisodeSim(episode, bank)
  // The baker keeps its place between calls; it only jumps when it is behind what the bank already holds.
  const from = bank.bakedTo
  if (sim.tick < from) sim.seek(from)
  const started = performance.now()
  while (sim.tick < episode.length && performance.now() - started < budgetMs) sim.step()
  return { sim, tick: sim.tick }
}
