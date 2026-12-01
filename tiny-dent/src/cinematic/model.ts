import gsap from 'gsap'
import { Vector3 } from 'three'
import type { CrewKind } from '../systems/autopilot'
import type { DrifterClip, DrifterJoint, DrifterPose } from '../render/models/drifter'
import type { RobotLight, RobotRole } from '../render/models/robots'
import type { PlanetWish } from './sim/planetFinder'

export type Vec3 = [number, number, number]
export type CrewCounts = Record<CrewKind, number>

/** Something the player would do, at a simulation tick. Applied just before that tick is stepped. */
export type EpisodeAction = { tick: number; kind: 'autopilot'; counts: CrewCounts; deploy?: Record<CrewKind, Vec3> }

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

export const easings = ['none', 'smootherstep', 'power1.inOut', 'power2.inOut', 'power3.inOut', 'power2.out', 'power2.in', 'sine.inOut', 'expo.inOut', 'back.out(1.4)'] as const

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
  turn?: DrifterTurn | null
  /** Turns after `turn`, in order. Each starts from where the one before it aims, so one that has not started yet
   * changes nothing, and a shot can add a turn without breaking the pose it inherits across a cut. */
  turns?: DrifterTurn[]
  /** Seconds into the clip at the shot's first frame, so a clip carries on across a cut. */
  clipStart?: number
  /** Another clip played on some joints over the main one for a while, such as a wave of the right arm while floating. */
  gestures?: DrifterGesture[]
  /**
   * On the ground: when he walks from `from` to `to` (shot time `at`, for `seconds`; the whole shot by default). Before
   * and after it he stands and plays `clip`; while he walks the walk cycle follows the ground covered.
   */
  walk?: { at: number; seconds: number }
  /** On the ground: a hop over a gap during the walk. His feet follow the straight line between its two ends. */
  hop?: { at: number; seconds: number }
  /** On the ground: he comes down from `height` above the start over the first `seconds` of the shot and lands. */
  drop?: { seconds: number; height: number }
  /** Camera-relative composition after a continuous move from the opening world-space pose. x/y are NDC. */
  frame?: { x: number; y: number; depth: number; seconds: number; lookAt?: Vec3; hold?: boolean;
    from?: { x: number; y: number; depth: number }; depthArc?: { at: number; seconds: number; depth: number };
    minDepth?: number; uprightPitch?: number; finish?: { at: number; seconds: number; x: number; y: number; depth: number };
    wander?: { at: number; seconds: number }; faceCamera?: { at: number; seconds: number } }
  flight?: { at: number; seconds: number; approach?: { sway: number; roll: number } }
  fadeIn?: { at: number; seconds: number }
  planetOrbit?: { at: number; seconds: number; center: Vec3; anchor: Vec3; angle: number }
  avoidPlanets?: { seed: string; clearance: number; influence: number }
}

/**
 * Where a walking Drifter is at shot time `t`: `u` is how far along his path (0 to 1); `hop` and `drop` are how far
 * through a hop or a landing (null outside them); `moving` is how much of the walk cycle shows, 0 standing to 1 walking.
 */
export function groundState(d: DrifterScript, duration: number, t: number, ease: (x: number) => number) {
  const at = d.walk?.at ?? 0, seconds = Math.max(1e-3, d.walk?.seconds ?? duration)
  const k = (t - at) / seconds
  const u = ease(Math.max(0, Math.min(1, k)))
  const dt = 1 / 60
  const speed = Math.abs(ease(Math.max(0, Math.min(1, k + dt / seconds))) - ease(Math.max(0, Math.min(1, k - dt / seconds)))) / (2 * dt)
  const inside = (w?: { at: number; seconds: number }) => w && t >= w.at && t <= w.at + w.seconds ? (t - w.at) / w.seconds : null
  const drop = d.drop && t < d.drop.seconds ? Math.max(0, t) / d.drop.seconds : null
  return { u, speed, hop: inside(d.hop), drop }
}

/** `clip` starts at shot time `at` and lasts `seconds`, fading in and out; `joints` default to the right arm. */
export interface DrifterGesture { clip: DrifterClip; at: number; seconds: number; joints?: DrifterJoint[] }
export const rightArm: DrifterJoint[] = ['shoulderR', 'elbowR', 'wristR']

/** How much of a gesture shows at shot time `t`: it eases in over 0.2 s and out over the last 0.3 s. */
/**
 * An easing curve by name: GSAP's, plus 'smootherstep', the progress of the quintic camera move. A subject that should
 * keep its place in a moving frame uses it to move in step with the camera.
 */
