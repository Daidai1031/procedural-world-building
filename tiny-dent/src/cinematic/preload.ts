import type { Episode, Shot } from './model'
import { overviewPlanets } from './systemComposition'
import { developmentEpisode } from './sim/systemDevelopment'

export function playbackEpisodes(shots: Shot[], episodes: Episode[]) {
  const ids = new Set(shots.map(shot => shot.episode))
  const selected = episodes.filter(episode => ids.has(episode.id))
  return [...selected, ...selected.filter(episode => shots.some(shot => shot.episode === episode.id && shot.script.systemOverview))
    .flatMap(episode => overviewPlanets(episode.seed).filter(planet => !planet.active && planet.visited).map(planet => developmentEpisode(planet.seed)))]
}

export async function preparePlayback({ episodes, bake, frame, ready, progress, cancelled }: {
  episodes: Episode[]; bake: (episode: Episode, budgetMs: number) => number;
  frame: () => Promise<void>; ready: () => Promise<void>;
  progress: (done: number, total: number) => void; cancelled: () => boolean
}) {
  const total = episodes.reduce((sum, episode) => sum + episode.length, 0) + 1
  let completed = 0
  for (const episode of episodes) {
    let tick = 0
    while (tick < episode.length) {
      if (cancelled()) return false
      tick = bake(episode, 12)
      progress(completed + tick, total)
      await frame()
    }
    completed += episode.length
  }
  if (cancelled()) return false
  await ready()
  if (cancelled()) return false
  progress(total, total)
  return true
}
