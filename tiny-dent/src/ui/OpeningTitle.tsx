import { useEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import {
  Box3, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, AmbientLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, PerspectiveCamera, type Material, type Texture,
} from 'three'
import type { ClayKind } from '../content/residentGuide'
import type { VegetationKind } from '../content/vegetation'
import { createDrifter, drifterJoints, drifterPose, type DrifterPose } from '../render/models/drifter'
import { createResidentKit, type ResidentPose } from '../render/models/residents'
import { baseLook, createClayModel } from '../render/models/clayModels'
import { clayEnvironment } from '../render/models/clayResidents'
import { paintedGeometries, vegetationFinishes, vegetationGeometries } from '../render/models/vegetation'
import { useContractor } from '../state/contractor'

const FADE_MS = 400
// After Start the day dims and the Drifter walks to where the setup page keeps him. The page takes over at DUSK_MS.
const DUSK_MS = 2600
const DUSK_S = 2.35
const PREVIEW_ANGLE = -18 * Math.PI / 180

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function blendPose(a: DrifterPose, b: DrifterPose, t: number): DrifterPose {
  const joints = {} as DrifterPose['joints']
  for (const name of drifterJoints) joints[name] = [mix(a.joints[name][0], b.joints[name][0], t), mix(a.joints[name][1], b.joints[name][1], t), mix(a.joints[name][2], b.joints[name][2], t)]
  return {
    joints,
    lift: [mix(a.lift[0], b.lift[0], t), mix(a.lift[1], b.lift[1], t), mix(a.lift[2], b.lift[2], t)],
    blink: a.blink, gaze: [mix(a.gaze[0], b.gaze[0], t), mix(a.gaze[1], b.gaze[1], t)],
  }
}

const dayColor = new Color(0xf3f1eb)
const nightColor = new Color(0x101820)
const skyDay = new Color('#ffffff'), skyNight = new Color('#fff8e9')
const groundDay = new Color('#c7bba6'), groundNight = new Color('#6a7d91')
const fillDay = new Color('#ffffff'), fillNight = new Color('#a9c9ee')

// Straight on, pulled back so the Drifter and the creatures around him sit above the title.
const cameraAt = { x: 0, y: 1.85, z: 16.4 }
const aimAt = { x: 0, y: 1.55, z: 0 }

// D-094: the five clay residents in the guide's order, each in its base look, each with one plant of its material: the
// game's own plant, drawn at the height of the stand-in the guide's family portrait puts beside it (resident units).
const family: { kind: ClayKind; plant: VegetationKind; plantHeight: number }[] = [
  { kind: 'facet', plant: 'tree', plantHeight: 0.7 }, { kind: 'sentinel', plant: 'coil', plantHeight: 0.43 },
  { kind: 'cairn', plant: 'cap', plantHeight: 0.37 }, { kind: 'moss', plant: 'edelweiss', plantHeight: 0.34 },
  { kind: 'crystal', plant: 'prism', plantHeight: 0.28 },
]
/** The HTML stands the plant beside the resident at this offset, in the resident's units. */
const plantBeside: [number, number, number] = [0.56, 0, -0.3]

type Guest = { kind: ClayKind; plant: VegetationKind; plantHeight: number; at: [number, number, number]; scale: number }

// The five, scattered anew each visit in the air around the Drifter.
function scatterGuests(): Guest[] {
  let seed = (Math.floor(Math.random() * 0x7fffffff) || 1) >>> 0
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  const spots: { x: number; y: number; z: number }[] = []
  return family.map(({ kind, plant, plantHeight }) => {
    let spot = { x: 2, y: 2, z: 0 }
    for (let attempt = 0; attempt < 30; attempt++) {
      const onLeft = spots.filter(place => place.x < 0).length
      const sign = onLeft >= 3 ? 1 : spots.length - onLeft >= 3 ? -1 : (random() < 0.5 ? -1 : 1)
      spot = {
        x: sign * (1.9 + random() * 2.35),
        y: 1.35 + random() * 2.15,
        z: -0.5 + random() * 1.85,
      }
      const clear = spots.every((other) => {
        const dx = other.x - spot.x
        const dy = other.y - spot.y
        const dz = other.z - spot.z
        // Room for the plant beside each one.
        return dx * dx + dy * dy * 1.4 + dz * dz > 2.8
      })
      if (clear) break
    }
    spots.push(spot)
    return { kind, plant, plantHeight, at: [spot.x, spot.y, spot.z], scale: 1 }
  })
}

// One plant of the guide's family portrait: the game's own model, painted per finish, still (no sway), `height` tall.
function makePlant(kind: VegetationKind, height: number, env: Texture) {
  const group = new Group()
  const own: Material[] = []
  const bounds = new Box3()
  for (const { finish, geometry } of paintedGeometries(vegetationGeometries(kind, 'opening', 1))) {
    geometry.computeBoundingBox()
    bounds.union(geometry.boundingBox!)
    const look = vegetationFinishes[finish]
    const base = {
      color: '#ffffff', vertexColors: true, roughness: look.roughness, metalness: look.metalness ?? 0, flatShading: look.flat ?? false,
      emissive: look.emissive ?? '#000000', emissiveIntensity: look.emissiveIntensity ?? 0,
      transparent: (look.opacity ?? 1) < 1, opacity: look.opacity ?? 1,
    }
    const material = look.clearcoat || look.sheen || look.iridescence
      ? new MeshPhysicalMaterial({ ...base, clearcoat: look.clearcoat ?? 0, clearcoatRoughness: look.clearcoatRoughness ?? 0,
        sheen: look.sheen ?? 0, sheenRoughness: look.sheenRoughness ?? 1, sheenColor: look.sheenColor ?? '#000000',
        iridescence: look.iridescence ? 1 : 0, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 900] })
      : new MeshStandardMaterial(base)
    if (look.metalness || look.clearcoat) { material.envMap = env; material.envMapIntensity = look.metalness ? 1 : 0.6 }
    own.push(material)
    group.add(new Mesh(geometry, material))
  }
  group.scale.setScalar(height / Math.max(1e-6, bounds.max.y - bounds.min.y))
  return { object: group, dispose() { group.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() }); own.forEach(material => material.dispose()) } }
}

