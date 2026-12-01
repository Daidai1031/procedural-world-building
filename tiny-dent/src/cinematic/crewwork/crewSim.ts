import { tuning } from '../../config/tuning'
import { createRunStore, type RunState } from '../../state/runState'
import { registryFor, type PlanetRegistry } from '../../state/planets'
import { placeBuilder, pauseBuilder, startBuilder } from '../../systems/builder'
import { placeGardener, pauseGardener, startGardener } from '../../systems/gardener'
import { distance, sphereDirection, unit, type Vec3 } from '../../systems/geometry'
import { advanceClock } from '../../systems/history'
import { pauseRobot, placeRobot, startRobot } from '../../systems/miner'
import { pauseRigger, placeRigger, startRigger } from '../../systems/rigger'
import { siteTerms } from '../../systems/migration'
import { freePlaces, homeItWouldFind } from '../../systems/residents'
import { landCreature } from '../../systems/creatures'
import type { Resident } from '../../state/runState'
import { stepSimulation } from '../../systems/simulation'
import { groundPoint } from '../../systems/structures'
import { stepSurface } from '../../systems/surface'
import { listenSurveys, type SurveyTrace } from '../../systems/surveyTrace'
import { forgetNavGraph } from '../../systems/traffic'
import { burrowSites, type PlanetWorld, type WorldSimState } from '../../world/planet'

/**
 * D-122: the B02 sequence's run. One real planet (the home seed) and one work area; the four robots take it in turn,
 * each started with the game's own place/start calls once the one before has done its share, so every robot works the
 * ground the last one left. The run is played once ahead (the bake), which fixes when each robot starts and records
 * what each one weighed at every decision; the view then seeks it by tick, from snapshots, like Cinematic Mode's episodes.
 */
export const SEED = '1380'
export type Role = 'miner' | 'leveler' | 'gardener' | 'rigger'
export const roles: Role[] = ['miner', 'leveler', 'gardener', 'rigger']
export const robotIds: Record<Role, string> = { miner: 'miner-0', leveler: 'builder-0', gardener: 'gardener-0', rigger: 'rigger-0' }
/** Each robot's work area around the shared centre: its game default, the Miner's reaching the ore below. */
export const areaRadius: Record<Role, number> = { miner: tuning.miner.area.default, leveler: tuning.builder.area.default, gardener: 1.2, rigger: tuning.rigger.area.default }
/** A robot's share: it hands over once this is true (or it stops, or `maxTicks` pass). */
const share: Record<Role, (s: RunState) => boolean> = {
  miner: s => s.robots[0].phase === 'stopped' || (s.robots[0].collectedMinerals >= 3 && s.robots[0].phase === 'scanning'),
  leveler: s => s.builders[0].phase === 'stopped' || (s.builders[0].done >= 8 && s.builders[0].phase === 'scanning'),
  gardener: s => s.gardeners[0].phase === 'stopped' || (s.gardeners[0].placed >= 4 && s.gardeners[0].phase === 'scanning'),
  rigger: s => s.riggers[0].phase === 'stopped' || (s.riggers[0].placed >= 1 && s.riggers[0].phase === 'scanning'),
}
const maxTicks: Record<Role, number> = { miner: 1200, leveler: 1200, gardener: 700, rigger: 700 }
const SNAPSHOT_EVERY = 60
/**
 * D-125/D-126: after the robots, the run goes on for B03, one story. The Gardener plants round a free place near one
 * resident (`spot`); by the game's rule the resident, finding it clearly better, moves there; and the Gardener goes on
 * planting round its new home (`home`) while its comfort rises with the plants.
 */
const residentRules = {
  spot: { radius: 0.8, plants: 5, nearest: 1.2, farthest: 2.0 }, home: { radius: 0.8 }, alone: [2.4, 3.2],
  maxPlantTicks: 900, maxWaitTicks: 9000, settleTicks: 600, snapshotEvery: 300,
}

type Store = ReturnType<typeof createRunStore>
interface Snapshot {
  tick: number; state: RunState; world: WorldSimState; clock: number
  logistics: ReturnType<PlanetRegistry['logistics']['getState']>; poachers: ReturnType<PlanetRegistry['poachers']['getState']>
}

