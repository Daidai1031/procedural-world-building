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
export function SurfaceCamera({ world, start, positionRef, movement, onExit, onInspect, poseRef, focusTarget }: {
  world: PlanetWorld; start: Vec3; positionRef: MutableRefObject<Vec3 | null>;
  movement: MutableRefObject<Set<string>>; onExit: () => void
  onInspect?: (ray: { origin: Vec3; direction: Vec3 }) => void
  focusTarget?: () => Vec3 | null
  poseRef?: MutableRefObject<VisitPose | null>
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

  useEffect(() => {
    const saved = { position: camera.position.clone(), rotation: camera.quaternion.clone(), up: camera.up.clone(),
      near: camera.near, fov: (camera as PerspectiveCamera).fov }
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
      camera.position.copy(saved.position); camera.quaternion.copy(saved.rotation); camera.up.copy(saved.up); camera.near = saved.near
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

  useFrame((_, delta) => {
    const focus = focusTarget?.()
    drifter.object.visible = !focus
    if (focus) {
      if (poseRef) poseRef.current = null
      movement.current.clear()
      const center = new Vector3(...focus)
      const up = center.clone().normalize()
      const side = surfaceBasis(up.toArray() as Vec3).north
      const target = center.clone().addScaledVector(up, 0.09)
      const goal = center.clone().addScaledVector(up, 0.48).addScaledVector(side, -0.95)
      const floor = groundRadius(world, goal.clone().normalize().toArray() as Vec3) + 0.18
      if (goal.length() < floor) goal.setLength(floor)
      camera.position.copy(goal)
      camera.up.copy(up)
      camera.lookAt(target)
      return
    }
    const step = Math.min(delta, 0.05)
    const up = new Vector3(...direction.current)
    forward.current.addScaledVector(up, -forward.current.dot(up)).normalize()
    heading.current.addScaledVector(up, -heading.current.dot(up))
    if (heading.current.lengthSq() < 1e-6) heading.current.copy(forward.current)
    heading.current.normalize()
    const right = new Vector3().crossVectors(forward.current, up).normalize()
    const keys = movement.current
    let travelled = 0
    if (!document.querySelector('dialog[open]')) {
      const x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
      const z = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'))
      if (x || z) {
        const tangent = forward.current.clone().multiplyScalar(z).addScaledVector(right, x).normalize()
        const radius = groundRadius(world, direction.current)
        const next = walkingStep(world, direction.current, tangent.toArray() as Vec3, step * (hurry.current ? tuning.drifter.hurrySpeed : tuning.drifter.walkSpeed), air.current.lift)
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
    if (viewRadius < 0.5) { onExit(); return }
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
    // Stand square to the ground under the boots, not to the planet's radius, and ease so a noisy slope does not twitch.
    scratch.up.set(...uprightDirection(viewUp.toArray() as Vec3, surfaceNormal(world, feet.toArray() as Vec3)))
    if (!hasPlant.current) { planted.current.copy(scratch.up); hasPlant.current = true }
    else planted.current.lerp(scratch.up, 1 - Math.exp(-step * 14)).normalize()
    const normal = planted.current

    // The body: feet on the ground, spine along the ground's normal, facing the heading.
    const scale = tuning.drifter.height / drifter.height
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
    scratch.goal.copy(feet).addScaledVector(normal, rise).addScaledVector(look, -distance)
    const goalDirection = scratch.goal.clone().normalize().toArray() as Vec3
    const floor = groundRadius(world, goalDirection) + clearance
    if (scratch.goal.length() < floor) scratch.goal.setLength(floor)
    if (placed.current) camera.position.lerp(scratch.goal, 1 - Math.exp(-step * ease))
    else camera.position.copy(scratch.goal)
    placed.current = true
    camera.up.copy(normal)
    camera.lookAt(target)
    positionRef.current = feet.clone().addScaledVector(normal, eyeHeight).toArray() as Vec3
  })
  return <primitive object={drifter.object} />
}
