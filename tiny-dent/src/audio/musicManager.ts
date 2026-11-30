import { musicTiming, nextTrack, trackGain, trackUrl, type MusicScene, type Track } from './musicTracks'
import { audioContext, audioOutput } from './audioBus'

const volumeKey = 'tiny-dent:music-volume'
const defaultVolume = 0.25
const mixHeadroom = 0.5
// FFmpeg measured the first 2.96 seconds of Tranquility Base below −45 dB.
const menuStart = 2.9
export function getMusicVolume() {
  const value = Number(localStorage.getItem(volumeKey) ?? defaultVolume)
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : defaultVolume
}
type Voice = { track: Track; audio: HTMLAudioElement; source: MediaElementAudioSourceNode; gain: GainNode }

// Streaming keeps the 18-minute menu track out of decoded PCM memory. Only two voices exist at once.
export class MusicManager {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private duck: GainNode | null = null
  private previewing = false
  private voices: Voice[] = []
  private scene: MusicScene = 'menu'
  private requested: Track = 'menu'
  private revision = 0
  private busy = false
  private unlocked = false
  private cancelLoad: (() => void) | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private quietUntil = 0
  private speakers = new Set<symbol>()
  private failed = new Set<Track>()
  private fade: { end: number } | { from: Voice; to: Voice; end: number; duration: number; revision: number } | null = null

  constructor(private base: string, private createContext = audioContext, private createAudio = () => new Audio()) {}

  setScene(scene: MusicScene) {
    if (scene === this.scene) return
    this.scene = scene
    this.requested = scene
    this.quietUntil = 0
    this.revision++
    this.cancelLoad?.()
    this.failed.clear()
    void this.pump()
  }

  unlock = (gesture = false) => {
    if (!this.context) {
      this.context = this.createContext()
      this.master = this.context.createGain()
      this.duck = this.context.createGain()
      this.duck.gain.value = this.speakers.size ? 0.78 : 1
      // Reserve headroom before music meets the effects bus.
      this.duck.connect(this.master).connect(this.createContext === audioContext ? audioOutput() : this.context.destination)
      this.syncVolume()
      this.timer = setInterval(() => this.tick(), 50)
    }
    const context = this.context
    const resumed = context.resume()
    if (gesture || context.state === 'running') {
      this.unlocked = true
      void this.pump()
    } else {
      void resumed.then(() => {
        if (this.context !== context || this.unlocked) return
        this.unlocked = true
        void this.pump()
      }).catch(() => { /* A browser gesture can retry suspended audio. */ })
      return
    }
    void resumed.catch(() => { /* A browser gesture can retry suspended audio. */ })
  }

  syncVolume = () => {
    if (!this.context || !this.master) return
    this.ramp(this.master.gain, this.previewing ? 0 : musicVolumeGain(), this.previewing ? 0 : 0.05)
  }

  setPreviewing(active: boolean) {
    this.previewing = active
    this.syncVolume()
  }

  dialogue() {
    const token = Symbol()
    this.speakers.add(token)
    if (this.duck) this.ramp(this.duck.gain, 0.78, musicTiming.duck)
    return () => {
      this.speakers.delete(token)
      if (!this.speakers.size && this.duck) this.ramp(this.duck.gain, 1, musicTiming.recover)
    }
  }

  private ramp(param: AudioParam, target: number, seconds: number) {
    const now = this.context!.currentTime
    param.cancelAndHoldAtTime(now)
    param.linearRampToValueAtTime(target, now + seconds)
  }

  private release(voice: Voice) {
    voice.audio.pause()
    voice.audio.removeAttribute('src')
    voice.audio.load()
    voice.source.disconnect()
    voice.gain.disconnect()
    this.voices = this.voices.filter(item => item !== voice)
  }