export interface Plan {
  center: Vec3
  /** Tick each robot is started, the tick of its first decision, and the tick it hands over. */
  start: Record<Role, number>
  decide: Record<Role, number>
  end: Record<Role, number>
  /** Every decision, by the tick it was made. */
  traces: { tick: number; role: Role; trace: SurveyTrace }[]
  /** The Leveler's finished jobs, by kind. */
  jobs: { tick: number; kind: 'fill' | 'flatten' }[]
  /**
   * D-125/D-126 (B03): the resident followed; when the Gardener starts planting by the free place (`target`, `from` its old
   * home) and has planted; when the resident sets off and arrives; and the end, its new home grown in.
   */
  resident: { id: string; land: number; start: number; planted: number; end: number; target?: Vec3; from?: Vec3; moved?: number; arrived?: number; creature?: Resident }
  length: number
}

/**
 * The work area: the ground, of 400 spread over the planet, with the most ore within the Miner's area. It is near enough
 * the warehouse that the trips to it stay in view (1.2 to 2.2 away), and no ore in it lies under the station or
 * warehouse ground, where the Miner may not dig (D-114).
 */
export function chooseCenter(world: PlanetWorld, store: Store): Vec3 {
  const { resourceClusters, depot } = store.getState()
  const minerals = resourceClusters.filter(c => c.category === 'mineral')
  const nearDepot = (p: Vec3) => !!depot && Math.min(distance(p, depot.warehouse), distance(p, depot.station)) < 1.0
  let best: Vec3 | null = null, most = -1
  for (let k = 0; k < 400; k++) {
    const ground = groundPoint(world, sphereDirection(k, 400))
    const away = depot ? distance(ground, depot.warehouse) : 0
    if (depot && (away < 1.2 || away > 2.2 || distance(ground, depot.station) < 1.2)) continue
    const inside = minerals.filter(o => distance(o.position, ground) < areaRadius.miner)
    if (inside.some(o => nearDepot(groundPoint(world, unit(o.position))))) continue
    // The most ore, and of equals the nearest the warehouse.
    const score = inside.length - away * 0.01
    if (score > most) { most = score; best = ground }
  }
  return best ?? groundPoint(world, [1, 0, 0])
}

/**
 * D-126: B03's newcomer, a Facet off the train from a nearby Facet planet. Of the game's seeded arrival spots
 * (arrivalSpot), the one nearest the work area whose nearest resident's home is `alone` away: far enough that the
 * places it first settles in have no one near, near enough that a place among others is within reach of a move.
 */
export const newcomerFrom = `${SEED}/signal-4`
export function chooseNewcomer(world: PlanetWorld, state: RunState, center: Vec3) {
  const template = state.residents.find(r => r.species === 'facet')!
  const make = (id: string): Resident => ({
    ...template, id, creatureId: id, origin: newcomerFrom, bias: 0, feeling: undefined, travelGroup: undefined,
    passport: [{ kind: 'born', planet: newcomerFrom, tick: 0 }], life: 'traveling',
  })
  // The game's own search predicts where it would settle: there it must have no one near and no plants, and within a
  // move's reach there must be a free place among others.
  let best: Resident | null = null, score = Infinity
  for (let k = 0; k < 400; k++) {
    const landed = landCreature(world, state, make(`newcomer-${k}`))
    const found = homeItWouldFind(world, state, landed)
    if (!found || found.burrowId) continue
    const there = { ...landed, home: found.home, homeValid: true }
    const terms = siteTerms(state, there, state.residents)
    if (terms.company > 0 || terms.plants > 0.05) continue
    const among = freePlaces(world, state, there).some(d => {
      const away = distance(d.home, found.home)
      return away >= residentRules.spot.nearest && away <= residentRules.spot.farthest
        && siteTerms(state, { ...there, home: d.home, burrowId: d.burrowId }, state.residents).company >= 0.5
    })
    if (!among) continue
    const away = distance(found.home, center)
    if (away < score) { score = away; best = make(landed.id) }
  }
  if (!best) throw new Error('no lonely arrival')
  return best
}

export class CrewSim {
  readonly store: Store
  readonly registry: PlanetRegistry
  readonly world: PlanetWorld
  private snapshots = new Map<number, Snapshot>()
  private building: Partial<Plan> & { traces: Plan['traces']; jobs: Plan['jobs']; role: number; placed?: number } | null = null
  plan: Plan | null = null

