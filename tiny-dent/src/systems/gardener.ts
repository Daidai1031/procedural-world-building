import { tuning } from '../config/tuning'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import type { Vec3 } from './geometry'
import type { WorkArea } from './miner'
import type { GardenerJob } from '../content/surfaces'
import {
  bestSite, pausePlacer, placePlacer, setPlacerArea, spawnPlacer, startPlacer, stepPlacers,
  type PlacerPhase, type PlacerSpec, type PlacerState, type PlacerStopReason,
} from './placer'

type RunStore = ReturnType<typeof createRunStore>

export type GardenerPhase = PlacerPhase
export type GardenerStopReason = PlacerStopReason
export type GardenerState = PlacerState

// AUT-14, D-057: the Gardener plants, choosing the flattest ground in its area. D-088: on fur it can shear instead.
const spec: PlacerSpec = { list: 'gardeners', prefix: 'gardener', kind: 'plant', rules: tuning.gardener }

export const spawnGardener = (seed: string, index = 0) => spawnPlacer(spec, seed, index)
export const setGardenerArea = (store: RunStore, id: string, area: WorkArea) => setPlacerArea(spec, store, id, area)
export const placeGardener = (store: RunStore, world: Pick<PlanetWorld, 'densityAt'>, id: string, center: Vec3, radius: number) =>
  placePlacer(spec, store, world, id, center, radius)
export const startGardener = (store: RunStore, id: string) => startPlacer(spec, store, id)
export const pauseGardener = (store: RunStore, id: string) => pausePlacer(spec, store, id)
export const bestGardenerSite = (world: PlanetWorld, store: RunStore, samples: number, avoid: WorkArea[]) => bestSite(spec, world, store, samples, avoid)
export const stepGardeners = (world: PlanetWorld, store: RunStore) => stepPlacers(spec, world, store)

// D-088: switching between planting and shearing on fur drops the current site and starts the new job's work from the
// beginning: a running Gardener surveys again, a stopped one waits for Start, a paused one resumes by surveying.
export function setGardenerJob(store: RunStore, job: GardenerJob) {
  store.setState((state) => state.gardenerJob === job ? {} : {
    gardenerJob: job,
    gardeners: state.gardeners.map((robot): PlacerState => {
      const fresh = { ...robot, site: null, step: 0, misses: 0, phaseTicks: 0 }
      if (robot.phase === 'stopped') return { ...fresh, phase: 'idle', stopReason: null }
      if (robot.phase === 'paused') return { ...fresh, resumePhase: 'scanning' }
      if (robot.phase === 'idle') return fresh
      return { ...fresh, phase: 'scanning' }
    }),
  })
}
