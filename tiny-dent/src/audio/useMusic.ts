import { useEffect } from 'react'
import { music } from './musicManager'
import { sceneMusic } from './musicTracks'
import { unlockSound } from './surfaceAudio'
import type { SurfaceKind } from '../content/surfaces'

export function useMusic(phase: string, surface: SurfaceKind, traveling: boolean) {
  useEffect(() => {
    music.setScene(sceneMusic(phase, surface, traveling))
    if (phase === 'wave') music.unlock()
  }, [phase, surface, traveling])
}
export function useDialogueMusic(active = true) {
  useEffect(() => { if (active) return music.dialogue() }, [active])
}
// Mounted above the keyed planet App so travel never destroys playback.
export function MusicLifecycle() {
  useEffect(() => {
    const unlock = () => { music.unlock(true); unlockSound() }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('click', unlock, true)
    window.addEventListener('keydown', unlock, true)
    window.addEventListener('tiny-dent:audio-settings', music.syncVolume)
    window.addEventListener('storage', music.syncVolume)
    return () => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('click', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      window.removeEventListener('tiny-dent:audio-settings', music.syncVolume)
      window.removeEventListener('storage', music.syncVolume)
      music.dispose()
    }
  }, [])
  return null
}