export function easeOf(name: string): (x: number) => number {
  if (name === 'smootherstep') return x => x * x * x * (x * (6 * x - 15) + 10)
  return gsap.parseEase(name) ?? (x => x)
}

/** Where the Drifter's feet are at shot time `t` when he floats in space under the script. */
export function drifterAt(shot: Shot, t: number, ease: (x: number) => number): Vec3 {
  const d = shot.script.drifter
  const u = ease(Math.max(0, Math.min(1, (t - (d.flight?.at ?? 0)) / (d.flight?.seconds ?? shot.duration))))
  if (u === 0) return [...d.from]
  if (u === 1) return [...d.to]
  if (d.flight?.approach) {
    const camera = shot.script.camera.from
    const eye = new Vector3(...camera.position)
    const forward = new Vector3(...camera.lookAt).sub(eye).normalize()
    const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize()
    const up = new Vector3().crossVectors(right, forward)
    const from = new Vector3(...d.from).sub(eye), to = new Vector3(...d.to).sub(eye)
    const near = to.dot(forward), far = from.dot(forward)
    const depth = 1 / ((1 - u) / far + u / near)
    const phase = Math.max(0, Math.min(1, (t - d.flight.at) / d.flight.seconds))
    const across = smoothstep(Math.min(1, phase / 0.75))
    const envelope = Math.sin(Math.PI * phase) ** 2
    const x = from.dot(right) / far * (1 - across) + to.dot(right) / near * across
      + d.flight.approach.sway * Math.sin(2 * Math.PI * phase) * envelope
    const y = from.dot(up) / far * (1 - u) + to.dot(up) / near * u
      + d.flight.approach.sway * 0.6 * Math.sin(3 * Math.PI * phase) * envelope
    return eye.addScaledVector(forward, depth).addScaledVector(right, x * depth).addScaledVector(up, y * depth).toArray() as Vec3
  }
  return d.from.map((c, i) => c + (d.to[i] - c) * u) as Vec3
}

export function flightDrift(d: DrifterScript, t: number) {
  if (!d.flight?.approach) return { bank: 0, pitch: 0, facing: 1, upright: 0 }
  const u = Math.max(0, Math.min(1, (t - d.flight.at) / d.flight.seconds))
  const envelope = Math.sin(Math.PI * u) ** 2
  return { bank: d.flight.approach.roll * Math.sin(2 * Math.PI * u) * envelope,
    pitch: 0.025 * envelope, facing: smoothstep((u - 0.6) / 0.4), upright: envelope }
}

export function drifterOpacity(d: DrifterScript, t: number) {
  return d.fadeIn ? smoothstep((t - d.fadeIn.at) / d.fadeIn.seconds) : 1
}

/** 0 to 1 with zero slope at both ends. */
export const smoothstep = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }

/** A pose `w` of the way from `a` to `b`, joint by joint. */
export function mixPose(a: DrifterPose, b: DrifterPose, w: number): DrifterPose {
  const mix = (x: number[], y: number[]) => x.map((c, i) => c + (y[i] - c) * w)
  const joints = Object.fromEntries(Object.entries(a.joints).map(([k, v]) => [k, mix(v, b.joints[k as DrifterJoint])])) as DrifterPose['joints']
  return { joints, lift: mix(a.lift, b.lift) as DrifterPose['lift'], blink: a.blink + (b.blink - a.blink) * w, gaze: mix(a.gaze, b.gaze) as DrifterPose['gaze'] }
}

export function gestureWeight(gesture: DrifterGesture, t: number) {
  const k = t - gesture.at
  if (k <= 0 || k >= gesture.seconds) return 0
  return smooth(Math.min(k / 0.2, (gesture.seconds - k) / 0.3, 1))
}

/**
 * A robot filmed outside the simulation, for scenes the game never plays (A01's crew following the Drifter through
 * space). It flies from `from` to `to`, starting at shot time `at` (negative when it set off in an earlier shot) and
 * arriving `seconds` later, and hovers there with a slight bob. Only the script writes it: actors have no Theatre track,
 * so they never have two writers.
 */
