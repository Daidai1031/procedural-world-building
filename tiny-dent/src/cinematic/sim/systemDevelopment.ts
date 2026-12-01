import type { Episode } from '../model'

/** Each discovered site gets its own replayable run, staggered along the home world's clock. */
export function developmentTick(homeTick: number, index: number, start: number) {
  return Math.max(0, Math.min(18000, Math.round((homeTick - start - 180 - index * 240) * 1.3)))
}

export function developmentEpisode(seed: string): Episode {
  return {
    id: `system-development:${seed}`, title: 'Autonomous settlement', seed, wish: 'home',
    strategy: 'Four crew members develop this discovered world while the camera reveals the system.',
    length: 18000,
    actions: [{ tick: 0, kind: 'autopilot', counts: { miner: 1, gardener: 1, rigger: 1, builder: 1 } }],
  }
}
