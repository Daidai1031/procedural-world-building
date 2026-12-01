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
  /** Play every shot in order instead of looping the selected one. */
  sequence: boolean
  view: ViewMode
  clean: boolean
  dirty: boolean
  note: string
  /** Simulation progress: tick shown versus tick asked for, and how far the episode is baked. */
  sim: { shown: number; wanted: number; baked: number; length: number }
  exporting: { frame: number; frames: number } | null
}

export const useCinematic = create<CinematicState>()(() => ({
  data: null, shotId: null, t: 0, playing: false, sequence: false, view: 'final',
  clean: new URLSearchParams(location.search).has('clean'), dirty: false, note: '',
  sim: { shown: 0, wanted: 0, baked: 0, length: 0 }, exporting: null,
}))

export const orderedShots = (data: CinematicData) => data.project.order.map(id => data.shots.find(s => s.id === id)).filter((s): s is Shot => !!s)
export const selectedShot = (state: CinematicState) => state.data?.shots.find(s => s.id === state.shotId) ?? null
export const episodeOf = (state: CinematicState, shot: Shot | null): Episode | null => (shot && state.data?.episodes.find(e => e.id === shot.episode)) ?? null

export function updateShot(id: string, change: (shot: Shot) => Shot) {
  useCinematic.setState(state => state.data ? {
    dirty: true,
    data: { ...state.data, shots: state.data.shots.map(shot => shot.id === id ? change(shot) : shot) },
  } : {})
}

export function selectShot(id: string) {
  useCinematic.setState({ shotId: id, t: 0, playing: false })
}

export const setTime = (t: number) => useCinematic.setState({ t })
