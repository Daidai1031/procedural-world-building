import { tuning } from '../../config/tuning'
import type { SurfaceKind } from '../../content/surfaces'
import { planetConfig, type PlanetShape } from '../../world/planet'

export type PlanetSize = 'small' | 'medium' | 'large'
export interface PlanetWish { surface: SurfaceKind; shape: PlanetShape; size: PlanetSize }

// Thirds of the signal planets' radius range.
export function sizeOf(radius: number): PlanetSize {
  const [min, max] = tuning.planets.radius
  const at = (radius - min) / (max - min)
  return at < 1 / 3 ? 'small' : at < 2 / 3 ? 'medium' : 'large'
}

export const matchesWish = (seed: string, wish: PlanetWish) => {
  const config = planetConfig(seed)
  return config.surface === wish.surface && config.shape === wish.shape && sizeOf(config.radius) === wish.size
}

// D-119: every planet property is read from the seed in about forty places, so the cinematic tool asks for a planet by
// searching signal seeds instead of overriding the config. The first match is stable, so a stored seed stays valid.
export function findSeed(wish: PlanetWish, prefix = 'film', limit = 20000) {
  for (let n = 0; n < limit; n += 1) {
    const seed = `${prefix}/signal-${n}`
    if (matchesWish(seed, wish)) return seed
  }
  return null
}