  private async pump(repeat = false) {
    if (!this.unlocked || !this.context || this.busy || this.fade || Date.now() < this.quietUntil) return
    const current = this.voices[0]
    if (!repeat && current?.track === this.requested) return
    const track = this.requested
    if (this.failed.has(track)) return
    const revision = this.revision
    this.busy = true
    const audio = this.createAudio()
    const gain = this.context.createGain()
    gain.gain.value = 0
    const source = this.context.createMediaElementSource(audio)
    source.connect(gain).connect(this.duck!)
    const voice = { track, audio, source, gain }
    this.voices.push(voice)
    try {
      // Request playback within the gesture. Its promise settles once audio is ready and running.
      await new Promise<void>((resolve, reject) => {
        let settled = false
        const finish = (error?: Error) => {
          if (settled) return
          settled = true
          clearTimeout(timeout)
          audio.removeEventListener('error', errorHandler)
          this.cancelLoad = null
          error ? reject(error) : resolve()
        }
        const errorHandler = () => finish(new Error(`Cannot load ${track}`))
        const timeout = setTimeout(() => finish(new Error(`Timed out loading ${track}`)), 20000)
        this.cancelLoad = () => finish(new DOMException('Superseded', 'AbortError'))
        audio.addEventListener('error', errorHandler)
        audio.preload = 'auto'
        audio.src = trackUrl(this.base, track)
        if (track === 'menu') audio.currentTime = menuStart
        audio.play().then(() => finish(), finish)
      })
      if (revision !== this.revision) { this.release(voice); return }
      const duration = !current && this.scene === 'menu' ? musicTiming.intro : repeat ? musicTiming.natural : track === 'opening' ? musicTiming.depart : current?.track === 'opening' ? musicTiming.arrival : current ? musicTiming.travel : musicTiming.natural
      if (current && !current.audio.ended) {
        this.ramp(current.gain.gain, 0, duration / 2)
        this.fade = { from: current, to: voice, end: this.context.currentTime + duration / 2, duration, revision }
      } else {
        if (current) this.release(current)
        this.fadeIn(voice, duration)
      }
    } catch (error) {
      this.release(voice)
      if (revision === this.revision) {
        if (error instanceof DOMException && error.name === 'NotAllowedError') this.unlocked = false
        else {
          console.warn('Music unavailable; retaining the current soundtrack.', track, error)
          this.failed.add(track)
          if (!current && track !== 'space') this.requested = 'space'
        }
      }
    } finally {
      this.busy = false
      void this.pump()
    }
  }

  private fadeIn(voice: Voice, duration: number) {
    this.ramp(voice.gain.gain, trackGain(voice.track), duration)
    this.fade = { end: this.context!.currentTime + duration }
  }

  private tick() {
    if (!this.context || this.context.state !== 'running') return
    if (this.fade) {
      const fade = this.fade
      if (this.context.currentTime < fade.end) return
      this.fade = null
      if ('from' in fade) {
        if (fade.revision === this.revision) {
          this.release(fade.from)
          // Playback began at zero gain to confirm readiness. Restore the musical entrance.
          fade.to.audio.currentTime = fade.to.track === 'menu' ? menuStart : 0
          this.fadeIn(fade.to, fade.duration / 2)
          return
        }
        this.release(fade.to)
        this.ramp(fade.from.gain.gain, trackGain(fade.from.track), 0.15)
      }
      void this.pump()
      return
    }
    if (this.busy) return
    const current = this.voices[0]
    if (current) {
      const remaining = current.audio.duration - current.audio.currentTime
      if (this.scene === 'menu' && remaining <= musicTiming.natural && current.track === 'menu') {
        // Prepare the next pass while the tail is still playing.
        this.requested = 'menu'
        void this.pump(true)
        return
      }
      if (current.audio.ended) {
        this.release(current)
        this.requested = nextTrack(this.scene, current.track)
        if (this.failed.has(this.requested)) this.requested = 'space'
        if (this.scene !== 'menu' && this.scene !== 'opening') this.quietUntil = Date.now() + 1000 * (musicTiming.quietMin + Math.random() * (musicTiming.quietMax - musicTiming.quietMin))
      } else if (remaining <= musicTiming.natural && this.scene !== 'menu') {
        this.ramp(current.gain.gain, trackGain(current.track) * Math.sin(Math.max(0, remaining) / musicTiming.natural * Math.PI / 2), 0.05)
      }
    }
    void this.pump()
  }

  dispose() {
    this.revision++
    this.unlocked = false
    this.cancelLoad?.()
    if (this.timer) clearInterval(this.timer)
    for (const voice of [...this.voices]) this.release(voice)
    this.fade = null
    void this.context?.close()
    this.context = null
    this.master = null
    this.duck = null
  }
}

export const music = new MusicManager(import.meta.env?.BASE_URL ?? '/game/')
export function musicVolumeGain() {
  return localStorage.getItem('tiny-dent:sound') === 'off' ? 0 : getMusicVolume() * mixHeadroom
}
export function setMusicVolume(value: number) {
  localStorage.setItem(volumeKey, String(Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : defaultVolume))
  music.syncVolume()
}