  constructor() {
    this.store = createRunStore(SEED)
    this.registry = registryFor(this.store)
    this.world = this.registry.world(SEED)
  }

  get tick() { return this.store.getState().simTick }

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

  /** Hands the area to `role`: the robot before it pauses where it is, and this one is placed and started. */
  private begin(role: Role, center: Vec3) {
    const { store, world } = this
    const id = robotIds[role]
    if (role === 'miner') {
      // D-123: the station and warehouse stand from the start, so the Miner hauls its ore and soil to the warehouse and
      // the Leveler fetches soil from it, as in a game past its opening. They are built off screen (another sequence).
      const depot = store.getState().depot
      if (depot) store.setState({ depot: { ...depot, stationBuilt: true, warehouseBuilt: true, progress: 0 } })
      placeRobot(store, world, id, center, areaRadius.miner); startRobot(store, id)
    }
    if (role === 'leveler') { pauseRobot(store, robotIds.miner); placeBuilder(store, world, id, center, areaRadius.leveler); startBuilder(store, id) }
    if (role === 'gardener') { pauseBuilder(store, robotIds.leveler); placeGardener(store, world, id, center, areaRadius.gardener); startGardener(store, id) }
    if (role === 'rigger') {
      pauseGardener(store, robotIds.gardener)
      placeRigger(store, world, id, center, areaRadius.rigger); startRigger(store, id)
    }
  }

  /** D-126: the Gardener, its robot work done, plants round the free place (or, with none, round the home); the Rigger rests. */
  private beginResident(id: string, target?: Vec3) {
    const { store, world } = this
    const resident = store.getState().residents.find(r => r.id === id)!
    pauseRigger(store, robotIds.rigger)
    const at = target ?? resident.home!
    placeGardener(store, world, robotIds.gardener, groundPoint(world, unit(at)), target ? residentRules.spot.radius : residentRules.home.radius)
    startGardener(store, robotIds.gardener)
  }

  private step() {
    const plan = this.plan ?? this.building
    if (plan?.center && plan.start) for (const role of roles) if (plan.start[role] === this.tick) this.begin(role, plan.center)
    // D-126: the newcomer steps off the train when the robots are done, and searches for a home like any arrival.
    if (plan?.resident?.land === this.tick && plan.resident.creature)
      this.store.setState(state => ({ residents: [...state.residents, landCreature(this.world, state, plan.resident!.creature!)] }))
    if (plan?.resident?.start === this.tick) this.beginResident(plan.resident.id, plan.resident.target)
    if (plan?.resident?.planted === this.tick) pauseGardener(this.store, robotIds.gardener)
    // Moved in: the Gardener goes on planting round its new home.
    if (plan?.resident?.arrived !== undefined && plan.resident.arrived === this.tick) {
      placeGardener(this.store, this.world, robotIds.gardener, groundPoint(this.world, unit(plan.resident.target!)), residentRules.home.radius)
      startGardener(this.store, robotIds.gardener)
    }
    advanceClock(this.store)
    stepSimulation(this.world, this.store)
    stepSurface(this.world, this.store, 1 / tuning.miner.tickRate)
    // Fewer snapshots through B03's long time-lapse, where nothing digs.
    const sparse = plan?.resident && this.tick >= plan.resident.start && this.tick % residentRules.snapshotEvery !== 0
    if (this.tick % SNAPSHOT_EVERY === 0 && !sparse) {
      forgetNavGraph(this.world)
      if (!this.snapshots.has(this.tick)) this.snapshots.set(this.tick, this.capture())
    }
  }

