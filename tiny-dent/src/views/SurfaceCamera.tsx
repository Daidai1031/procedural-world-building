import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Matrix4, Mesh, Object3D, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3, type Material } from 'three'
import type { PlanetWorld } from '../world/planet'
import type { Vec3 } from '../systems/geometry'
import { eyeHeight, groundRadius, surfaceBasis, walkingStep } from '../systems/exploration'
import { createDrifter } from '../render/models/drifter'
import { useContractor } from '../state/contractor'
import { drifterGestureKeys, restingMind, stepDrifterMind, uprightDirection, type DrifterGesture } from '../systems/drifter'
import { surfaceNormal } from '../systems/structures'
import { tuning } from '../config/tuning'
import type { VisitPose } from '../systems/fieldVisit'
import { solveStageShot, solveTwoShot, type SceneStage, type StageShot } from './stageFraming'
import { ORBIT_DISTANCE } from '../systems/systemView'
import { consoleWalk } from '../console/consoleStore'
import { WALK_HURRY_AT } from '../console/mapping'

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function revealDrifter(root: Object3D, amount: number) {
  root.visible = amount > 0.02
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const list = Array.isArray(child.material) ? child.material : [child.material]
    for (const material of list) {
      material.opacity = amount
      material.transparent = true
      material.depthWrite = amount > 0.9
    }
  })
}

