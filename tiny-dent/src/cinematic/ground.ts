import { tuning } from '../config/tuning'
import { smoothGround } from '../systems/depot'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import type { PlanetWorld } from '../world/planet'
import type { Vec3 } from './model'

const HALF = VOXEL_WORLD_SIZE / 2

/**
 * The ground under a direction from the planet's centre, read between the voxel samples (trilinear) and between the
 * search steps, so it changes smoothly as the direction moves. `groundPoint` takes the nearest sample, which climbs in
 * steps of about 0.05: a walking Drifter on it would bob up and down a stair.
 */
export function smoothGroundPoint(world: Pick<PlanetWorld, 'densityAt'>, direction: Vec3): Vec3 {
  const field = smoothGround(world)
  const step = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1) / 4
  const at = (r: number) => field.densityAt(direction[0] * r, direction[1] * r + HALF, direction[2] * r)
  let outer = HALF - step, outerValue = at(outer)
  for (let r = outer - step; r > 0; r -= step) {
    const value = at(r)
    if (value < 0 && outerValue >= 0) {
      const radius = r + (outer - r) * (-value / Math.max(1e-9, outerValue - value))
      return direction.map(c => c * radius) as Vec3
    }
    outer = r; outerValue = value
  }
  return [0, 0, 0]
}
