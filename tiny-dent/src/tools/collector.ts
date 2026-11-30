import { sellMinerals, updateSiteIndicators } from '../systems/economy'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import type { ResourceCluster } from '../world/resourceClusters'
import { isResourceExposed } from './detector'
import { tuning } from '../config/tuning'
import { warehouseReady } from '../systems/depot'

type Store = ReturnType<typeof createRunStore>

// Ore that has just been collected is the planet's: it goes into stock and, with the flag on, is sold at once.
export function creditMinerals(store: Store, count: number) {
  if (count <= 0) return
  store.setState(state => ({ economy: { ...state.economy, mineralStock: state.economy.mineralStock + count } }))
  // D-066: with the flag off, ore stays in economy.mineralStock until it is sold on purpose.
  // D-114: once the warehouse stands, ore waits there for the company's freight (systems/depot.ts).
  if (tuning.materials.autoSellOre && !warehouseReady(store.getState())) sellMinerals(store)
  updateSiteIndicators(store)
}

// D-113: every target whose center terrain edits have exposed is marked collected. The caller decides whose it is.
export function markExposedResources(world: PlanetWorld, store: Store): ResourceCluster[] {
  const { resourceClusters, collectedIds } = store.getState()
  const done = new Set(collectedIds)
  const found = resourceClusters.filter((cluster) => !done.has(cluster.id) && isResourceExposed(world, cluster))
  if (found.length > 0) store.setState({ collectedIds: [...collectedIds, ...found.map(({ id }) => id)] })
  return found
}

// COL-01: a target is collected the moment terrain edits expose its center. Returns the newly collected ones.
export function collectExposedResources(world: PlanetWorld, store: Store): ResourceCluster[] {
  const found = markExposedResources(world, store)
  creditMinerals(store, found.length)
  return found
}