// D-029 surface walking, D-084: always the third-person follow camera behind the Drifter; there is no first-person
// view. A click that is not a drag inspects whatever it hits.
export function SurfaceCamera({ world, start, positionRef, movement, onExit, onInspect, poseRef, stage, leaving = false, onLeft }: {
  world: PlanetWorld; start: Vec3; positionRef: MutableRefObject<Vec3 | null>;
  movement: MutableRefObject<Set<string>>
  /** The player asks to go back to orbit (Esc). */
  onExit: () => void
  /** Leaving: the Drifter takes off and the camera rises to the orbit view above it; `onLeft` when it is there. */
  leaving?: boolean
  onLeft?: () => void
  onInspect?: (ray: { origin: Vec3; direction: Vec3 }) => void
  poseRef?: MutableRefObject<VisitPose | null>
  /** A scene to frame (stageFraming.ts) instead of following from behind, or null. A conversation is one, marked `talk`. */
  stage?: () => SceneStage | null
}) {
  const { camera, gl } = useThree()
  const direction = useRef<Vec3>(start)
  const forward = useRef(surfaceBasis(start).north)
  const heading = useRef(surfaceBasis(start).north)
  const pitch = useRef(-0.32)
  const drifter = useMemo(() => {
    const model = createDrifter(useContractor.getState().appearance)
    // The atmosphere's halo is a transparent shell the camera sits inside. Drawing the Drifter after it keeps the
    // traveller crisp instead of veiled; it is still depth-tested against the terrain.
    model.object.traverse((child) => {
      if (!(child instanceof Mesh)) return
      child.renderOrder = Math.max(child.renderOrder, 5)
      ;(child.material as Material).transparent = true
    })
    revealDrifter(model.object, 1)
    return model
  }, [])
  const mind = useRef(restingMind())
  const asked = useRef<DrifterGesture | null>(null)
  const placed = useRef(false)
  const hurry = useRef(false)
  // Jump state: boots radius, vertical speed, and height above the ground. Apex is about 0.32, enough to clear a dug pit's wall.
  const air = useRef({ boots: 0, speed: 0, lift: 0 })
  const jumpSpeed = 1.7, jumpGravity = 4.5
  const inspectRef = useRef(onInspect)
  useEffect(() => { inspectRef.current = onInspect }, [onInspect])
  useEffect(() => () => drifter.dispose(), [drifter])
  const leavingRef = useRef(leaving)
  useEffect(() => { leavingRef.current = leaving }, [leaving])
  const onLeftRef = useRef(onLeft)
  useEffect(() => { onLeftRef.current = onLeft }, [onLeft])
  // The take-off: when it started, from where, and whether the camera has reached the orbit view (then it stays there).
  const departure = useRef<{ elapsed: number; feet: Vector3; up: Vector3; from: Vector3; end: Vector3; done: boolean } | null>(null)
  const orbitLens = useRef({ near: camera.near, fov: (camera as PerspectiveCamera).fov })

  useEffect(() => {
    const saved = { position: camera.position.clone(), rotation: camera.quaternion.clone(), up: camera.up.clone(),
      near: camera.near, fov: (camera as PerspectiveCamera).fov }
    orbitLens.current = { near: saved.near, fov: saved.fov }
    camera.near = 0.015
    if (camera instanceof PerspectiveCamera) camera.fov = 68
    camera.updateProjectionMatrix()
    const canvas = gl.domElement
    const previousTabIndex = canvas.tabIndex
    canvas.tabIndex = 0
    canvas.focus({ preventScroll: true })
    let pointer: number | null = null, lastX = 0, lastY = 0, dragged = 0
    const down = (event: PointerEvent) => {
      canvas.focus({ preventScroll: true })
      pointer = event.pointerId; lastX = event.clientX; lastY = event.clientY; dragged = 0
      canvas.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return
      dragged += Math.hypot(event.clientX - lastX, event.clientY - lastY)
      forward.current.applyAxisAngle(new Vector3(...direction.current), -(event.clientX - lastX) * 0.005)
      pitch.current = Math.max(-1.1, Math.min(0.3, pitch.current - (event.clientY - lastY) * 0.005))
      lastX = event.clientX; lastY = event.clientY
    }
    const up = (event: PointerEvent) => {
      const inspect = pointer === event.pointerId && dragged < 6 && event.button === 0
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
      pointer = null
      if (!inspect) return
      const rect = canvas.getBoundingClientRect()
      const raycaster = new Raycaster()
      raycaster.setFromCamera(new Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      ), camera)
      inspectRef.current?.({
        origin: raycaster.ray.origin.toArray() as Vec3,
        direction: raycaster.ray.direction.toArray() as Vec3,
      })
    }
    const keyDown = (event: KeyboardEvent) => {
      hurry.current = event.shiftKey
      if (document.querySelector('dialog[open]') || event.altKey || event.metaKey || event.ctrlKey) return
      if (leavingRef.current) return
      if (event.key === 'Escape') { onExit(); return }
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
      const key = event.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault(); movement.current.add(key)
      } else if (key === ' ' && !event.repeat) {
        event.preventDefault(); asked.current = 'jump'
      } else if (drifterGestureKeys[key] && !event.repeat) {
        event.preventDefault(); asked.current = drifterGestureKeys[key]
      }
    }
    const keyUp = (event: KeyboardEvent) => { hurry.current = event.shiftKey; movement.current.delete(event.key.toLowerCase()) }
    const clear = () => { hurry.current = false; movement.current.clear() }
    const context = (event: MouseEvent) => event.preventDefault()
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('contextmenu', context)
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp); window.addEventListener('blur', clear)
    return () => {
      canvas.tabIndex = previousTabIndex
      clear(); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('contextmenu', context)
      window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp); window.removeEventListener('blur', clear)
      // After a take-off the camera is already at the orbit view above the place it left; it stays there.
      if (departure.current?.done) camera.up.set(0, 1, 0)
      else { camera.position.copy(saved.position); camera.quaternion.copy(saved.rotation); camera.up.copy(saved.up) }
      camera.near = saved.near
      if (camera instanceof PerspectiveCamera) camera.fov = saved.fov
      camera.updateProjectionMatrix()
      positionRef.current = null
      if (poseRef) poseRef.current = null
    }
  }, [camera, gl, movement, onExit, positionRef, poseRef])

  // Scratch values reused every frame.
  const scratch = useMemo(() => ({ basis: new Matrix4(), side: new Vector3(), goal: new Vector3(), up: new Vector3() }), [])
  const planted = useRef(new Vector3())
  const hasPlant = useRef(false)
  // Scene framing: the solved shot, when it was solved and for which scene, a scene the player walked out of, the
  // Drifter's eased size, and the eased point the camera looks at (so going in and out of a scene does not snap).
  const shot = useRef<{ key: string; at: number; pose: StageShot | null } | null>(null)
  const dismissed = useRef<string | null>(null)
  const shrink = useRef(1)
  const looking = useRef<Vector3 | null>(null)
  const release = useRef(0)
  const clock = useRef(0)
  const lastFeet = useRef(new Vector3())

  // Back to orbit: the Drifter springs up and drifts into the sky; the camera follows it up, then swings out to the
  // orbit view over the place it left, looking at the planet's centre, where OrbitCamera takes over.
  const takeOff = (step: number) => {
    movement.current.clear()
    if (poseRef) poseRef.current = null
    const flight = tuning.drifter.departure
    if (!departure.current) {
      const feet = lastFeet.current.clone()
      const up = feet.clone().normalize()
      const polar = Math.min(Math.PI - 0.12, Math.max(0.12, Math.acos(Math.max(-1, Math.min(1, up.y)))))
      const azimuth = Math.atan2(up.x, up.z)
      const end = new Vector3(Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth)).multiplyScalar(ORBIT_DISTANCE)
      departure.current = { elapsed: 0, feet, up, from: camera.position.clone(), end, done: false }
      drifter.play('jump')
    }
    const trip = departure.current
    if (trip.done) return
    trip.elapsed += window.matchMedia('(prefers-reduced-motion: reduce)').matches ? flight.seconds : step
    const t = Math.min(1, trip.elapsed / flight.seconds)
    if (t > flight.crouch) drifter.play('drift')
    drifter.update(step, { speed: 0 })
    // Rising: slow off the ground, then faster and faster.
    const climb = Math.max(0, (t - flight.crouch) / (1 - flight.crouch))
    const body = trip.feet.clone().addScaledVector(trip.up, flight.height * climb * climb)
    drifter.object.position.copy(body)
    revealDrifter(drifter.object, 1 - smooth(0.62, 0.9, t))
    // The camera: first rising after the Drifter, then out to the orbit view.
    const out = smooth(flight.follow, 1, t)
    const near = trip.from.clone().addScaledVector(trip.up, flight.height * climb * climb * 0.55)
    const radius = near.length() + (trip.end.length() - near.length()) * out
    camera.position.copy(near).lerp(trip.end, out).setLength(radius)
    const look = body.clone().addScaledVector(trip.up, 0.1).lerp(new Vector3(), out)
    camera.up.copy(trip.up).lerp(new Vector3(0, 1, 0), out).normalize()
    camera.lookAt(look)
    if (camera instanceof PerspectiveCamera) camera.fov = 68 + (orbitLens.current.fov - 68) * out
    camera.near = out > 0.9 ? orbitLens.current.near : 0.015
    camera.updateProjectionMatrix()
    if (t >= 1) {
      trip.done = true
      camera.position.copy(trip.end)
      camera.up.set(0, 1, 0)
      camera.lookAt(0, 0, 0)
      onLeftRef.current?.()
    }
  }

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05)
    clock.current += step
    if (leaving && hasPlant.current) { takeOff(step); return }
    // A conversation: the Drifter stands still and faces the resident, and both are framed side-on (solveTwoShot).
    const scene = stage?.() ?? null
    const talking = scene?.talk ? scene.actors[0]?.[0] ?? null : null
    if (talking) movement.current.clear()
    // A scene to frame. Walking leaves it: the player takes the camera back until the scene changes.
    let staged = talking ? null : scene
    if (staged && staged.key === dismissed.current) staged = null
    if (staged && (movement.current.size > 0 || Math.hypot(consoleWalk.x, consoleWalk.z) > 0)) { dismissed.current = staged.key; staged = null }
    if (!staged && !talking) shot.current = null
    const up = new Vector3(...direction.current)
    forward.current.addScaledVector(up, -forward.current.dot(up)).normalize()
    heading.current.addScaledVector(up, -heading.current.dot(up))
    if (heading.current.lengthSq() < 1e-6) heading.current.copy(forward.current)
    heading.current.normalize()
    const right = new Vector3().crossVectors(forward.current, up).normalize()
    const keys = movement.current
    let travelled = 0
    if (!document.querySelector('dialog[open]')) {
      const keyX = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
      const keyZ = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'))
      // D-130: with no key held, the console's Joystick walks: its direction is the way, how far it is pushed is the pace.
      const stick = !keyX && !keyZ ? consoleWalk : null, push = stick ? Math.min(1, Math.hypot(stick.x, stick.z)) : 1
      const x = stick ? stick.x : keyX, z = stick ? stick.z : keyZ
      if (x || z) {
        const tangent = forward.current.clone().multiplyScalar(z).addScaledVector(right, x).normalize()
        const radius = groundRadius(world, direction.current)
        const next = walkingStep(world, direction.current, tangent.toArray() as Vec3, step * push * (hurry.current || (stick && push >= WALK_HURRY_AT) ? tuning.drifter.hurrySpeed : tuning.drifter.walkSpeed), air.current.lift)
        const turn = new Quaternion().setFromUnitVectors(up, new Vector3(...next))
        forward.current.applyQuaternion(turn)
        heading.current.applyQuaternion(turn)
        travelled = up.angleTo(new Vector3(...next)) * radius
        direction.current = next
        // The Drifter turns to face where it is going.
        // Turning is a rotation about the local up, so walking straight back turns it around instead of stalling.
        if (travelled > 0) {
          const nextUp = new Vector3(...next)
          tangent.applyQuaternion(turn)
          const across = new Vector3().crossVectors(heading.current, tangent).dot(nextUp)
          let angle = Math.atan2(across, heading.current.dot(tangent))
          if (Math.abs(angle) > Math.PI - 0.01) angle = Math.PI - 0.01
          heading.current.applyAxisAngle(nextUp, angle * (1 - Math.exp(-step * tuning.drifter.turnRate))).normalize()
        }
      }
    }
    const viewRadius = groundRadius(world, direction.current)
    if (viewRadius < 0.5) { (onLeftRef.current ?? onExit)(); return }
    const viewUp = new Vector3(...direction.current).normalize()
    const gait = travelled
    // A real jump: the boots leave the ground, rise, and fall back, landing on whatever is under them now.
    const a = air.current
    if (asked.current === 'jump' && a.lift === 0 && a.speed === 0) { a.speed = jumpSpeed; a.boots = viewRadius }
    if (a.speed !== 0 || a.lift > 0.001) {
      a.boots += a.speed * step
      a.speed -= jumpGravity * step
      if (a.boots <= viewRadius) { a.boots = viewRadius; a.speed = 0; a.lift = 0 }
      else a.lift = a.boots - viewRadius
    } else { a.boots = viewRadius; a.lift = 0 }
    const feet = viewUp.clone().multiplyScalar(viewRadius + a.lift)
    lastFeet.current.copy(feet)
    // Stand square to the ground under the boots, not to the planet's radius, and ease so a noisy slope does not twitch.
    scratch.up.set(...uprightDirection(viewUp.toArray() as Vec3, surfaceNormal(world, feet.toArray() as Vec3)))
    if (!hasPlant.current) { planted.current.copy(scratch.up); hasPlant.current = true }
    else planted.current.lerp(scratch.up, 1 - Math.exp(-step * 14)).normalize()
    const normal = planted.current

    const framing = tuning.poacher.stage
    shrink.current += ((staged || talking ? framing.drifterScale : 1) - shrink.current) * (1 - Math.exp(-step * framing.ease))
    if (talking) {
      const now = shot.current
      if (!now || now.key !== 'talk' || clock.current - now.at > framing.resolveEvery) {
        shot.current = { key: 'talk', at: clock.current, pose: { ...solveTwoShot(feet.toArray() as Vec3, talking,
          dir => groundRadius(world, dir), tuning.drifter.camera.clearance), misses: 0 } }
      }
      const toward = new Vector3(...talking).sub(feet)
      toward.addScaledVector(normal, -toward.dot(normal))
      // Face the resident, turned a little toward the camera so the player sees more than a profile.
      const toCamera = camera.position.clone().sub(feet)
      toCamera.addScaledVector(normal, -toCamera.dot(normal))
      if (toward.lengthSq() > 1e-6 && toCamera.lengthSq() > 1e-6) toward.normalize().addScaledVector(toCamera.normalize(), framing.talkTurn)
      if (toward.lengthSq() > 1e-6) {
        heading.current.lerp(toward.normalize(), 1 - Math.exp(-step * 8)).normalize()
        forward.current.copy(heading.current)
      }
    } else if (staged) {
      const now = shot.current
      if (!now || now.key !== staged.key || clock.current - now.at > framing.resolveEvery) {
        const aspect = camera instanceof PerspectiveCamera ? camera.aspect : 1.6
        shot.current = { key: staged.key, at: clock.current, pose: solveStageShot(feet.toArray() as Vec3, staged.actors, {
          fov: camera instanceof PerspectiveCamera ? camera.fov : 68, aspect, drifterHeight: tuning.drifter.height * framing.drifterScale,
          floor: dir => groundRadius(world, dir) + tuning.drifter.camera.clearance,
          current: now?.pose ? camera.position.toArray() as Vec3 : undefined,
        }, staged.sizes) }
      }
      // Turn to watch the scene; the follow camera keeps that direction when the scene ends.
      const face = shot.current?.pose?.face
      if (face) {
        const toward = new Vector3(...face).sub(feet)
        toward.addScaledVector(normal, -toward.dot(normal))
        if (toward.lengthSq() > 1e-6) {
          heading.current.lerp(toward.normalize(), 1 - Math.exp(-step * framing.ease)).normalize()
          forward.current.copy(heading.current)
        }
      }
    }
    // The body: feet on the ground, spine along the ground's normal, facing the heading.
    const scale = tuning.drifter.height / drifter.height * shrink.current
    const result = stepDrifterMind(mind.current, gait > 0.0004, step, asked.current)
    mind.current = result.mind
    asked.current = null
    drifter.play(result.clip)
    drifter.update(step, { speed: gait / Math.max(step, 1e-4) / scale })
    const front = heading.current.clone().addScaledVector(normal, -heading.current.dot(normal)).normalize()
    scratch.side.crossVectors(normal, front)
    scratch.basis.makeBasis(scratch.side, normal, front)
    drifter.object.quaternion.setFromRotationMatrix(scratch.basis)
    drifter.object.position.copy(feet)
    drifter.object.scale.setScalar(scale)
    if (poseRef) poseRef.current = { feet: feet.toArray() as Vec3, heading: front.toArray() as Vec3, shown: true, sitting: result.clip === 'sit' }

    const look = forward.current.clone().multiplyScalar(Math.cos(pitch.current)).addScaledVector(viewUp, Math.sin(pitch.current))
    // Follow from behind and above, never inside the ground.
    const { distance, rise, aim, clearance, ease } = tuning.drifter.camera
    const target = feet.clone().addScaledVector(normal, aim)
    const pose = staged || talking ? shot.current?.pose : null
    // Debug (only where App has put its debug view of the scene): which framing is in use.
    if ("__poacherStage" in window) Object.assign(window, { __stageCamera: { staged: !!staged, dismissed: dismissed.current, misses: pose?.misses ?? null, scale: +shrink.current.toFixed(2), feet: feet.toArray(), shot: pose?.position ?? null, target: pose?.target ?? null } })
    if (pose) {
      // Framing a scene: ease to the solved place, looking at the solved point.
      scratch.goal.set(...pose.position)
      target.set(...pose.target)
      release.current = 1
    } else {
      scratch.goal.copy(feet).addScaledVector(normal, rise).addScaledVector(look, -distance)
      const goalDirection = scratch.goal.clone().normalize().toArray() as Vec3
      const floor = groundRadius(world, goalDirection) + clearance
      if (scratch.goal.length() < floor) scratch.goal.setLength(floor)
    }
    const easing = pose ? framing.ease : ease
    if (placed.current) camera.position.lerp(scratch.goal, 1 - Math.exp(-step * easing))
    else camera.position.copy(scratch.goal)
    placed.current = true
    // The look point eases only into, during and just after a scene; plain following looks straight at the Drifter.
    release.current = Math.max(0, release.current - step / framing.releaseSeconds)
    if (!looking.current || release.current === 0) looking.current = target.clone()
    else looking.current.lerp(target, 1 - Math.exp(-step * (pose ? framing.ease : ease)))
    camera.up.copy(pose ? camera.position.clone().normalize() : normal)
    camera.lookAt(looking.current)
    positionRef.current = feet.clone().addScaledVector(normal, eyeHeight).toArray() as Vec3
  })
  return <primitive object={drifter.object} />
}
