import type { createRunStore } from '../state/runState'
import type { Shipment } from './logisticsState'
import { hashSeed } from '../world/planet'
import { groundRadius, surfaceBasis, type SurfaceWorld } from './exploration'
import { scale, unit, type Vec3 } from './geometry'

type Store = ReturnType<typeof createRunStore>
type Listener = (shipment: Shipment) => void
const listeners = new WeakMap<Store, Set<Listener>>()

export function onTrainArrival(store: Store, listener: Listener) {
  let set = listeners.get(store)
  if (!set) { set = new Set(); listeners.set(store, set) }
  set.add(listener)
  return () => { set.delete(listener) }
}

// Presentation receives only new passenger arrivals at the currently loaded planet.
export function announceTrainArrival(store: Store, shipment: Shipment) {
  if (shipment.to !== store.getState().seed || !shipment.passengers.length) return
  for (const listener of listeners.get(store) ?? []) listener(shipment)
}

export function spaceportSpot(world: SurfaceWorld, seed: string): Vec3 {
  const h = hashSeed(`${seed}:spaceport`)
  const angle = (h % 6283) / 1000, y = ((h >>> 12) % 1000) / 500 - 1
  const ring = Math.sqrt(1 - y * y)
  const direction: Vec3 = [Math.cos(angle) * ring, y, Math.sin(angle) * ring]
  return scale(direction, groundRadius(world, direction))
}

export const stepDownSeconds = 1.6

// Passengers share one platform, with separate lanes so a group steps down together.
export function passengerStep(world: SurfaceWorld, port: Vec3, index: number, count: number, progress: number): Vec3 {
  const { up, east, north } = surfaceBasis(unit(port))
  const t = Math.max(0, Math.min(1, progress))
  const along = (index - (count - 1) / 2) * 0.14
  const direction = up.multiplyScalar(Math.hypot(...port)).addScaledVector(east, along).addScaledVector(north, 0.1 + t * 0.28).normalize()
  const ground = groundRadius(world, direction.toArray() as Vec3)
  return direction.multiplyScalar(ground + (1 - t) * 0.12).toArray() as Vec3
}
