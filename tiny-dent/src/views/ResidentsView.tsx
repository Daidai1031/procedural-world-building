import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { creatureAudio, moodCall } from '../audio/creatureAudio'
import { useFrame, useThree } from '@react-three/fiber'
import { Matrix4, Quaternion, Vector3, type Group } from 'three'
import type { createRunStore } from '../state/runState'
import { burrowSites, hashSeed, type Burrow, type PlanetWorld } from '../world/planet'
import { disturbanceAt, plantCoverAt, stepResidents, temperamentOf, type Temperament } from '../systems/residents'
import { stepMigration } from '../systems/migration'
import { stepTraffic } from '../systems/traffic'
import { stepLogistics } from '../systems/logistics'
import { stepPoacher, stepPoacherWorld } from '../systems/poacher'
import { tuning } from '../config/tuning'
import { HALF, type Vec3 } from '../systems/geometry'
import { audiencePlaces, type VisitPose } from '../systems/fieldVisit'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import type { ResidentKind } from '../content/residents'
import { createResidentKit, createResidentModel, type ResidentModel, type ResidentPose } from '../render/models/residents'
import { clayEnvironment } from '../render/models/clayResidents'
import { isClayKind } from '../content/residentGuide'
import { onTrainArrival, passengerStep, stepDownSeconds } from '../systems/trainArrival'
import { portSpot } from '../systems/depot'
import { playTrainWhistle } from '../audio/surfaceAudio'
import { stepBurrowMotion } from './burrowMotion'

type Store = ReturnType<typeof createRunStore>
type World = Pick<PlanetWorld, 'densityAt'>
const rules = tuning.residents

// In Manual mode this runner advances residents. Auto/Autopilot advances them through stepSimulation.
export function ResidentRunner({ world, store, active }: { world: PlanetWorld; store: Store; active: boolean }) {
  const accumulator = useRef(0)
  useFrame((_, delta) => {
    if (!active) { accumulator.current = 0; return }
    const step = 1 / rules.tickRate
    accumulator.current = Math.min(accumulator.current + delta, step * 3)
    while (accumulator.current >= step) {
      accumulator.current -= step
      stepResidents(world, store)
      // D-067/D-068: Manual mode does not run stepSimulation, but trains and visitors still move.
      stepMigration(store)
      stepTraffic(world as PlanetWorld, store)
      stepPoacher(world as PlanetWorld, store)
      stepLogistics(store)
      stepPoacherWorld(store)
    }
  })
  return null
}

const up = new Vector3(), facing = new Vector3(), side = new Vector3(), target = new Vector3(), basis = new Matrix4()
const turn = new Quaternion(), localUp = new Vector3(0, 1, 0), localFront = new Vector3(0, 0, 1)
const look = rules.look
const fraction = (key: string) => (hashSeed(key) % 1000) / 1000
const ease = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}
const mix = (a: readonly number[], b: readonly number[], t: number) => target.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)

// D-055: 0 while lurking, 1 while surfaced. Each resident keeps its own rhythm, so the population never peeks in unison.
// D-059: how often and how long depend on the species. Every cycle keeps at least a second below ground, so frequent,
// long peeks never wrap around mid-rise.
/** How long a resident stays out on each peek and how often it peeks, in seconds; plants close by make both more (D-059). */
export function peekRhythm(id: string, rise: number, plantCover: number, nature: Temperament['look']) {
  const basePeriod = nature.every[0] + fraction(`${id}:peek-period`) * (nature.every[1] - nature.every[0])
  const timeOut = nature.out + plantCover * look.plants.outBonus
  const period = Math.max(timeOut + 2 * rise + 1, basePeriod * (1 - plantCover * (1 - look.plants.periodScale)))
  return { timeOut, period }
}

function exposure(id: string, time: number, rise: number, plantCover: number, nature: Temperament['look']) {
  const { timeOut, period } = peekRhythm(id, rise, plantCover, nature)
  const into = (time + fraction(`${id}:peek-phase`) * period) % period - (period - timeOut - 2 * rise)
  if (into < 0) return 0
  return ease(0, rise, into) * (1 - ease(timeOut + rise, timeOut + 2 * rise, into))
}

