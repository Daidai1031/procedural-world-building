import { create } from 'zustand'
import type { CinematicData } from './data'
import type { Episode, Shot } from './model'

export type ViewMode = 'final' | 'edit'

export interface CinematicState {
  data: CinematicData | null
  shotId: string | null
  /** The one playback time, in seconds from the selected shot's start. GSAP, Theatre and the simulation all read it. */
  t: number
  playing: boolean
  preparing: { done: number; total: number } | null
  /** Play the playlist in order instead of looping the selected shot. */
  sequence: boolean
  /** Shots ticked in the shot list. The playlist is these, in project order; with none ticked it is every shot. */
  picked: string[]
  view: ViewMode
  clean: boolean
  dirty: boolean
  note: string
  /** Simulation progress: tick shown versus tick asked for, and how far the episode is baked. */
  sim: { shown: number; wanted: number; baked: number; length: number }
  exporting: { frame: number; frames: number } | null
}

export const useCinematic = create<CinematicState>()(() => ({
  data: null, shotId: null, t: 0, playing: false, preparing: null, sequence: false, picked: [], view: 'final',
  clean: new URLSearchParams(location.search).has('clean'), dirty: false, note: '',
  sim: { shown: 0, wanted: 0, baked: 0, length: 0 }, exporting: null,
}))

export const orderedShots = (data: CinematicData) => data.project.order.map(id => data.shots.find(s => s.id === id)).filter((s): s is Shot => !!s)
/** The shots played in sequence and exported together: the ticked ones in project order, or every shot. */
export function playlist(state: CinematicState): Shot[] {
  if (!state.data) return []
  const all = orderedShots(state.data)
  const picked = all.filter(s => state.picked.includes(s.id))
  return picked.length ? picked : all
}

/** Starts playback. In sequence, a selected shot outside the playlist, or the end of the last one, starts from the first. */
export function play(fromStart = false) {
  const state = useCinematic.getState()
  const current = selectedShot(state)
  const atEnd = !!current && state.t >= current.duration - 1e-6
  if (state.sequence) {
    const list = playlist(state)
    const at = current ? list.findIndex(s => s.id === current.id) : -1
    if (list.length && (fromStart || at < 0 || (at === list.length - 1 && atEnd))) selectShot(list[0].id)
    else if (atEnd) setTime(0)
  } else if (fromStart || atEnd) setTime(0)
  useCinematic.setState({ playing: true, preparing: { done: 0, total: 1 } })
}

export const selectedShot = (state: CinematicState) => state.data?.shots.find(s => s.id === state.shotId) ?? null
export const episodeOf = (state: CinematicState, shot: Shot | null): Episode | null => (shot && state.data?.episodes.find(e => e.id === shot.episode)) ?? null

export function updateShot(id: string, change: (shot: Shot) => Shot) {
  useCinematic.setState(state => state.data ? {
    dirty: true,
    data: { ...state.data, shots: state.data.shots.map(shot => shot.id === id ? change(shot) : shot) },
  } : {})
}

export function selectShot(id: string) {
  useCinematic.setState({ shotId: id, t: 0, playing: false, preparing: null })
}

export const setTime = (t: number) => useCinematic.setState({ t })
