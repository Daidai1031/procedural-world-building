import { tuning } from '../config/tuning'
import type { createRunStore } from '../state/runState'
import { distance, type Vec3 } from './geometry'

// D-113: the capture is a scene, and it only plays while the Drifter is around to see it. Where the Drifter stands is the
// view's to know, so the app tells the simulation here, once in a while; the simulation only asks.
type Store = ReturnType<typeof createRunStore>
const feet = new WeakMap<Store, Vec3 | null>()

/** The Drifter's feet on this planet's surface, or null when he is in orbit, in the system view, or on another planet. */
export const setWitness = (store: Store, position: Vec3 | null) => { feet.set(store, position) }

export function isWitnessed(store: Store, at: Vec3) {
  const watcher = feet.get(store)
  return !!watcher && distance(watcher, at) <= tuning.poacher.witness
}