// Where along a burrow's tunnel (0 = mouth, 1 = pocket) the body sits `lift` above the ground. The mouth is placed
// 0.12 outside the surface (burrowSites), and the radius along the tunnel only grows toward the mouth.
function tunnelExit(burrow: Burrow, lift: number) {
  const ground = Math.hypot(...burrow.mouth) - 0.12 + lift
  let near = 0, far = 1
  for (let i = 0; i < 12; i++) {
    const mid = (near + far) / 2
    if (mix(burrow.mouth, burrow.pocket, mid).length() > ground) near = mid
    else far = mid
  }
  return near
}

// The home comes from nearest-sample density reads, so it can sit up to half a voxel off the drawn surface. Blending
// the eight surrounding samples, as the terrain mesh does along its edges, finds the ground the player actually sees.
const GRID = (tuning.grid.resolution - 1) / VOXEL_WORLD_SIZE
function blendedDensity(world: World, x: number, y: number, z: number) {
  const g = [x + HALF, y + HALF, z + HALF].map(v => Math.min(tuning.grid.resolution - 1.001, Math.max(0, v * GRID)))
  const base = g.map(Math.floor), f = g.map((v, i) => v - base[i])
  let total = 0
  for (let corner = 0; corner < 8; corner++) {
    const o = [corner & 1, (corner >> 1) & 1, (corner >> 2) & 1]
    const weight = o.reduce((w, bit, i) => w * (bit ? f[i] : 1 - f[i]), 1)
    if (weight > 0) total += weight * world.densityAt((base[0] + o[0]) / GRID - HALF, (base[1] + o[1]) / GRID, (base[2] + o[2]) / GRID - HALF)
  }
  return total
}

function drawnGround(world: World, home: readonly number[]) {
  const length = Math.hypot(home[0], home[1], home[2])
  const u = home.map(v => v / length)
  const solid = (r: number) => blendedDensity(world, u[0] * r, u[1] * r, u[2] * r) < 0
  let outside = length + 1 / GRID
  let inside = outside
  while (inside > length - 2 / GRID && !solid(inside)) inside -= 0.2 / GRID
  if (!solid(inside)) return length
  for (let i = 0; i < 8; i++) {
    const mid = (inside + outside) / 2
    if (solid(mid)) inside = mid
    else outside = mid
  }
  return (inside + outside) / 2
}

const walkFrom = new Vector3(), walkToward = new Vector3(), walkAxis = new Vector3(), walkMouth = new Vector3()

// D-083: a creature only gets anywhere on foot. A goal within `walk.near` is eased toward as before (a step, a sink into
// its own hole, the next point of a route); a farther one is reached along the ground: the direction turns toward the
// goal at walking speed and the feet are put back on the drawn ground every frame, so it never cuts through rock or air.
function walkOnGround(world: World, shownAt: Vector3, goal: Vector3, delta: number, ease: number) {
  const radius = shownAt.length()
  walkFrom.copy(shownAt).normalize()
  walkToward.copy(goal).normalize()
  const gap = walkFrom.angleTo(walkToward)
  if (gap * radius <= look.walk.near || radius < 1e-6) { shownAt.lerp(goal, ease); return }
  walkAxis.crossVectors(walkFrom, walkToward)
  // Exactly opposite: any axis at right angles will do.
  if (walkAxis.lengthSq() < 1e-10) walkAxis.set(1, 0, 0).cross(walkFrom)
  if (walkAxis.lengthSq() < 1e-10) walkAxis.set(0, 1, 0).cross(walkFrom)
  walkAxis.normalize()
  walkFrom.applyAxisAngle(walkAxis, Math.min(gap * ease, look.walk.speed * delta / radius))
  shownAt.copy(walkFrom).multiplyScalar(radius)
  shownAt.setLength(drawnGround(world, [shownAt.x, shownAt.y, shownAt.z]))
}

