import { create } from 'zustand'
import { tuning } from '../config/tuning'
import { PlanetWorld, hashSeed, type WorldEdits } from '../world/planet'
import type { RunState, createRunStore } from './runState'
import { emptyLogistics, type LogisticsState } from '../systems/logisticsState'
import { emptyLedger, type PoacherLedger } from '../systems/poacherLedger'

type Store = ReturnType<typeof createRunStore>

export interface PlanetEntry { seed: string; name: string }

// PLN-01: the seed is the stable planet ID; the display name is derived from it.
export function planetName(seed: string, homeSeed: string) {
  return seed === homeSeed ? 'Home site' : `KX-${100 + (hashSeed(seed) % 900)}`
}

// PLN-03/04: one registry per run store. It keeps every visited planet's edited density and a snapshot of its run state,
// so switching planets only swaps which one is visible. Funds are shared.
export class PlanetRegistry {
  readonly homeSeed: string
  private readonly known = new Set<string>()
  private readonly worlds = new Map<string, PlanetWorld>()
  private readonly snapshots = new Map<string, RunState>()
  private readonly backgroundStores = new Map<string, Store>()
  // D-067: trains and routes belong to no planet, so they are kept here and are never frozen with one.
  readonly logistics = create<LogisticsState>()(() => emptyLogistics())
  // D-113: the Star Poacher's record belongs to no planet either, and is saved with the run.
  readonly poachers = create<PoacherLedger>()(() => emptyLedger())
  readonly list = create<{ planets: PlanetEntry[] }>()(() => ({ planets: [] }))
  // D-082: the world clock. One for the whole system; every record of who did what is stamped with it.
  readonly clock = create<{ tick: number }>()(() => ({ tick: 0 }))

  constructor(homeSeed: string, private readonly activeStore?: Store) {
    this.homeSeed = homeSeed
    this.add(homeSeed)
  }

  get atCapacity() { return this.known.size >= tuning.system.maxPlanets }

  // Unvisited signal responses also occupy a slot, so later broadcasts cannot displace them.
  reserve(seed: string) {
    if (this.known.has(seed)) return true
    if (this.atCapacity) return false
    this.known.add(seed)
    return true
  }

  private add(seed: string) {
    if (!this.reserve(seed)) return false
    const { planets } = this.list.getState()
    if (!planets.some(p => p.seed === seed)) this.list.setState({ planets: [...planets, { seed, name: planetName(seed, this.homeSeed) }] })
    return true
  }

  world(seed: string) {
    if (!this.reserve(seed)) throw new RangeError('Planet limit reached')
    let world = this.worlds.get(seed)
    if (!world) { world = new PlanetWorld(seed); this.worlds.set(seed, world) }
    return world
  }
  has(seed: string) { return this.worlds.has(seed) || this.snapshots.has(seed) }
  snapshot(seed: string) {
    const active = this.activeStore?.getState()
    return active?.seed === seed ? active : this.snapshots.get(seed)
  }
  backgroundStore(seed: string) {
    const state = this.snapshots.get(seed)
    if (!state) return undefined
    let store = this.backgroundStores.get(seed)
    if (!store) {
      store = create<RunState>()(() => state)
      this.backgroundStores.set(seed, store)
      registries.set(store, this)
    }
    store.setState(state, true)
    return store
  }
  // Saving and loading a whole run: every planet this registry knows, with its edits and its frozen run state.
  exportPlanets(): { seed: string; state: RunState; edits: WorldEdits | null }[] {
    const seeds = new Set([...this.snapshots.keys(), ...this.worlds.keys()])
    const active = this.activeStore?.getState()
    if (active) seeds.add(active.seed)
    return [...seeds].map(seed => {
      const state = this.snapshot(seed)
      const world = this.worlds.get(seed)
      return state ? { seed, state, edits: world && world.edits > 0 ? world.exportEdits() : null } : null
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null)
  }
  get reserved() { return [...this.known] }
  // Only for a registry that is still empty. The caller swaps the active planet's state into the store afterwards.
  importPlanets(planets: { seed: string; state: RunState; edits: WorldEdits | null }[], known: string[]) {
    for (const seed of known) this.reserve(seed)
    for (const { seed, state, edits } of planets) {
      this.add(seed)
      if (edits) this.world(seed).importEdits(edits)
      this.snapshots.set(seed, state)
    }
  }
  save(state: RunState) { if (this.add(state.seed)) this.snapshots.set(state.seed, state) }
  discover(seed: string) { this.add(seed) }
  // Deliveries and migration can address either the visible planet or a saved one.
  patchSnapshot(seed: string, change: (state: RunState) => Partial<RunState>) {
    if (this.activeStore?.getState().seed === seed) {
      this.activeStore.setState(change(this.activeStore.getState()))
      return true
    }
    const state = this.snapshots.get(seed)
    if (!state) return false
    this.snapshots.set(seed, { ...state, ...change(state) })
    return true
  }
}

const registries = new WeakMap<Store, PlanetRegistry>()
export function registryFor(store: Store) {
  let registry = registries.get(store)
  if (!registry) { registry = new PlanetRegistry(store.getState().seed, store); registries.set(store, registry) }
  return registry
}
