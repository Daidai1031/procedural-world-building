import type { CrewKind } from '../systems/autopilot'
import type { DrifterClip } from '../render/models/drifter'
import type { PlanetWish } from './sim/planetFinder'

export type Vec3 = [number, number, number]
export type CrewCounts = Record<CrewKind, number>

/** Something the player would do, at a simulation tick. Applied just before that tick is stepped. */
export type EpisodeAction = { tick: number; kind: 'autopilot'; counts: CrewCounts }

/** D-119: one planet and one way of playing it, simulated once and shared by every shot that films it. */
export interface Episode {
  id: string
  title: string
  /** What was asked for; `seed` is the first signal seed that matched it (sim/planetFinder.ts). 'home' is the game's
   * starting planet (any seed without '/signal-'), the one a player sees first. */
  wish: PlanetWish | 'home'
  seed: string
  strategy: string
  actions: EpisodeAction[]
  /** How far the episode is simulated, in ticks (30 per second of game time). */
  length: number
}

/**
 * Who writes a channel. 'script' is the shot's GSAP timeline, built from the Inspector's values; 'keys' is the
 * Theatre.js sheet. Exactly one owner per channel, so the two never write the same property.
 */
export type Owner = 'script' | 'keys'
export const channels = ['camera', 'fov', 'sim', 'drifter', 'lighting'] as const
export type Channel = typeof channels[number]
export type OwnerTable = Record<Channel, Owner>

export const easings = ['none', 'power1.inOut', 'power2.inOut', 'power3.inOut', 'power2.out', 'power2.in', 'sine.inOut', 'expo.inOut', 'back.out(1.4)'] as const

/**
 * The Drifter in a shot. On the ground (the default), `from` and `to` are directions from the planet's centre and it
 * walks between the two ground points. In space, `from` and `to` are world positions it floats between, `face` is the
 * point its body faces at the start, and `turn` turns it toward another point: the head first, then the upper body,
 * then the whole body (`drifterTurn`).
 */
export interface DrifterScript {
  visible: boolean
  from: Vec3
  to: Vec3
  clip: DrifterClip
  ease: string
  place?: 'ground' | 'space'
  face?: Vec3
  /** `at` is the shot time the head starts to move, negative when the turn began in an earlier shot. */
  turn?: { at: number; seconds: number; toward: Vec3 } | null
  /** Seconds into the clip at the shot's first frame, so a clip carries on across a cut. */
  clipStart?: number
}

export interface CameraKey { position: Vec3; lookAt: Vec3; fov: number }

/** The values a shot's script tweens. Every channel has a from and a to, eased over the whole shot. */
export interface ShotScript {
  camera: { from: CameraKey; to: CameraKey; ease: string }
  /** Simulation ticks shown at the first and the last frame of the shot. */
  sim: { from: number; to: number; ease: string }
  drifter: DrifterScript
  lighting: { sun: number; key: number; ambient: number; exposure: number }
  /** Keep the camera's look-at on a robot or resident, by id, instead of the fixed point. */
  follow: string | null
}

export interface Shot {
  id: string
  title: string
  episode: string
  duration: number
  owners: OwnerTable
  script: ShotScript
}

export interface CinematicProject {
  order: string[]
  export: { width: number; height: number; fps: number }
}

export const defaultOwners = (): OwnerTable => ({ camera: 'script', fov: 'script', sim: 'script', drifter: 'script', lighting: 'keys' })

export function validateOwners(owners: Partial<Record<string, unknown>>): string[] {
  const problems: string[] = []
  for (const channel of channels) {
    const owner = owners[channel]
    if (owner !== 'script' && owner !== 'keys') problems.push(`${channel} has no single owner`)
  }
  for (const key of Object.keys(owners)) if (!(channels as readonly string[]).includes(key)) problems.push(`unknown channel ${key}`)
  return problems
}

/** A point `u` of the way from `a` to `b` round the origin: the direction turns evenly, the distance changes evenly. */
export function orbitBetween(a: Vec3, b: Vec3, u: number): Vec3 {
  const la = Math.hypot(...a), lb = Math.hypot(...b)
  if (la < 1e-9 || lb < 1e-9) return a.map((c, i) => c + (b[i] - c) * u) as Vec3
  const da = a.map(c => c / la), db = b.map(c => c / lb)
  const angle = Math.acos(Math.max(-1, Math.min(1, da[0] * db[0] + da[1] * db[1] + da[2] * db[2])))
  const length = la + (lb - la) * u
  if (angle < 1e-6) return da.map(c => c * length) as Vec3
  const s = Math.sin(angle), wa = Math.sin((1 - u) * angle) / s, wb = Math.sin(u * angle) / s
  return da.map((c, i) => (c * wa + db[i] * wb) * length) as Vec3
}

const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }

/**
 * How far a turn of `seconds` has got at `elapsed` seconds after it started, for the head, the upper body and the whole
 * body, each from 0 to 1. The head leads and the body follows, so attention moves before the body does.
 */
export function drifterTurn(elapsed: number, seconds: number) {
  const s = Math.max(1e-3, seconds)
  return { head: smooth(elapsed / (0.45 * s)), chest: smooth((elapsed - 0.15 * s) / (0.55 * s)), body: smooth((elapsed - 0.3 * s) / (0.7 * s)) }
}

/** The scripted camera `u` of the way through its move: it orbits the (moving) look-at point, whose own path is `lookAt`. */
export function cameraAt(from: CameraKey, to: CameraKey, u: number, lookAt: Vec3): Vec3 {
  const offset = (key: CameraKey) => key.position.map((c, i) => c - key.lookAt[i]) as Vec3
  return orbitBetween(offset(from), offset(to), u).map((c, i) => c + lookAt[i]) as Vec3
}