// Where a resident the player visits stands to talk: `talkGap` from the Drifter, on the side it comes from, on ground no
// lower than the Drifter's (not down in its own dug pit, where the rim would hide it); closer, then turned a little to
// either side, until such ground is found. Kept while the Drifter stays where it is.
const meeting = { key: '', place: new Vector3() }
function meetingPlace(world: World, visit: VisitPose, home: Vec3, id: string) {
  const key = `${id}:${visit.feet.map(axis => axis.toFixed(3)).join()}`
  if (meeting.key === key) return meeting.place
  const feet = new Vector3(...visit.feet), rise = feet.clone().normalize()
  const toward = new Vector3(...home).sub(feet)
  toward.addScaledVector(rise, -toward.dot(rise))
  if (toward.lengthSq() < 1e-8) toward.set(...visit.heading)
  toward.normalize()
  const level = feet.length() - look.talkDrop
  let first: Vector3 | null = null
  search: for (const share of [1, 0.8, 1.2, 0.65]) for (const angle of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
    const spot = toward.clone().applyAxisAngle(rise, angle).multiplyScalar(look.talkGap * share).add(feet)
    spot.setLength(drawnGround(world, [spot.x, spot.y, spot.z]))
    first ??= spot
    if (spot.length() >= level) { first = spot; break search }
  }
  meeting.key = key
  meeting.place.copy(first!)
  return meeting.place
}

// Yaw while surfaced, from -1 to 1. snap holds each side then snaps across; sweep pans; dart jumps between random
// directions about `rate / 2` times a second (the view's smoothing turns the jumps into quick turns).
function glanceAt(style: Temperament['look']['glanceStyle'], id: string, index: number, time: number, rate: number) {
  if (style === 'sweep') return Math.sin(time * rate + index * 1.9)
  if (style === 'dart') return fraction(`${id}:dart:${Math.floor(time * rate * 0.5 + index * 0.37)}`) * 2 - 1
  return Math.tanh(3 * Math.sin(time * rate + index * 1.9))
}

const pose: ResidentPose = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
const setPose = (tuck: number, shut: number, peek: number, shake: number, walk: number) => Object.assign(pose, { tuck, shut, peek, shake, walk })

