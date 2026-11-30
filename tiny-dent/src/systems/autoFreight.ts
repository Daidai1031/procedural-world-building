import { tuning } from '../config/tuning'
import { materialIds, type MaterialId } from '../content/materials'
import type { RunState, createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import { shortestPath } from '../graph/graphCore'
import { hasPatch } from './patches'
import { logisticsOf, openRoutes, planetState, shipFrom, stationReady } from './logistics'

type Store = ReturnType<typeof createRunStore>

// Reserve local stock for outstanding habitat jobs before offering it to another planet.
export function materialDemand(state: RunState, material: MaterialId) {
  if (state.patches.length >= tuning.patches.max) return 0
  const requests = state.residents.filter(r => r.request === material && r.home && !hasPatch(state.patches, r.home, material))
  return Math.min(requests.length, tuning.patches.max - state.patches.length) * tuning.patches.cost
}

export function stepAutoFreight(store: Store) {
  const routes = openRoutes(store)
  const edges = routes.map(r => ({ id: r.id, a: r.a, b: r.b, weight: r.travelTicks }))
  const seeds = registryFor(store).list.getState().planets.map(p => p.seed).sort()
  for (const to of seeds) {
    const target = planetState(store, to)
    if (!target || !stationReady(target) || !target.depot?.warehouseBuilt) continue
    for (const material of materialIds) {
      const incoming = logisticsOf(store).getState().shipments.filter(s => s.status === 'transit' && s.to === to)
        .reduce((sum, s) => sum + s.cargo.filter(c => c.material === material).reduce((n, c) => n + c.amount, 0), 0)
      let needed = materialDemand(target, material) - target.inventory[material] - incoming
      if (needed <= 0) continue
      const sources = seeds.filter(from => from !== to).map(from => {
        const path = shortestPath(edges, from, to)
        return { from, path, ticks: path?.edges.reduce((sum, id) => sum + routes.find(r => r.id === id)!.travelTicks, 0) ?? Infinity }
      }).filter(s => s.path).sort((a, b) => a.ticks - b.ticks || a.from.localeCompare(b.from))
      for (const { from, path } of sources) {
        const source = planetState(store, from)
        if (!source?.depot?.warehouseBuilt) continue
        const surplus = source.inventory[material] - materialDemand(source, material)
        const capacity = Math.min(...path!.edges.map(id => routes.find(r => r.id === id)!.capacity))
        const amount = Math.min(needed, surplus, capacity)
        if (amount <= 0) continue
        const result = shipFrom(store, from, to, [{ material, amount }])
        if (result.ok) needed -= amount
        if (needed <= 0) break
      }
    }
  }
}
