import type { Episode } from '../model'
import { EpisodeSim, SnapshotBank, bake } from './episodeSim'

const sims = new Map<string, { sim: EpisodeSim; bank: SnapshotBank; baker?: EpisodeSim }>()
export function simFor(episode: Episode) {
  let entry = sims.get(episode.id)
  const same = entry && JSON.stringify([entry.sim.episode.seed, entry.sim.episode.length, entry.sim.episode.actions]) === JSON.stringify([episode.seed, episode.length, episode.actions])
  if (!entry || !same) {
    const bank = new SnapshotBank()
    entry = { sim: new EpisodeSim(episode, bank), bank }
    sims.set(episode.id, entry)
  }
  return entry
}

export function bakeStep(episode: Episode, budgetMs: number) {
  const entry = simFor(episode)
  if (entry.baker?.tick === episode.length) return episode.length
  entry.baker = bake(episode, entry.bank, budgetMs, entry.baker).sim
  return entry.baker.tick
}
