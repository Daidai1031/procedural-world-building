import { audioContext, audioOutput } from '../../audio/audioBus'
import { creatureAudio } from '../../audio/creatureAudio'
import { trackGain, trackUrl, type Track } from '../../audio/musicTracks'
import { isSoundOn, playDig, unlockSound } from '../../audio/surfaceAudio'
import type { ClayKind } from '../../content/residentGuide'
import type { SurfaceKind } from '../../content/surfaces'

/**
 * D-128: the sound of B04. Each planet has its own theme, the game's own track for its material, which swells as the planet
 * comes to the middle of the ring and gives way as it leaves; a robot's work has its own sounds, each material's dig voice
 * from the game and synthesized ones for planting, levelling and raising an antenna; and the planet's residents call now
 * and then, the kind it has, with the game's own clips.
 */
export type WorkSound = 'dig' | 'plant' | 'level' | 'antenna'

/** A theme for each material: the game's tracks (the ice one is the calmer of its two). */
const themes: Record<SurfaceKind, Track> = { rock: 'rock', metal: 'metal', plastic: 'plastic', fur: 'fur', ice: 'ice' }

type Voice = { audio: HTMLAudioElement; gain: GainNode; idle: number }

export class PlanetsAudio {
  private context: AudioContext | null = null
  private music: GainNode | null = null
  private sfx: GainNode | null = null
  private noise: AudioBuffer | null = null
  private voices: Voice[] = []
  private kinds: SurfaceKind[] = []
  /** Music's level and the effects', 0..1, under the game's own sound switch. */
  musicLevel = 0.5
  sfxLevel = 0.55
  /** How many of each sound have been asked for, and what the themes are doing: for checking without ears. */
  readonly stats = { work: { dig: 0, plant: 0, level: 0, antenna: 0 }, creature: 0, happy: 0 }
  themes() { return this.voices.map((v, i) => ({ kind: this.kinds[i], playing: !v.audio.paused, level: +v.gain.gain.value.toFixed(3) })) }

  /** Builds the sound graph. A browser starts audio only from a gesture, so call this from a key press or a click. */
  unlock() {
    unlockSound()
    if (!this.context) {
      const context = this.context = audioContext()
      this.music = context.createGain()
      this.music.gain.value = this.musicLevel
      this.music.connect(audioOutput())
      this.sfx = context.createGain()
      this.sfx.gain.value = this.sfxLevel
      this.sfx.connect(audioOutput())
      this.noise = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate)
      const samples = this.noise.getChannelData(0)
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1
    }
    void this.context.resume()
  }

  /** One theme voice for each material in the order the planets come in; made on first use. */
  private ensureVoices(kinds: SurfaceKind[]) {
    if (!this.context || this.voices.length) return
    this.kinds = kinds
    const base = import.meta.env.BASE_URL
    this.voices = kinds.map(kind => {
      const audio = new Audio(trackUrl(base, themes[kind]))
      audio.loop = true
      audio.preload = 'auto'
      const gain = this.context!.createGain()
      gain.gain.value = 0
      const track = this.context!.createGain()
      track.gain.value = trackGain(themes[kind] as Parameters<typeof trackGain>[0])
      this.context!.createMediaElementSource(audio).connect(track).connect(gain).connect(this.music!)
      return { audio, gain, idle: 0 }
    })
  }

  /**
   * How much of each planet's theme to hear, 0..1, in the order given (the materials of the planets, the first call
   * fixing it). A theme that has been silent a moment is paused, and starts again from its beginning when it comes back.
   */
  mix(kinds: SurfaceKind[], weights: number[], playing: boolean) {
    if (!this.context || this.context.state === 'closed') return
    this.ensureVoices(kinds)
    const now = this.context.currentTime
    const on = playing && isSoundOn()
    this.voices.forEach((voice, i) => {
      const target = on ? Math.max(0, Math.min(1, weights[i] ?? 0)) : 0
      // Equal-power: two themes meeting at half weight each add up to the same loudness.
      voice.gain.gain.setTargetAtTime(Math.sqrt(target), now, 0.12)
      if (target > 0.01) {
        voice.idle = 0
        if (voice.audio.paused) { voice.audio.currentTime = 0; void voice.audio.play().catch(() => { /* blocked until a gesture */ }) }
      } else if (!voice.audio.paused && (voice.idle += 1) > 90) voice.audio.pause()
    })
  }

  /** Pauses everything, for a scrub or a stop. */
  silence() { this.voices.forEach(voice => { voice.audio.pause(); voice.gain.gain.value = 0; voice.idle = 0 }) }

  /** One robot's work: how strong, 0..1. */
  work(sound: WorkSound, material: SurfaceKind, strength = 0.5) {
    if (!this.context || this.context.state !== 'running' || !isSoundOn()) return
    this.stats.work[sound] += 1
    if (sound === 'dig') { playDig(material, Math.max(0.2, strength)); return }
    const at = this.context.currentTime
    if (sound === 'plant') this.plant(at, strength)
    else if (sound === 'level') this.level(at, strength)
    else this.antenna(at, strength)
  }

  /** The planet's residents: one of the game's own calls or movements for the kind, sometimes a happy call. */
  creature(kind: ClayKind, happy = false) {
    if (!isSoundOn()) return
    this.stats.creature += 1
    if (happy) this.stats.happy += 1
    creatureAudio.preview(kind, happy ? 'happy' : undefined)
  }

  private tone(wave: OscillatorType, from: number, to: number, at: number, length: number, level: number) {
    const audio = this.context!, oscillator = audio.createOscillator(), gain = audio.createGain()
    oscillator.type = wave
    oscillator.frequency.setValueAtTime(from, at)
    oscillator.frequency.exponentialRampToValueAtTime(to, at + length)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    oscillator.connect(gain).connect(this.sfx!)
    oscillator.start(at)
    oscillator.stop(at + length + 0.02)
  }

  private hiss(type: BiquadFilterType, frequency: number, at: number, length: number, level: number) {
    const audio = this.context!, source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain()
    source.buffer = this.noise
    source.loop = true
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = 1
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    source.connect(filter).connect(gain).connect(this.sfx!)
    source.start(at, Math.random() * 0.4)
    source.stop(at + length + 0.02)
  }

  /** A small rising pluck and a leaf's rustle: something takes root. */
  private plant(at: number, strength: number) {
    const base = 480 + Math.random() * 160, level = 0.16 + 0.1 * strength
    this.tone('sine', base, base * 1.5, at, 0.14, level)
    this.tone('triangle', base * 2, base * 2.6, at + 0.05, 0.1, level * 0.5)
    this.hiss('bandpass', 3200, at, 0.09, level * 0.25)
  }

  /** A low thud and a soft drag: the ground pressed level. */
  private level(at: number, strength: number) {
    const level = 0.2 + 0.12 * strength
    this.tone('sine', 110, 55, at, 0.22, level)
    this.hiss('lowpass', 700, at + 0.02, 0.18, level * 0.5)
  }

  /** Two bright bell tones: a mast stands. */
  private antenna(at: number, strength: number) {
    const level = 0.14 + 0.08 * strength
    for (const [ratio, share, length] of [[1, 1, 0.7], [1.5, 0.6, 0.55], [2.01, 0.35, 0.4]]) this.tone('sine', 1180 * ratio, 1170 * ratio, at, length, level * share)
  }
}
