import { planetName } from '../state/planets'
import { planetPosition, type SystemPlanet } from '../systems/system'
import { parentSeed, systemArcs, systemLayout, type Arc } from '../systems/systemView'
import { smoothstep } from './model'

/** Five working satellites and four untouched worlds in a continuous volume. */
export function overviewPlanets(seed: string): SystemPlanet[] {
  const paths = ['', '/signal-1', '/signal-2', '/signal-1/signal-1', '/signal-1/signal-2', '/signal-2/signal-1',
    '/signal-2/signal-2', '/signal-1/signal-1/signal-1', '/signal-1/signal-2/signal-1', '/signal-2/signal-1/signal-1']
  return paths.map((path, index) => {
    const id = seed + path
    return { seed: id, name: planetName(id, seed), position: planetPosition(id), parent: parentSeed(id),
      visited: index < 6, active: index === 0, remaining: 1, plants: 0, antennas: 0, robotsRunning: 0,
      residents: 0, residentsSearching: 0, stock: 0, kinds: 0, material: '', traits: '' }
  })
}

export function overviewLayout(seed: string) {
  return systemLayout(overviewPlanets(seed), seed)
}

export function overviewConnections(planets: SystemPlanet[]): Arc[] {
  return systemArcs(planets)
}

export function overviewReveal(index: number, elapsed: number) {
  const arrivals = [0.8, 1.4, 2, 2.6, 3.2, 3.8, 4.4, 5, 5.6]
  return smoothstep((elapsed - arrivals[index]) / 0.75)
}
