import { isClayKind, type ClayKind } from '../content/residentGuide'
import type { ResidentKind } from '../content/residents'
import type { PlanetRegistry } from '../state/planets'
import { clayLook } from '../render/models/clayModels'
import { hashSeed } from '../world/planet'
import { planetSpecies } from './residents'

// D-097: the planet's resident manual opens the first time a planet is landed on. "First" is per run (per registry), not per
// page load: travelling remounts the app, so the memory lives outside it.
const seen = new WeakMap<PlanetRegistry, Set<string>>()

/** The species whose manual to show on landing on `seed`, once per planet; null for a planet seen before or with no manual. */
export function guideOnLanding(registry: PlanetRegistry, seed: string): ClayKind | null {
  let planets = seen.get(registry)
  if (!planets) seen.set(registry, planets = new Set())
  if (planets.has(seed)) return null
  const kind = planetSpecies(seed)
  if (!isClayKind(kind)) return null
  planets.add(seed)
  return kind
}

/** How many of this planet's residents of `kind` have each of the three variants, drawn from the same body seed the view uses. */
export function variantsHere(seed: string, residents: readonly { id: string; species: ResidentKind }[], kind: ClayKind): [number, number, number] {
  const counts: [number, number, number] = [0, 0, 0]
  for (const resident of residents) {
    if (resident.species === kind) counts[clayLook(kind, hashSeed(`${seed}:${resident.id}:body`)).variant] += 1
  }
  return counts
}