  /**
   * Plays the run ahead for up to `budgetMs`, deciding as it goes when each robot hands over. Returns the plan once the
   * last robot has done its share, and null while there is more to play.
   */
  bake(budgetMs: number): Plan | null {
    if (this.plan) return this.plan
    if (!this.building) {
      this.snapshots.set(0, this.capture())
      // One tick first, so the depot's ground is known before the area is chosen.
      this.building = { traces: [], jobs: [], role: 0, start: { miner: 1 } as Plan['start'], decide: {} as Plan['decide'], end: {} as Plan['end'] }
      this.step()
      this.building.center = chooseCenter(this.world, this.store)
    }
    const b = this.building
    const started = performance.now()
    listenSurveys(trace => {
      const role = roles.find(r => robotIds[r] === trace.robot)
      if (role) b.traces.push({ tick: this.tick, role, trace })
    })
    try {
      while (performance.now() - started < budgetMs) {
        if (b.resident) {
          // D-126: planting by the free place, the move there, then the new home growing in.
          this.step()
          const state = this.store.getState(), r = b.resident
          if (r.start < 0) {
            // Once it has settled where it landed, alone: the story starts, and the Gardener goes to a free place among others.
            const resident = state.residents.find(x => x.id === r.id)
            if (resident?.home && (resident.state === 'hiding' || resident.state === 'peeking')) {
              r.start = this.tick
              r.from = resident.home
              b.placed = state.gardeners[0].placed
              const places = freePlaces(this.world, state, resident).filter(d => {
                const away = distance(d.home, resident.home!)
                return away >= residentRules.spot.nearest && away <= residentRules.spot.farthest
              }).map(d => ({ d, company: siteTerms(state, { ...resident, home: d.home, burrowId: d.burrowId, homeValid: true }, state.residents).company }))
                .sort((x, y) => y.company - x.company || distance(x.d.home, resident.home!) - distance(y.d.home, resident.home!))
              if (places[0]) r.target = places[0].d.home
            } else if (this.tick - r.land > residentRules.maxPlantTicks * 3) throw new Error('the newcomer never settled')
            continue
          }
          if (r.planted < 0) {
            const gardener = state.gardeners[0]
            if (gardener.placed >= b.placed! + residentRules.spot.plants || gardener.phase === 'stopped' || this.tick - r.start >= residentRules.maxPlantTicks) r.planted = this.tick
            continue
          }
          const resident = state.residents.find(x => x.id === r.id)
          if (r.moved === undefined && resident?.state === 'moving') r.moved = this.tick
          if (r.moved !== undefined && r.arrived === undefined && resident?.state !== 'moving') r.arrived = this.tick
          // Done a while after it moves in (the Gardener planting on round it), before a native in open ground takes its first
          // stroll (D-068), or if it never sets off.
          const settled = r.arrived !== undefined && this.tick - r.arrived >= residentRules.settleTicks
          if (settled || (r.moved === undefined && this.tick - r.planted >= residentRules.maxWaitTicks)) {
            r.end = this.tick
            this.plan = { center: b.center!, start: b.start!, decide: b.decide!, end: b.end!, traces: b.traces, jobs: b.jobs, resident: r, length: this.tick }
            this.building = null
            return this.plan
          }
          continue
        }
        const role = roles[b.role]
        const doneBefore = this.store.getState().builders[0].done
        const kindBefore = this.store.getState().builders[0].job?.kind
        this.step()
        const state = this.store.getState()
        if (state.builders[0].done > doneBefore && (kindBefore === 'fill' || kindBefore === 'flatten')) b.jobs.push({ tick: this.tick, kind: kindBefore })
        if (b.decide![role] === undefined) {
          const first = b.traces.find(t => t.role === role && t.tick >= b.start![role])
          if (first) b.decide![role] = first.tick
        }
        if (this.tick > b.start![role] && (share[role](state) || this.tick - b.start![role] >= maxTicks[role])) {
          b.end![role] = this.tick
          b.role += 1
          if (b.role >= roles.length) {
            // The robots are done: B03 follows a newcomer, who lands next tick.
            const creature = chooseNewcomer(this.world, state, b.center!)
            b.resident = { id: creature.id, land: this.tick, start: -1, planted: -1, end: -1, creature }
            continue
          }
          b.start![roles[b.role]] = this.tick
        }
      }
    } finally {
      listenSurveys(null)
    }
    return null
  }

  /** Moves to `target` (within the baked run), from the nearest snapshot when that is quicker or the target is behind. */
  seek(target: number, budgetMs = Infinity) {
    if (!this.plan) return false
    target = Math.max(0, Math.min(this.plan.length, Math.round(target)))
    let at = Math.floor(target / SNAPSHOT_EVERY) * SNAPSHOT_EVERY
    while (at > 0 && !this.snapshots.has(at)) at -= SNAPSHOT_EVERY
    const snapshot = this.snapshots.get(at)!
    if (target < this.tick || snapshot.tick > this.tick) this.restore(snapshot)
    const started = performance.now()
    while (this.tick < target) {
      this.step()
      if (performance.now() - started > budgetMs) break
    }
    return this.tick === target
  }
}