// RES-08, D-055: calm residents lurk with the crown showing and now and then surface to glance around; hiding sinks
// further; disturbance nearby stops the peeks and sets the body trembling. Moving and searching stand on the surface.
// D-059: every planet's residents are its own species, each with its body (render/models/residents.ts) and character.
export function ResidentsView({ audioActive = true, world, store, visitRef, placesRef, onSurface = false, focusCreature, presentation }: {
  world: World; store: Store
  visitRef?: MutableRefObject<VisitPose | null>
  placesRef?: MutableRefObject<Map<string, Vec3>>
  audioActive?: boolean
  focusCreature?: string | null
  onSurface?: boolean
  presentation?: () => { time: number; resident: (id: string) => { out: number; lift: number; yaw: number; weight?: number } | undefined }
}) {
  const group = useRef<Group>(null)
  const seed = store(state => state.seed)
  const stepping = useRef(new Map<string, { port: Vec3; index: number; count: number; batch: { ids: string[]; elapsed: number } }>())
  useEffect(() => {
    stepping.current.clear()
    return onTrainArrival(store, shipment => {
      playTrainWhistle()
      if (!onSurface || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const port = portSpot(world as PlanetWorld, store.getState())
      const batch = { ids: shipment.passengers.map(p => p.creatureId), elapsed: 0 }
      shipment.passengers.forEach((passenger, index) => {
        stepping.current.set(passenger.creatureId, { port, index, count: shipment.passengers.length, batch })
      })
    })
  }, [store, world, seed, onSurface])
  // D-068: a planet can hold several species, so a body is chosen per resident, keyed by id and species together.
  const ids = store(state => state.residents.map(resident => `${resident.id}|${resident.species}`).join(' '))
  const gl = useThree(state => state.gl)
  const camera = useThree(state => state.camera)
  const kit = useMemo(() => createResidentKit(clayEnvironment(gl)), [gl])
  useEffect(() => () => kit.dispose(), [kit])
  // D-094: bodies are built a few per frame (see tuning.residents.look.buildMs), in list order, and added to the group
  // as they come; a resident without a body yet is not drawn. Landing on fur no longer stalls for over a second.
  const models = useRef<(ResidentModel | undefined)[]>([])
  const pending = useRef<{ index: number; id: string; species: ResidentKind }[]>([])
  const shown = useRef<Vector3[]>([])
  const inTunnel = useRef<boolean[]>([])
  const heading = useRef<Vector3[]>([])
  const glance = useRef<number[]>([])
  // D-096: the tick of the feeling each resident was last seen with, so a change plays its action once.
  const motion = useRef(new Map<string, boolean>())
  const audience = useRef(new Map<string, string>())
  const greeted = useRef(new Set<string>())
  useEffect(() => {
    creatureAudio.world(audioActive)
    motion.current.clear()
    audience.current.clear()
    greeted.current.clear()
    return () => creatureAudio.world(false)
  }, [seed, audioActive])
  const felt = useRef(new Map<string, number>())
  useEffect(() => {
    felt.current.clear()
    shown.current = []
    inTunnel.current = []
    heading.current = []
    glance.current = []
    models.current = []
    pending.current = ids ? ids.split(' ').map((key, index) => { const [id, species] = key.split('|'); return { index, id, species: species as ResidentKind } }) : []
    return () => { models.current.forEach(model => model?.dispose()); models.current = []; pending.current = [] }
  }, [seed, ids, kit])

  useFrame(({ clock }, delta) => {
    const { residents: list, habitat, seed: current, structures, poachers } = store.getState()
    const poacher = poachers?.[0]
    if (current !== seed) return
    if (pending.current.length && group.current) {
      const start = performance.now()
      do {
        const next = pending.current.shift()!
        const model = createResidentModel(next.species, hashSeed(`${seed}:${next.id}:body`), kit)
        models.current[next.index] = model
        group.current.add(model.object)
      } while (pending.current.length && performance.now() - start < look.buildMs)
    }
    const models_ = models.current
    for (const batch of new Set([...stepping.current.values()].map(step => step.batch))) {
      if (batch.ids.every(id => models_[list.findIndex(resident => resident.creatureId === id)])) {
        batch.elapsed = Math.min(stepDownSeconds, batch.elapsed + delta)
      }
    }
    const burrows = burrowSites(seed)
    const directed = presentation?.()
    const time = directed?.time ?? clock.elapsedTime
    const visit = visitRef?.current
    creatureAudio.listener(onSurface ? visit?.feet : undefined, delta)
    const crowd = new Map((visit?.shown ? audiencePlaces(list.filter(resident => !resident.onDuty).map((resident) => ({ id: resident.id, position: resident.position })), visit) : []).map((place) => [place.id, place]))
    if (placesRef) placesRef.current.clear()
    list.forEach((resident, index) => {
      const model = models_[index]
      if (!model) return
      // A new feeling plays its emotion action once; a resident first seen with one only records it.
      const was = felt.current.get(resident.id)
      const now = resident.feeling?.tick ?? -1
      if (was !== undefined && now !== was && resident.feeling) model.play?.(resident.feeling.name)
      felt.current.set(resident.id, now)
      const nature = temperamentOf(resident.species)
      const node = model.object
      const radius = rules.bodyRadius * resident.size
      // D-093: a clay resident carries its own size (0.82–1.18, drawn from its body seed as the HTML does), so the
      // simulation's size is not applied to its drawing a second time.
      const scale = nature.look.scale * (isClayKind(resident.species) ? 1 : resident.size)
      const listening = resident.creatureId === focusCreature
      const reveal = directed?.resident(resident.id)
      const settled = !!reveal || resident.state === 'peeking' || resident.state === 'hiding'
      const burrow = resident.burrowId ? burrows.find(item => item.id === resident.burrowId) : undefined
      const level = settled ? disturbanceAt(habitat, resident.home ?? resident.position) : 0
      const fear = Math.min(1, Math.max(0, (level - rules.quietLevel) / (nature.retreatLevel - rules.quietLevel)))
      const plantCover = Math.min(1, plantCoverAt(structures, resident.home ?? resident.position) * nature.look.plants)
      const naturalOut = resident.state === 'peeking' && fear === 0
        ? exposure(resident.id, time, burrow ? look.climb : look.rise, plantCover, nature.look) : 0
      const out = reveal ? naturalOut + (reveal.out - naturalOut) * (reveal.weight ?? 1) : naturalOut
      // Depths of the model origin below the ground, in model units: lurking shows the crown but keeps the eyes under
      // (a periscope's stalk eye is meant to show), hiding shuts the eyes and shows less crown, peeking clears the eyes.
      const crown = -model.top * (1 - nature.look.crown)
      const lurk = model.stalkPeek ? crown : Math.min(crown, -model.eyeTop - look.eyeCover)
      const hidden = -model.top * (1 - nature.look.crown * look.hideCrown / look.crown)
      const peek = model.stalkPeek ? lurk : Math.min(0, Math.max(lurk, look.eyeClear - model.eyeLine))
      const arrival = stepping.current.get(resident.creatureId)
      const spot = arrival ? undefined : crowd.get(resident.id)
      let goal: Vector3
      if (listening && visit) {
        goal = target.copy(meetingPlace(world, visit, resident.position, resident.creatureId))
      } else if (listening) {
        goal = target.set(...resident.position)
        goal.setLength(drawnGround(world, resident.position))
      } else if (arrival) {
        goal = target.set(...passengerStep(world, arrival.port, arrival.index, arrival.count, arrival.batch.elapsed / stepDownSeconds))
      } else if (spot && visit) {
        // The slot is a direction. Start from the Drifter's ground radius so the surface search lands on this planet.
        const rough = Math.hypot(visit.feet[0], visit.feet[1], visit.feet[2])
        goal = target.set(...spot.direction).setLength(rough)
        goal.setLength(drawnGround(world, [goal.x, goal.y, goal.z]))
      } else if (settled && burrow) {
        goal = mix(burrow.mouth, burrow.pocket, 0.82 + (tunnelExit(burrow, peek * scale) - 0.82) * out)
      } else if (settled && resident.home) {
        const depth = !reveal && resident.state === 'hiding' ? hidden : lurk + (peek - lurk) * out
        goal = target.set(...resident.home)
        goal.setLength(drawnGround(world, resident.home) + depth * scale)
      } else {
        // Routes run `surfaceLift` above the ground; the feet go on the ground.
        goal = target.set(...resident.position)
        goal.setLength(goal.length() - rules.surfaceLift)
      }
      const shownAt = shown.current[index] ??= goal.clone()
      const previous = shownAt.clone()
      const ease = Math.min(1, delta * 12)
      const mouth = burrow ? walkMouth.set(...burrow.mouth) : null
      const returning = settled && !spot && !listening
      const tunnel = inTunnel.current[index] ?? (returning || (!!mouth && shownAt.length() < mouth.length() - look.walk.near))
      if (reveal || arrival) { shownAt.copy(goal); inTunnel.current[index] = false }
      else if (mouth && settled) {
        inTunnel.current[index] = stepBurrowMotion(shownAt, goal, mouth, tunnel, returning, look.walk.near, ease,
          destination => walkOnGround(world, shownAt, destination, delta, ease))
      } else {
        inTunnel.current[index] = false
        walkOnGround(world, shownAt, goal, delta, ease)
      }
      up.copy(shownAt).normalize()
      // Face along the walk while moving and out of the tunnel while in a burrow; otherwise keep a stable heading.
      const travel = previous.sub(shownAt).negate()
      if (audioActive && isClayKind(resident.species)) {
        const id = resident.creatureId
        const moving = travel.lengthSq() > 1e-6 && (!settled || !!arrival || !!spot)
        const place: Vec3 = [shownAt.x, shownAt.y, shownAt.z]
        const mood = was !== undefined && now !== was && resident.feeling ? moodCall(resident.feeling.name) : undefined
        if (spot?.manner === 'follow' && !greeted.current.has(id) && shownAt.distanceToSquared(goal) < 0.01) {
          greeted.current.add(id)
          creatureAudio.event(id, resident.species, place, 'greeting')
        } else if (spot?.manner === 'watch' && audience.current.get(id) !== 'watch') {
          creatureAudio.event(id, resident.species, place, 'curious')
        } else if (mood) creatureAudio.event(id, resident.species, place, mood)
        else if (moving && !motion.current.get(id)) creatureAudio.event(id, resident.species, place)
        motion.current.set(id, moving)
        if (spot) audience.current.set(id, spot.manner)
        else audience.current.delete(id)
      }
      const wanted = heading.current[index] ??= new Vector3(1, 0, 0)
      // Followers walk the way he walks, from behind. They do not turn around to face him on the way there.
      // A Sentinel called on the Star Poacher faces him while it holds him.
      if (listening && visit && travel.lengthSq() > 1e-5) wanted.copy(travel).normalize()
      else if (listening && visit) {
        // Face the Drifter, turned a little toward the camera so the player sees more than a profile.
        wanted.set(...visit.feet).sub(shownAt).addScaledVector(up, -wanted.dot(up))
        const toCamera = target.copy(camera.position).sub(shownAt)
        toCamera.addScaledVector(up, -toCamera.dot(up))
        if (wanted.lengthSq() > 1e-8 && toCamera.lengthSq() > 1e-8) wanted.normalize().addScaledVector(toCamera.normalize(), tuning.poacher.stage.talkTurn)
      }
      else if (resident.onDuty && poacher && travel.lengthSq() < 1e-6) wanted.set(...poacher.position).sub(shownAt)
      else if (spot?.manner === 'follow' && visit) wanted.set(...visit.heading)
      else if (spot?.manner === 'watch' && visit && travel.lengthSq() > 1e-5) wanted.set(...visit.heading)
      else if (spot?.manner === 'watch' && visit) wanted.set(...visit.feet).sub(shownAt)
      else if ((arrival || resident.state === 'moving') && travel.lengthSq() > 1e-8) wanted.copy(travel).normalize()
      else if (burrow) wanted.set(...burrow.mouth).sub(target.set(...burrow.pocket)).normalize()
      facing.copy(wanted).addScaledVector(up, -wanted.dot(up))
      if (facing.lengthSq() < 1e-6) facing.set(1, 0, 0).addScaledVector(up, -up.x)
      facing.normalize()
      side.crossVectors(up, facing)
      basis.makeBasis(side, up, facing)
      node.quaternion.setFromRotationMatrix(basis)
      // Look around while surfaced or searching, in the species' manner.
      const looking = arrival || listening || spot?.manner === 'follow' ? 0 : resident.state === 'searching' ? 1 : out
      const seen = glance.current[index] ?? 0
      const yaw = looking * nature.look.glance * glanceAt(nature.look.glanceStyle, resident.id, index, time, nature.look.glanceRate)
      glance.current[index] = reveal?.yaw ?? (directed ? yaw : seen + (yaw - seen) * Math.min(1, delta * 10))
      node.quaternion.multiply(turn.setFromAxisAngle(localUp, glance.current[index]))
      const bob = !reveal && !arrival && resident.state === 'searching' ? Math.abs(Math.sin(time * 3 + index)) * 0.02 : 0
      node.position.copy(shownAt).addScaledVector(up, bob)
      if (reveal) node.position.addScaledVector(up, reveal.lift)
      if (!reveal && fear > 0 && !spot) {
        const wave = time * Math.PI * 2 * look.tremble.rate + index
        const shake = fear * nature.look.tremble * radius
        node.position.addScaledVector(side, Math.sin(wave) * shake).addScaledVector(facing, Math.sin(wave * 1.37 + index) * shake * 0.6)
        node.quaternion.multiply(turn.setFromAxisAngle(localFront, Math.sin(wave * 1.13) * fear * look.tremble.roll))
      }
      node.scale.setScalar(scale)
      placesRef?.current.set(resident.id, [shownAt.x, shownAt.y, shownAt.z])
      if (reveal) setPose(1, 0, out, 0, 0)
      else if (listening) setPose(0, 0, travel.length() > 0.0015 ? 0 : 1, 0, travel.length() > 0.0015 ? 1 : 0)
      else if (arrival) setPose(0, 0, 0, 0, 1)
      else if (spot) setPose(0, 0, travel.length() > 0.0015 ? 0 : 1, 0, travel.length() > 0.0015 ? 1 : 0)
      else if (resident.state === 'moving') setPose(0, 0, 0, 0, 1)
      else if (resident.state === 'searching') setPose(0, 0, 1, 0.25, 0)
      else setPose(1, !reveal && resident.state === 'hiding' ? 1 : 0, out, reveal ? 0 : fear, 0)
      model.update(pose, time, delta, nature.look.gait)
      if (arrival && arrival.batch.elapsed >= stepDownSeconds) stepping.current.delete(resident.creatureId)
    })
  })

  return <group ref={group} />
}