function faceUser(x: number, z: number) {
  return Math.atan2(cameraAt.x - x, cameraAt.z - z)
}

function hover(time: number, phase: number, still: boolean) {
  const base = 0.16
  return still ? base : base + Math.sin(time * 1.25 + phase) * 0.1
}

// A brief hump: 0 most of the time, rising to 1 and back across `hold` of each `every` seconds.
function pulse(time: number, every: number, hold: number) {
  const into = (time % every) / every
  return into < hold ? Math.sin((into / hold) * Math.PI) : 0
}

// Each species does what it is known for, instead of the whole row watching the player.
function act(kind: ClayKind, time: number, still: boolean): ResidentPose {
  switch (kind) {
    case 'facet':
      return { tuck: 0, shut: 0, peek: still ? 0.65 : 0.4 + 0.55 * Math.sin(time * 1.2), shake: 0, walk: 0 }
    case 'moss':
      return { tuck: 0.06, shut: 0, peek: 0.12, shake: 0, walk: 0 }
    case 'crystal': {
      const peek = still ? 0.85 : pulse(time, 3.4, 0.28)
      return { tuck: peek > 0.2 ? 0.05 : 0.4, shut: 1 - peek, peek, shake: 0.15 + peek * 0.75, walk: 0 }
    }
    case 'sentinel':
      return { tuck: 0, shut: 0, peek: 1, shake: 0, walk: 0 }
    case 'cairn':
      return { tuck: 0, shut: 0, peek: 0.85, shake: 0.3, walk: still ? 0.2 : 0.5 }
  }
}