export interface ActorScript {
  id: string
  role: RobotRole
  from: Vec3
  to: Vec3
  at: number
  seconds: number
  ease: string
  /** The point its front turns toward. */
  face: Vec3
  /**
   * Fly with the Drifter instead: `from` and `to` are then offsets from the Drifter's feet, and the actor is placed
   * relative to where the Drifter was `trail` seconds earlier. A small trail keeps a crew just behind him while the camera
   * follows him; straight world paths drift across the frame when the camera turns.
   */
  trail?: number
  /** A point the flight bends toward (a quadratic curve from `from` to `to`), to pass above or below someone. */
  via?: Vec3
  /** Seconds into its hover bob and its own animation at the shot's first frame, so they carry on across a cut. */
  clockStart?: number
  /** Its status light from shot time `at` on; before the first entry it is `idle`. */
  lights?: { at: number; state: RobotLight }[]
  /** A hop (up by `amount` and back) or a lean (tipping forward by `amount` radians and holding it). */
  moves?: ActorMove[]
  /** Turns its front from `face` toward another point, starting at `at`. */
  turn?: { at: number; seconds: number; toward: Vec3 }
  /** Blend into the real robot's upright surface orientation before handing it to the simulation. */
  land?: { at: number; seconds: number }
}

export function actorLanding(actor: ActorScript, t: number) {
  return actor.land ? smoothstep((t - actor.land.at) / actor.land.seconds) : 0
}

export interface ActorMove { kind: 'hop' | 'lean'; at: number; seconds: number; amount: number }

/** What an actor does at shot time `t` besides moving: lift from hops, forward lean, light, and how far it has turned. */
export function actorAction(actor: ActorScript, t: number) {
  let lift = 0, lean = 0
  for (const move of actor.moves ?? []) {
    const k = Math.max(0, Math.min(1, (t - move.at) / Math.max(1e-3, move.seconds)))
    if (move.kind === 'hop') lift += k > 0 && k < 1 ? move.amount * Math.sin(Math.PI * k) : 0
    else lean += move.amount * smooth(k)
  }
  let light: RobotLight = 'idle'
  for (const entry of actor.lights ?? []) if (t >= entry.at) light = entry.state
  const turned = actor.turn ? smooth((t - actor.turn.at) / Math.max(1e-3, actor.turn.seconds)) : 0
  return { lift, lean, light, turned }
}

/** Where an actor is at shot time `t`. `ease` is the actor's easing curve; the bob depends only on `t` and the id. */
export function actorPosition(actor: ActorScript, t: number, ease: (x: number) => number, drifterAt?: (t: number) => Vec3): Vec3 {
  const u = ease(Math.max(0, Math.min(1, (t - actor.at) / Math.max(1e-3, actor.seconds))))
  let phase = 0
  for (const c of actor.id) phase = (phase * 31 + c.charCodeAt(0)) % 997
  const bob = 0.006 * Math.sin(((t + (actor.clockStart ?? 0)) / 1.7 + phase / 997) * Math.PI * 2) * (1 - actorLanding(actor, t))
  const base: Vec3 = actor.trail !== undefined && drifterAt ? drifterAt(t - actor.trail) : [0, 0, 0]
  const along = (i: number) => actor.via
    ? (1 - u) * (1 - u) * actor.from[i] + 2 * u * (1 - u) * actor.via[i] + u * u * actor.to[i]
    : actor.from[i] + (actor.to[i] - actor.from[i]) * u
  return actor.from.map((_, i) => base[i] + along(i) + (i === 1 ? bob : 0)) as Vec3
}

export interface CameraKey { position: Vec3; lookAt: Vec3; fov: number }

/**
 * The scripted camera move. By default it runs over the whole shot. With `start` and `seconds` it runs from shot time
 * `start` for `seconds`, so one move can span a cut: `start` is negative when the move began in an earlier shot, and
 * `start + seconds` passes the shot's end when it carries on into the next one. Two shots that give the same from, to,
 * ease and timing (shifted by the first shot's duration) join with no change of position or speed.
 */
export interface CameraScript {
  from: CameraKey; to: CameraKey; ease: string; start?: number; seconds?: number
  up?: Vec3
  /**
   * The camera's speed at the two ends of its move, in units per second, for position and look-at. With it the move is a
   * cubic (Hermite) curve instead of an eased arc, so a shot can end still moving and the next one go on at the same
   * speed: the join has no stop. Without it the move eases in and out, and stops at both ends.
   */
  velocity?: { from: CameraVelocity; to: CameraVelocity }
  /**
   * With `velocity`: move the camera round `pivot` (distance, azimuth and elevation each on their own Hermite curve)
   * instead of along a curve in space, so a wide turn round the planet stays outside it. The end speeds are still given
   * in space, so a join with a plain curved move keeps its speed.
   */
  orbit?: { pivot: Vec3 }
  waypoints?: { at: number; view: CameraKey; velocity?: CameraVelocity }[]
}
export interface CameraVelocity { position: Vec3; lookAt: Vec3 }

