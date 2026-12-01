import { Vector3 } from 'three'
import { visibleRadius } from '../world/planet'
import { overviewLayout, overviewPlanets } from './systemComposition'

export interface FlightObstacle { center: Vector3; radius: number }
const systems = new Map<string, FlightObstacle[]>()
export function flightObstacles(seed: string) {
  let obstacles = systems.get(seed)
  if (!obstacles) {
    const layout = overviewLayout(seed)
    obstacles = overviewPlanets(seed).map(planet => ({ center: new Vector3(...layout.positions[planet.seed]), radius: visibleRadius(planet.seed) }))
    systems.set(seed, obstacles)
  }
  return obstacles
}

/** A smooth radial barrier bends a near miss into a rounded arc, with no frame-history dependency. */
export function avoidPlanets(point: Vector3, obstacles: FlightObstacle[], clearance: number, influence: number) {
  const result = point.clone()
  for (const obstacle of obstacles) {
    const offset = result.clone().sub(obstacle.center), distance = offset.length()
    const safe = obstacle.radius + clearance, outer = safe + influence
    if (distance >= outer) continue
    const cleared = outer - influence * Math.tanh((outer - distance) / influence)
    if (distance < 1e-8) offset.set(0, 1, 0)
    else offset.divideScalar(distance)
    result.copy(obstacle.center).addScaledVector(offset, cleared)
  }
  return result
}
