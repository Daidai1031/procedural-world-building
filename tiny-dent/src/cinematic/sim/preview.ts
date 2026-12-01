import type { RunState } from '../../state/runState'
import type { WorldPlaybackFrame } from '../../world/planet'
import { simulationTick, type Episode, type Shot } from '../model'
import { playbackEpisodes } from '../preload'
import { overviewPlanets } from '../systemComposition'
import { developmentTick } from './systemDevelopment'
import { EpisodeSim, type Snapshot } from './episodeSim'
import { bakeStep, simFor } from './cache'

interface PreviewFrame extends Pick<Snapshot, 'logistics' | 'poachers'> { tick: number; state: RunState; world: WorldPlaybackFrame; clock: number }
interface PreviewTrack { signature: string; episodeKey: string; frames: PreviewFrame[]; requests: number[]; detail: number; complete: boolean }
const tracks = new Map<string, PreviewTrack>()
const displayed = new WeakMap<EpisodeSim, PreviewFrame>()
const episodeKeys = new WeakMap<Episode, string>()
const keyOf = (episode: Episode) => {
  let key = episodeKeys.get(episode)
  if (!key) { key = JSON.stringify([episode.seed, episode.actions, episode.length]); episodeKeys.set(episode, key) }
  return key
}

export function previewFrame(episode: Episode, tick: number) {
  const track = tracks.get(episode.id)
  if (!track?.complete || track.episodeKey !== keyOf(episode) || !track.frames.length || tick < track.frames[0].tick || tick > track.frames.at(-1)!.tick) return null
  let low = 0, high = track.frames.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (track.frames[middle].tick <= tick) low = middle; else high = middle - 1
  }
  return track.frames[low]
}

export function presentPreview(sim: EpisodeSim, tick: number) {
  const frame = previewFrame(sim.episode, tick)
  if (!frame) { displayed.delete(sim); return false }
  if (displayed.get(sim) !== frame || sim.tick !== frame.tick || !sim.isPresenting) {
    sim.present(frame.state, frame.world, frame.clock, frame)
    displayed.set(sim, frame)
  }
  return true
}

/** Camera and character stay at display rate; compressed-time terrain is prepared at 12 Hz (8 Hz for distant sites). */
export function preparePreview(shots: Shot[], episodes: Episode[]) {
  const plan = playbackEpisodes(shots, episodes)
  const ids = new Set(plan.map(episode => episode.id))
  for (const id of tracks.keys()) if (!ids.has(id)) tracks.delete(id)
  const requests = new Map<string, Set<number>>()
  const add = (id: string, tick: number) => {
    let ticks = requests.get(id)
    if (!ticks) { ticks = new Set(); requests.set(id, ticks) }
    ticks.add(Math.round(tick))
  }
  for (const shot of shots) {
    const episode = episodes.find(ep => ep.id === shot.episode)
    if (!episode || shot.owners.sim !== 'script' || (shot.script.sim.to - shot.script.sim.from) / shot.duration < 120) continue
    for (let i = 0; i <= Math.ceil(shot.duration * 12); i++) {
      const t = Math.min(shot.duration, i / 12)
      add(episode.id, simulationTick(shot.script.sim, shot.duration, t))
    }
    if (shot.script.systemOverview) {
      const start = shot.script.systemOverview.developmentFrom
      if (start === undefined) continue
      const planets = overviewPlanets(episode.seed).filter(planet => !planet.active)
      for (const [index, planet] of planets.entries()) {
        if (!planet.visited) continue
        for (let i = 0; i <= Math.ceil(shot.duration * 8); i++) {
          const home = simulationTick(shot.script.sim, shot.duration, Math.min(shot.duration, i / 8))
          add(`system-development:${planet.seed}`, developmentTick(home, index, start))
        }
      }
    }
  }
  const builders = new Map<string, EpisodeSim>()
  for (const episode of plan) {
    const ticks = [...(requests.get(episode.id) ?? [])].sort((a, b) => a - b)
    if (!ticks.length) continue
    const episodeKey = keyOf(episode), signature = JSON.stringify([episodeKey, ticks])
    if (tracks.get(episode.id)?.signature === signature && tracks.get(episode.id)?.complete) continue
    tracks.set(episode.id, { signature, episodeKey, frames: [], requests: ticks, detail: episode.id.startsWith('system-development:') ? 1 : 0, complete: false })
    builders.set(episode.id, new EpisodeSim(episode, simFor(episode).bank))
  }
  return { episodes: plan, step(episode: Episode, budgetMs: number) {
    const track = tracks.get(episode.id), builder = builders.get(episode.id)
    if (!track || !requests.has(episode.id)) return bakeStep(episode, budgetMs)
    if (track.complete) return episode.length
    if (!builder) throw new Error(`Missing preview builder: ${episode.id}`)
    const tick = track.requests[track.frames.length]
    if (!builder.seek(tick, budgetMs)) return Math.min(episode.length - 1, builder.tick)
    builder.world.remeshDirty(Infinity)
    builder.world.usePlaybackDetail(track.detail)
    track.frames.push({ tick, state: structuredClone(builder.store.getState()), world: builder.world.capturePlayback(), clock: builder.registry.clock.getState().tick,
      logistics: structuredClone(builder.registry.logistics.getState()), poachers: structuredClone(builder.registry.poachers.getState()) })
    track.complete = track.frames.length === track.requests.length
    return track.complete ? episode.length : Math.min(episode.length - 1, tick)
  } }
}

export function previewStats() {
  const buffers = new Set<ArrayBufferLike>()
  let frames = 0
  for (const track of tracks.values()) for (const frame of track.frames) {
    frames++
    buffers.add(frame.world.density.buffer); buffers.add(frame.world.wear.buffer)
    for (const chunk of frame.world.chunks) {
      buffers.add(chunk.mesh.positions.buffer); buffers.add(chunk.mesh.normals.buffer); buffers.add(chunk.mesh.edits.buffer)
    }
  }
  return { frames, bufferBytes: [...buffers].reduce((sum, buffer) => sum + buffer.byteLength, 0) }
}
