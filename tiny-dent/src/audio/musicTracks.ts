import type { SurfaceKind } from '../content/surfaces'
import measurements from './musicLoudness.json'

export const trackPaths = {
  menu: 'menu/tranquility-base.mp3', opening: 'opening/infinite-perspective.mp3',
  space: 'shared/vaporware.mp3', rock: 'planets/rock/kitfittheme.ogg',
  metal: 'planets/metal/tetra.mp3', plastic: 'planets/plastic/curious-critters.mp3',
  fur: 'planets/fur/lazy-day.mp3', ice: 'planets/ice/kalimba-relaxation.mp3',
  icy: 'planets/ice/icy-realm.mp3',
} as const
export type Track = keyof typeof trackPaths
export type MusicScene = 'menu' | 'opening' | 'space' | SurfaceKind
export const musicTiming = { intro: 0.8, depart: 2, arrival: 2.5, travel: 4, natural: 3, duck: 0.8, recover: 2, quietMin: 15, quietMax: 45 }
export function sceneMusic(phase: string, surface: SurfaceKind, traveling = false): MusicScene {
  if (['wave', 'reveal', 'customize'].includes(phase)) return 'menu'
  if (['landing', 'welcome', 'overview'].includes(phase)) return 'opening'
  return traveling ? 'space' : surface
}
export const trackUrl = (base: string, track: Track) => `${base}audio/music/${trackPaths[track]}`
export const compensationDb = (lufs: number, peak: number) => Math.min(-23 - lufs, -2 - peak)
export const trackGain = (track: keyof typeof measurements) => 10 ** (measurements[track].gainDb / 20)
export function previewTrack(path: string) {
  if (path === 'music/reserve/exploration-theme.ogg') return 'reserve-exploration'
  if (path === 'music/reserve/forget-me-not.ogg') return 'reserve-forget'
  return (Object.keys(trackPaths) as Track[]).find(track => path === 'music/' + trackPaths[track])
}
export const nextTrack = (scene: MusicScene, previous: Track): Track => scene === 'ice' && previous === 'ice' ? 'icy' : scene