// Quintic Hermite with zero acceleration at both ends: two moves that meet with the same speed also meet with the same
// (zero) acceleration, so the join has no jolt.
const quintic = (s: number) => {
  const s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s
  return { p0: 1 - 10 * s3 + 15 * s4 - 6 * s5, v0: s - 6 * s3 + 8 * s4 - 3 * s5, v1: -4 * s3 + 7 * s4 - 3 * s5, p1: 10 * s3 - 15 * s4 + 6 * s5 }
}
const hermite = (p0: Vec3, v0: Vec3, p1: Vec3, v1: Vec3, s: number, span: number) => {
  const h = quintic(s)
  return p0.map((c, i) => h.p0 * c + h.v0 * span * v0[i] + h.p1 * p1[i] + h.v1 * span * v1[i]) as Vec3
}

/** A point as distance, azimuth (round y, 0 along +z) and elevation from `pivot`, and a velocity as their rates. */
function toSpherical(p: Vec3, v: Vec3, pivot: Vec3) {
  const d = p.map((c, i) => c - pivot[i]), r = Math.hypot(...d)
  const az = Math.atan2(d[0], d[2]), el = Math.asin(Math.max(-1, Math.min(1, d[1] / r)))
  const flat = Math.max(1e-6, r * Math.cos(el))
  const eAz = [Math.cos(az), 0, -Math.sin(az)]
  const eEl = [-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az)]
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return { r, az, el, vr: dot(v, d) / r, vaz: dot(v, eAz) / flat, vel: dot(v, eEl) / r }
}
const scalarHermite = (p0: number, v0: number, p1: number, v1: number, s: number, span: number) => {
  const h = quintic(s)
  return h.p0 * p0 + h.v0 * span * v0 + h.p1 * p1 + h.v1 * span * v1
}
function orbitHermite(from: Vec3, v0: Vec3, to: Vec3, v1: Vec3, pivot: Vec3, s: number, span: number): Vec3 {
  const a = toSpherical(from, v0, pivot), b = toSpherical(to, v1, pivot)
  let bAz = b.az
  while (bAz - a.az > Math.PI) bAz -= 2 * Math.PI
  while (bAz - a.az < -Math.PI) bAz += 2 * Math.PI
  const r = scalarHermite(a.r, a.vr, b.r, b.vr, s, span), az = scalarHermite(a.az, a.vaz, bAz, b.vaz, s, span), el = scalarHermite(a.el, a.vel, b.el, b.vel, s, span)
  return [pivot[0] + r * Math.cos(el) * Math.sin(az), pivot[1] + r * Math.sin(el), pivot[2] + r * Math.cos(el) * Math.cos(az)]
}

/** Where the scripted camera is and looks at shot time `t`, and its lens. */
export function cameraPose(camera: CameraScript, duration: number, t: number, ease: (x: number) => number): CameraKey {
  const { from, to } = camera
  if (camera.waypoints?.length) {
    const zero: CameraVelocity = { position: [0, 0, 0], lookAt: [0, 0, 0] }
    const start = camera.start ?? 0, seconds = camera.seconds ?? duration
    const keys = [{ at: start, view: from, velocity: camera.velocity?.from }, ...camera.waypoints,
      { at: start + seconds, view: to, velocity: camera.velocity?.to }]
    const end = Math.max(1, keys.findIndex((key, i) => i > 0 && t <= key.at))
    const index = t >= keys[keys.length - 1].at ? keys.length - 1 : end
    const a = keys[index - 1], b = keys[index]
    return cameraPose({ ...camera, waypoints: undefined, from: a.view, to: b.view, start: a.at, seconds: b.at - a.at,
      velocity: camera.velocity ? { from: a.velocity ?? zero, to: b.velocity ?? zero } : undefined }, duration, t, ease)
  }
  if (camera.velocity) {
    const start = camera.start ?? 0, span = Math.max(1e-3, camera.seconds ?? duration)
    const s = Math.max(0, Math.min(1, (t - start) / span))
    return {
      position: camera.orbit
        ? orbitHermite(from.position, camera.velocity.from.position, to.position, camera.velocity.to.position, camera.orbit.pivot, s, span)
        : hermite(from.position, camera.velocity.from.position, to.position, camera.velocity.to.position, s, span),
      lookAt: hermite(from.lookAt, camera.velocity.from.lookAt, to.lookAt, camera.velocity.to.lookAt, s, span),
      fov: from.fov + (to.fov - from.fov) * s,
    }
  }
  // The eased move goes on an arc round what it looks at, not on the straight line between the two positions. With the
  // planet's centre as the look-at, a straight line between two views far apart would pass through the planet.
  const u = moveProgress(camera, duration, t, ease)
  const lookAt = from.lookAt.map((c, i) => c + (to.lookAt[i] - c) * u) as Vec3
  return { position: cameraAt(from, to, u, lookAt), lookAt, fov: from.fov + (to.fov - from.fov) * u }
}

