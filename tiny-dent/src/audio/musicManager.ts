import { equalPower, musicTiming, nextTrack, trackGain, trackUrl, type MusicScene, type Track } from './musicTracks'
import { audioContext, audioOutput } from './audioBus'

const volumeKey = 'tiny-dent:music-volume'
export function getMusicVolume() {
  const value = Number(localStorage.getItem(volumeKey) ?? 0.25)
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.25
}
type Voice = { track: Track; audio: HTMLAudioElement; source: MediaElementAudioSourceNode; gain: GainNode }

// Streaming keeps the 18-minute menu track out of decoded PCM memory. Only two voices exist at once.
export class MusicManager {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private duck: GainNode | null = null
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
  private fade: { from?: Voice; to: Voice; start: number; duration: number } | null = null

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

  unlock = () => {
    if (!this.context) {
      this.context = this.createContext()
      this.master = this.context.createGain()
      this.duck = this.context.createGain()
      this.duck.gain.value = this.speakers.size ? 0.4 : 1
      // 6 dB mix headroom, separate from the player's persisted volume.
      this.duck.connect(this.master).connect(this.createContext === audioContext ? audioOutput() : this.context.destination)
      this.syncVolume()
      this.timer = setInterval(() => this.tick(), 50)
    }
    void this.context.resume().then(() => {
      this.unlocked = true
      void this.pump()
    }).catch(() => { /* The next real browser gesture retries suspended audio. */ })
  }

  syncVolume = () => {
    if (!this.context || !this.master) return
    this.ramp(this.master.gain, localStorage.getItem('tiny-dent:sound') === 'off' ? 0 : getMusicVolume() * 0.5, 0.05)
  }

  dialogue() {
    const token = Symbol()
    this.speakers.add(token)
    if (this.duck) this.ramp(this.duck.gain, 0.4, musicTiming.duck)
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
      await new Promise<void>((resolve, reject) => {
        const finish = (error?: Error) => {
          clearTimeout(timeout)
          audio.removeEventListener('canplay', ready)
          audio.removeEventListener('error', errorHandler)
          this.cancelLoad = null
          error ? reject(error) : resolve()
        }
        const ready = () => finish()
        const errorHandler = () => finish(new Error(`Cannot load ${track}`))
        const timeout = setTimeout(() => finish(new Error(`Timed out loading ${track}`)), 20000)
        this.cancelLoad = () => finish(new DOMException('Superseded', 'AbortError'))
        audio.addEventListener('canplay', ready)
        audio.addEventListener('error', errorHandler)
        audio.preload = 'auto'
        audio.src = trackUrl(this.base, track)
        audio.load()
      })
      // play() must succeed before the outgoing music loses any gain.
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Playback timed out')), 10000)
        this.cancelLoad = () => { clearTimeout(timeout); reject(new DOMException('Superseded', 'AbortError')) }
        audio.play().then(resolve, reject).finally(() => clearTimeout(timeout))
      })
      this.cancelLoad = null
      if (revision !== this.revision) { this.release(voice); return }
      const duration = repeat ? musicTiming.natural : track === 'opening' ? musicTiming.depart : current?.track === 'opening' ? musicTiming.arrival : current ? musicTiming.travel : musicTiming.natural
      this.fade = { from: current, to: voice, start: this.context.currentTime, duration }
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

  private tick() {
    if (!this.context || this.context.state !== 'running') return
    if (this.fade) {
      const { from, to, start, duration } = this.fade
      const progress = Math.min(1, (this.context.currentTime - start) / duration)
      const [outgoing, incoming] = equalPower(progress)
      if (from) this.ramp(from.gain.gain, trackGain(from.track) * outgoing, 0.05)
      this.ramp(to.gain.gain, trackGain(to.track) * incoming, 0.05)
      if (progress === 1) {
        if (from) this.release(from)
        this.fade = null
        void this.pump()
      }
      return
    }
    if (this.busy) return
    const current = this.voices[0]
    if (current) {
      const remaining = current.audio.duration - current.audio.currentTime
      if (this.scene === 'menu' && remaining <= musicTiming.natural && current.track === 'menu') {
        // A second streaming instance overlaps the tail and opening; no hard HTMLAudio loop seam.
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
export function setMusicVolume(value: number) {
  localStorage.setItem(volumeKey, String(Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.25))
  music.syncVolume()
}
