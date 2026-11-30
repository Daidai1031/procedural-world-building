import type { createRunStore } from '../../src/state/runState'
import { registryFor } from '../../src/state/planets'
import { spaceportSpot } from '../../src/systems/trainArrival'

// Existing logistics tests control passenger bookings explicitly.
export function finishStation(store: ReturnType<typeof createRunStore>) {
  const station = spaceportSpot(registryFor(store).world(store.getState().seed), store.getState().seed)
  store.setState({ openness: 0, outward: 0, depot: {
    station, warehouse: station, stationBuilt: true, warehouseBuilt: false, progress: 0, lastPickup: 0,
  } })
}