function manner(kind: ClayKind, time: number, still: boolean) {
  const bob = (amount: number, speed: number, phase: number) => still ? amount * 0.5 : amount * 0.5 + Math.sin(time * speed + phase) * amount * 0.5
  switch (kind) {
    case 'facet':
      return { x: 0, y: bob(0.08, 1.1, 0.4), z: 0, yaw: Math.sin(time * 0.7) * (still ? 0.35 : 0.7) }
    case 'moss':
      return { x: 0, y: bob(0.03, 0.45, 1), z: 0, yaw: 0.4 }
    case 'crystal':
      return { x: 0, y: bob(0.03, 2.2, 0), z: 0, yaw: Math.sin(time * 2.6) * (still ? 0 : 0.18) }
    case 'sentinel':
      return { x: 0, y: bob(0.06, 0.8, 0.2), z: 0, yaw: Math.sin(time * 0.42) * (still ? 0.35 : 0.95) }
    case 'cairn':
      return { x: 0, y: bob(0.05, 1.6, 2), z: 0, yaw: 0.55 + Math.sin(time * 1.5) * (still ? 0 : 0.2) }
  }
}

// Drawn in the game canvas, so the greeting and the planet that follows share one WebGL context.
export function OpeningGreeting({ dusk = false }: { dusk?: boolean }) {
  const duskRef = useRef(dusk)
  duskRef.current = dusk
  const duskStart = useRef(-1)
  const hemi = useRef<HemisphereLight>(null)
  const key = useRef<DirectionalLight>(null)
  const fill = useRef<DirectionalLight>(null)
  const ambient = useRef<AmbientLight>(null)
  const camera = useThree(state => state.camera)
  const gl = useThree(state => state.gl)
  const scene = useThree(state => state.scene)
  const invalidate = useThree(state => state.invalidate)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])
  const drifter = useMemo(() => createDrifter(useContractor.getState().appearance), [])
  const crowd = useMemo(() => {
    const env = clayEnvironment(gl)
    const kit = createResidentKit(env)
    const guests = scatterGuests()
    const models = guests.map((guest) => {
      const model = createClayModel(guest.kind, 0, kit, baseLook)
      model.update(act(guest.kind, 0, true), 0, 10, 1)
      return model
    })
    const plants = guests.map((guest) => makePlant(guest.plant, guest.plantHeight, env))
    return { kit, models, plants, guests }
  }, [gl])
  const shadow = useMemo(() => new Mesh(
    new CircleGeometry(1.7, 40),
    new MeshBasicMaterial({ color: '#d9d3c6', transparent: true, opacity: 0.4, depthWrite: false }),
  ), [])
  const drifterAnchor = useRef<Group>(null)
  const guestAnchors = useRef<(Group | null)[]>([])
  const time = useRef(0)
  useEffect(() => () => {
    drifter.dispose()
    for (const model of crowd.models) model.dispose()
    for (const plant of crowd.plants) plant.dispose()
    crowd.kit.dispose()
    shadow.geometry.dispose()
    ;(shadow.material as MeshBasicMaterial).dispose()
  }, [crowd, drifter, shadow])
  useEffect(() => {
    const position = camera.position.clone()
    const quaternion = camera.quaternion.clone()
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 42
    camera.position.set(cameraAt.x, cameraAt.y, cameraAt.z)
    camera.lookAt(aimAt.x, aimAt.y, aimAt.z)
    if (camera instanceof PerspectiveCamera) {
      camera.fov = 34
      camera.updateProjectionMatrix()
    }
    gl.setClearColor(0xf3f1eb, 1)
    let blinkClock = 0.8
    const blinkOf = (step: number) => {
      blinkClock -= step
      if (blinkClock < 0) blinkClock = 2.2 + Math.random() * 2.2
      return blinkClock < 0.14 ? Math.sin((blinkClock / 0.14) * Math.PI) : 0
    }
    // Drift floats with loose limbs. The turn is locked so he keeps looking at the player, and the rise stays in frame.
    const poseAt = (seconds: number, blink: number, raw = 0) => {
      const pose = drifterPose('drift', seconds)
      pose.lift[1] = 0.2 + Math.sin(seconds * 1.15) * 0.1
      pose.joints.hips[1] = 0
      pose.joints.spine[1] = 0
      pose.joints.neck[1] = 0
      pose.gaze[0] = 0
      pose.blink = blink
      // Once the guests are gone he settles from floating into the stance the setup page starts from.
      const settle = smooth((raw - 0.35) / 0.65)
      if (settle <= 0) return pose
      return blendPose(pose, drifterPose('idle', 0), settle)
    }
    const place = (seconds: number, still: boolean, e = 0) => {
      const drifterNode = drifterAnchor.current
      if (drifterNode) {
        drifterNode.position.y = hover(seconds, 0.2, still) * (1 - e)
        drifterNode.position.z = 0.45 * (1 - e)
        drifterNode.rotation.y = mix(faceUser(0, 0.45), PREVIEW_ANGLE, e)
      }
      const leave = smooth(e / 0.55)
      guestAnchors.current.forEach((node, index) => {
        const guest = crowd.guests[index]
        if (!node) return
        node.visible = leave < 1
        const move = manner(guest.kind, seconds, still)
        const drift = Math.sin(seconds * (0.8 + index * 0.09) + index * 1.4) * (still ? 0 : 0.2)
        // As the light goes they drift outward and shrink into the dark.
        const x = Math.max(-4.7, Math.min(4.7, guest.at[0] + move.x)) * (1 + leave * 0.9)
        const z = Math.max(-1.3, Math.min(2.2, guest.at[2] + move.z))
        node.position.set(x, guest.at[1] + move.y + drift + leave * 0.9, z)
        node.scale.setScalar(Math.max(0.0001, 1 - leave))
        // Everyone stays readable, then turns into their own habit.
        node.rotation.y = faceUser(x, z) + move.yaw
      })
    }
    // Where the setup page keeps the Drifter: the middle of its preview stage, seen with the preview's camera.
    const glass = gl.domElement
    const frameFor = (e: number) => {
      const viewport = glass.getBoundingClientRect()
      const stage = document.querySelector('.contractor-preview-stage')?.getBoundingClientRect()
      const width = viewport.width || 1
      const height = viewport.height || 1
      const targetFov = stage && stage.height > 0
        ? 2 * Math.atan((height / stage.height) * Math.tan(17.5 * Math.PI / 180)) * 180 / Math.PI
        : 35
      const dx = stage ? width / 2 - (stage.left + stage.width / 2 - viewport.left) : 0
      const dy = stage ? height / 2 - (stage.top + stage.height / 2 - viewport.top) : 0
      camera.position.set(0, mix(cameraAt.y, 2.15, e), mix(cameraAt.z, 9, e))
      camera.lookAt(0, mix(aimAt.y, 2, e), 0)
      if (camera instanceof PerspectiveCamera) {
        camera.fov = 2 * Math.atan(mix(Math.tan(17 * Math.PI / 180), Math.tan(targetFov * Math.PI / 360), e)) * 180 / Math.PI
        camera.setViewOffset(width, height, dx * e, dy * e, width, height)
      }
    }
    const dim = (e: number) => {
      gl.setClearColor(new Color().lerpColors(dayColor, nightColor, e), 1)
      const sky = hemi.current
      if (sky) { sky.color.lerpColors(skyDay, skyNight, e); sky.groundColor.lerpColors(groundDay, groundNight, e); sky.intensity = mix(2.2, 1.6, e) }
      if (key.current) { key.current.intensity = mix(2.6, 2.5, e); key.current.position.set(mix(2.5, 3, e), mix(6, 5, e), mix(4, 5, e)) }
      if (fill.current) { fill.current.color.lerpColors(fillDay, fillNight, e); fill.current.intensity = mix(0.85, 2, e); fill.current.position.set(mix(-4, -3, e), mix(2.5, 2, e), mix(2, -4, e)) }
      if (ambient.current) ambient.current.intensity = 0.65 * e
      const floor = shadow.material as MeshBasicMaterial
      floor.opacity = 0.4 * (1 - smooth(e / 0.6))
    }
    let frame = 0
    let timer = 0
    let stopped = false
    // A hidden document never fires animation frames, so the greeting keeps its own clock there.
    const schedule = (tick: (now: number) => void) => {
      if (document.hidden) timer = window.setTimeout(() => tick(performance.now()), 32)
      else frame = requestAnimationFrame(tick)
    }
    if (reducedMotion) {
      drifter.apply(poseAt(1.4, 0))
      crowd.models.forEach((model, index) => model.update(act(crowd.guests[index].kind, 1.4, true), 1.4, 10, 1))
      place(1.4, true)
      gl.render(scene, camera)
    } else {
      drifter.apply(poseAt(0, 0))
      let last = performance.now()
      const tick = (now: number) => {
        if (stopped) return
        schedule(tick)
        const step = Math.min(0.05, (now - last) / 1000)
        last = now
        time.current += step
        if (duskRef.current && duskStart.current < 0) duskStart.current = time.current
        const raw = duskStart.current < 0 ? 0 : clamp01((time.current - duskStart.current) / DUSK_S)
        const e = smooth(raw)
        drifter.apply(poseAt(time.current, blinkOf(step), raw))
        drifter.flutter(step)
        crowd.models.forEach((model, index) => model.update(act(crowd.guests[index].kind, time.current, false), time.current, step, 1))
        place(time.current, false, e)
        if (raw > 0) { frameFor(e); dim(e) }
        gl.render(scene, camera)
      }
      schedule(tick)
    }
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      camera.position.copy(position)
      camera.quaternion.copy(quaternion)
      if (camera instanceof PerspectiveCamera) {
        camera.clearViewOffset()
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
      gl.setClearColor(0x000000, 0)
      invalidate()
    }
  }, [camera, crowd, drifter, gl, invalidate, reducedMotion, scene])
  const drifterAt: [number, number, number] = [0, 0, 0.45]
  return <group>
    <ambientLight ref={ambient} intensity={0} />
    <hemisphereLight ref={hemi} intensity={2.2} args={['#ffffff', '#c7bba6']} />
    <directionalLight ref={key} position={[2.5, 6, 4]} intensity={2.6} />
    <directionalLight ref={fill} position={[-4, 2.5, 2]} intensity={0.85} />
    <primitive object={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0.45]} />
    <group ref={drifterAnchor} position={drifterAt} rotation={[0, faceUser(drifterAt[0], drifterAt[2]), 0]}>
      <primitive object={drifter.object} />
    </group>
    {crowd.models.map((model, index) => {
      const guest = crowd.guests[index]
      return <group key={guest.kind} ref={(node) => { guestAnchors.current[index] = node }}
        position={guest.at} rotation={[0, faceUser(guest.at[0], guest.at[2]), 0]} scale={guest.scale}>
        <primitive object={model.object} />
        <primitive object={crowd.plants[index].object} position={plantBeside} />
      </group>
    })}
  </group>
}

export function OpeningTitle({ onReveal, onComplete }: { onReveal: () => void; onComplete: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const started = useRef(false)
  useEffect(() => {
    if (!leaving) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const finish = window.setTimeout(onComplete, reduced ? FADE_MS : DUSK_MS)
    return () => window.clearTimeout(finish)
  }, [leaving, onComplete])
  const begin = () => {
    if (started.current) return
    started.current = true
    setLeaving(true)
    onReveal()
  }
  return <section className="opening-title" data-leaving={leaving} aria-label="Game introduction">
    <div className="opening-title-copy">
      <h1>Tiny Dent</h1>
      <em>We’re here to put a dent in the universe.</em>
      <button className="opening-start" onClick={begin}>Start</button>
    </div>
  </section>
}
