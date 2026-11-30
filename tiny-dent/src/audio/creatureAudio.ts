import levels from './creatureLevels.json'
import { audioOutput } from './audioBus'
import { unlockedSoundContext, isSoundOn, getVolume } from './surfaceAudio'
import { distance, type Vec3 } from '../systems/geometry'
import type { ClayKind } from '../content/residentGuide'

type Clip = keyof typeof levels
export const calls = {
  satisfied: 'shared/cute_01.ogg', curious: 'shared/cute_02.ogg', happy: 'shared/cute_03.ogg',
  greeting: 'shared/cute_04.ogg', dissatisfied: 'shared/cute_07.ogg', sad: 'shared/cute_10.ogg',
} as const satisfies Record<string, Clip>
export type Emotion = keyof typeof calls
export const movements = {
  facet: ['facet/pebble_01.mp3', 'facet/pebble_02.wav', 'facet/pebble_03.mp3'],
  sentinel: ['sentinel/spring_01.ogg', 'sentinel/spring_05.ogg', 'sentinel/release_01.ogg', 'sentinel/release_02.ogg', 'sentinel/release_03.ogg'],
  cairn: ['cairn/keys_01.ogg', 'cairn/keys_04.ogg', 'cairn/keys_05.ogg'],
  moss: ['moss/wool_01.wav', 'moss/wool_02.wav', 'moss/wool_03.wav', 'moss/knitting_01.wav'],
  crystal: ['crystal/crystalline_01.mp3', 'crystal/crystalline_02.mp3', 'crystal/crystalline_03.mp3'],
} satisfies Record<ClayKind, Clip[]>

export function moodCall(name: string): Emotion | undefined {
  if (['happy', 'excited', 'shine'].includes(name)) return 'happy'
  if (['sad', 'lonely', 'melt'].includes(name)) return 'sad'
}

export function groundGain(range: number) {
  const t = Math.min(1, Math.max(0, (range - 0.15) / 1.85))
  return 1 - t * t * (3 - 2 * t)
}

type Voice = { position?: Vec3; expires: number; level: number; gain?: GainNode; source?: AudioBufferSourceNode }
const buffers = new Map<Clip, Promise<AudioBuffer>>()
function load(ctx: AudioContext, clip: Clip) {
  const cached = buffers.get(clip)
  if (cached) return cached
  const url = (import.meta.env?.BASE_URL ?? '/') + 'audio/sfx/creatures/' + clip
  const buffer = fetch(url, { signal: AbortSignal.timeout(10000) }).then(async response => {
    if (!response.ok) throw Error(url + ' HTTP ' + response.status)
    return ctx.decodeAudioData(await response.arrayBuffer())
  }).catch(error => { buffers.delete(clip); throw error })
  buffers.set(clip, buffer)
  return buffer
}

export class CreatureAudio {
  private voices = new Set<Voice>()
  private cooldown = new Map<string, number>()
  private next = 0
  private feet: Vec3 = [0, 0, 0]
  private ground = 0
  private active = false
  private talking = false

  world(active: boolean) {
    this.stop()
    this.active = active
    this.ground = 0
    this.talking = false
    this.cooldown.clear()
    this.next = 0
  }

  listener(feet: Vec3 | undefined, dt: number) {
    if (feet) this.feet = feet
    this.ground += ((feet ? 1 : 0) - this.ground) * (1 - Math.exp(-dt / 0.22))
    if (!this.voices.size) return
    const ctx = unlockedSoundContext()
    if (!ctx || !isSoundOn() || getVolume() === 0) { this.stop(); return }
    const volume = getVolume()
    const now = performance.now()
    for (const voice of this.voices) {
      if (!voice.source && now > voice.expires) { this.voices.delete(voice); continue }
      voice.gain?.gain.setTargetAtTime(this.spatial(voice.position) * voice.level * volume, ctx.currentTime, 0.025)
    }
  }

  private spatial(position?: Vec3) {
    return position ? (1 - this.ground) * 0.04 + this.ground * groundGain(distance(position, this.feet)) : 1
  }

  private stop() {
    for (const { source, gain } of this.voices) {
      if (!source || !gain) continue
      const now = gain.context.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setTargetAtTime(0, now, 0.006)
      source.stop(now + 0.035)
    }
    this.voices.clear()
  }

  conversation(open: boolean) {
    this.talking = open
    this.stop()
  }

  speak(emotion: Emotion, position: Vec3) {
    if (!this.active || !this.talking) return
    this.stop()
    this.play(calls[emotion], 0.20, position)
  }

  preview(kind: ClayKind, mood?: string) {
    if (this.talking || this.voices.size >= 2) return
    const emotion = mood && moodCall(mood)
    this.play(emotion ? calls[emotion] : this.variant(kind), 0.12)
  }

  signature(kind: ClayKind) {
    if (!this.active || this.talking || this.voices.size >= 2) return
    this.play(this.variant(kind), 0.045)
  }

  event(id: string, kind: ClayKind, position: Vec3, emotion?: Emotion) {
    if (!this.active || this.talking || this.voices.size >= 2 || this.spatial(position) < 0.002) return
    const now = performance.now()
    const key = id + (emotion ? ':call' : ':motion')
    if (emotion !== 'greeting' && (now < this.next || now < (this.cooldown.get(key) ?? 0))) return
    if (!this.play(emotion ? calls[emotion] : this.variant(kind), emotion === 'greeting' ? 0.25 : emotion ? 0.20 : 0.10, position)) return
    this.next = now + 900
    this.cooldown.set(key, now + (emotion ? 8000 + Math.random() * 7000 : 4000 + Math.random() * 4000))
  }

  private variant(kind: ClayKind) {
    const choices = movements[kind]
    return choices[Math.floor(Math.random() * choices.length)]
  }

  private play(clip: Clip, level: number, position?: Vec3) {
    const ctx = unlockedSoundContext()
    if (!ctx || !isSoundOn() || !getVolume()) return false
    const voice: Voice = { position, expires: performance.now() + 1000, level: level * 10 ** (levels[clip].gainDb / 20) }
    this.voices.add(voice)
    void load(ctx, clip).then(buffer => {
      if (!this.voices.has(voice)) return
      if (performance.now() > voice.expires || ctx.state !== 'running' || !isSoundOn() || !getVolume()) {
        this.voices.delete(voice)
        return
      }
      const source = voice.source = ctx.createBufferSource()
      const gain = voice.gain = ctx.createGain()
      gain.gain.value = this.spatial(position) * voice.level * getVolume()
      source.buffer = buffer
      let tail: GainNode | undefined
      if (buffer.duration > 2) {
        tail = ctx.createGain()
        tail.gain.setValueAtTime(1, ctx.currentTime + 1.2)
        tail.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5)
        source.connect(tail).connect(gain)
      } else source.connect(gain)
      gain.connect(audioOutput())
      source.onended = () => { source.disconnect(); tail?.disconnect(); gain.disconnect(); this.voices.delete(voice) }
      source.start(0, 0, Math.min(buffer.duration, 1.5))
    }).catch(error => { this.voices.delete(voice); console.warn('Creature audio unavailable:', clip, error) })
    return true
  }
}
export const creatureAudio = new CreatureAudio()