/** How far the camera move has got at shot time `t`, from 0 to 1, after easing. */
export function moveProgress(camera: CameraScript, duration: number, t: number, ease: (x: number) => number) {
  const start = camera.start ?? 0, seconds = Math.max(1e-3, camera.seconds ?? duration)
  return ease(Math.max(0, Math.min(1, (t - start) / seconds)))
}

/** The values a shot's script tweens. Every channel has a from and a to, eased over the whole shot. */
export interface ShotScript {
  camera: CameraScript
  /** Simulation ticks shown at the first and the last frame of the shot. */
  sim: { from: number; to: number; ease: string; ramp?: { at: number; seconds: number; rate: number } }
  drifter: DrifterScript
  lighting: { sun: number; key: number; ambient: number; exposure: number }
  /** Keep the camera's look-at on a robot or resident, by id, instead of the fixed point. */
  follow: string | null
  /** Robots placed by the shot instead of the simulation. */
  actors?: ActorScript[]
  title?: { text: string; at: number; seconds: number; fade: number; mark?: 'tiny-dent'; shatter?: { at: number; seconds: number } }
  stationVisit?: boolean
  systemOverview?: { at: number; seconds: number; developmentFrom?: number }
  residentReveal?: { ids: string[]; at: number; stagger: number; rise: number; lift?: number; release?: { at: number; seconds: number } }
  residentTime?: number
}

/** A one-off emergence, sampled directly so seeking backwards replays the same rise and glance. */
export function residentReveal(script: NonNullable<ShotScript['residentReveal']>, id: string, t: number) {
  const index = script.ids.indexOf(id)
  if (index < 0) return undefined
  const weight = script.release ? 1 - smoothstep((t - script.release.at) / script.release.seconds) : 1
  if (weight <= 0) return undefined
  const elapsed = t - script.at - index * script.stagger
  const out = smoothstep(elapsed / script.rise)
  const hop = Math.max(0, Math.min(1, (elapsed - script.rise * 0.65) / 0.3))
  const glance = Math.max(0, elapsed - script.rise - 0.2)
  return { out, lift: ((script.lift ?? 0) * out + Math.sin(hop * Math.PI) * 0.045) * weight,
    yaw: Math.sin(glance * 3.8) * 0.38 * (index % 2 ? -1 : 1) * smoothstep(glance / 0.2), weight }
}

/** Integrate a smooth change of simulation speed, preserving the normal-speed arrival and the final tick. */
export function simulationTick(sim: ShotScript['sim'], duration: number, t: number) {
  const time = Math.max(0, Math.min(duration, t))
  if (!sim.ramp) return sim.from + (sim.to - sim.from) * easeOf(sim.ease)(time / duration)
  const { at, seconds, rate } = sim.ramp
  const into = Math.max(0, time - at), u = Math.min(1, into / seconds)
  const area = seconds * (u ** 3 - 0.5 * u ** 4) + Math.max(0, into - seconds)
  const fullArea = duration - at - seconds / 2
  return sim.from + rate * time + (sim.to - sim.from - rate * duration) * area / fullArea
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

export interface DrifterTurn { at: number; seconds: number; toward: Vec3 }

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * The Drifter's yaw at shot time `t`: the whole body, plus the extra twist of the upper body and of the head. `faceYaw`
 * is where the body faces before any turn; `yawTo` gives the yaw toward a point from where the Drifter is now.
 */
export function drifterYaws(faceYaw: number, turns: DrifterTurn[], t: number, yawTo: (p: Vec3) => number) {
  let aim = faceYaw, body = faceYaw, chest = 0, head = 0
  for (const turn of turns) {
    const delta = wrapAngle(yawTo(turn.toward) - aim)
    aim += delta
    const share = drifterTurn(t - turn.at, turn.seconds)
    body += delta * share.body
    chest += delta * (share.chest - share.body)
    head += delta * (share.head - share.chest)
  }
  return { body, chest: Math.max(-0.6, Math.min(0.6, chest)), head: Math.max(-1, Math.min(1, head)) }
}

/** The scripted camera `u` of the way through its move: it orbits the (moving) look-at point, whose own path is `lookAt`. */
export function cameraAt(from: CameraKey, to: CameraKey, u: number, lookAt: Vec3): Vec3 {
  const offset = (key: CameraKey) => key.position.map((c, i) => c - key.lookAt[i]) as Vec3
  return orbitBetween(offset(from), offset(to), u).map((c, i) => c + lookAt[i]) as Vec3
}
