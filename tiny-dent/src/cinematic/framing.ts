import { Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3, type Group } from 'three'
import { cameraPose, easeOf, smoothstep, type Shot } from './model'
import { avoidPlanets, flightObstacles } from './drifterAvoidance'
import { wanderMotion } from './wander'

const centerHeight = 0.2

/** Keep the floating character in the shot camera's composition while the camera reveals the planet. */
export function frameDrifter(shot: Shot, t: number, camera: PerspectiveCamera, root: Group) {
  const frame = shot.script.drifter.frame
  if (!frame) return
  const start = cameraPose(shot.script.camera, shot.duration, 0, easeOf(shot.script.camera.ease))
  const opening = new PerspectiveCamera(start.fov, camera.aspect, camera.near, camera.far)
  opening.position.set(...start.position)
  opening.lookAt(...start.lookAt)
  opening.updateMatrixWorld(true)
  const center = new Vector3(...shot.script.drifter.from).add(new Vector3(0, centerHeight, 0))
  const depth = -center.clone().applyMatrix4(opening.matrixWorldInverse).z
  const screen = center.project(opening)
  const blend = frame.hold ? 1 : smoothstep(t / frame.seconds)
  const origin = frame.from ?? { x: screen.x, y: screen.y, depth }
  let x = origin.x + (frame.x - origin.x) * blend
  let y = origin.y + (frame.y - origin.y) * blend
  let distance = origin.depth + (frame.depth - origin.depth) * blend
  if (frame.depthArc) {
    const u = Math.max(0, Math.min(1, (t - frame.depthArc.at) / frame.depthArc.seconds))
    distance += (frame.depthArc.depth - distance) * Math.sin(Math.PI * u) ** 2
  }
  if (frame.finish) {
    const u = smoothstep((t - frame.finish.at) / frame.finish.seconds)
    x += (frame.finish.x - x) * u
    y += (frame.finish.y - y) * u
    distance += (frame.finish.depth - distance) * u
  }
  const wandering = frame.wander ? wanderMotion(t, frame.wander.at, frame.wander.seconds) : null
  if (wandering) { x += wandering.x; y += wandering.y; distance += wandering.depth }
  const halfHeight = distance * Math.tan(camera.fov * Math.PI / 360)
  let framedCenter = new Vector3(x * halfHeight * camera.aspect, y * halfHeight, -distance)
    .applyQuaternion(camera.quaternion).add(camera.position)
  const orbit = shot.script.drifter.planetOrbit
  if (orbit && t >= orbit.at) {
    const u = Math.max(0, Math.min(1, (t - orbit.at) / orbit.seconds))
    const eased = u * u * u * (u * (u * 6 - 15) + 10)
    framedCenter = new Vector3(...orbit.anchor).sub(new Vector3(...orbit.center))
      .applyAxisAngle(new Vector3(0, 1, 0), orbit.angle * Math.PI / 180 * eased).add(new Vector3(...orbit.center))
  }
  const avoidance = shot.script.drifter.avoidPlanets
  if (avoidance) framedCenter = avoidPlanets(framedCenter, flightObstacles(avoidance.seed), avoidance.clearance, avoidance.influence)
  if (frame.minDepth) {
    const local = framedCenter.clone().applyMatrix4(camera.matrixWorldInverse)
    const buffer = 0.6 * smoothstep(t / 1.2), outer = frame.minDepth + buffer
    if (buffer > 1e-8 && -local.z < outer) {
      local.z = -(outer - buffer * Math.tanh((outer + local.z) / buffer))
      framedCenter.copy(local).applyMatrix4(camera.matrixWorld)
    }
  }
  const facing = frame.lookAt
    ? new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(...frame.lookAt), framedCenter,
      new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)))
    : camera.quaternion.clone()
  if (frame.lookAt && frame.uprightPitch !== undefined) {
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
    const forward = new Vector3(...frame.lookAt).sub(framedCenter).normalize()
    const vertical = forward.dot(up)
    const horizontal = forward.clone().addScaledVector(up, -vertical)
    const pitch = Math.max(-frame.uprightPitch, Math.min(frame.uprightPitch, Math.atan2(vertical, horizontal.length())))
    if (horizontal.lengthSq() > 1e-8) {
      forward.copy(horizontal).normalize().multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch))
      const upright = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(framedCenter.clone().add(forward), framedCenter, up))
      facing.slerp(upright, smoothstep(t / 1.2))
    }
  }
  if (frame.faceCamera) {
    const towardCamera = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(camera.position, framedCenter,
      new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)))
    facing.slerp(towardCamera, smoothstep((t - frame.faceCamera.at) / frame.faceCamera.seconds))
  }
  if (wandering) facing.multiply(new Quaternion().setFromEuler(new Euler(wandering.pitch, wandering.yaw, wandering.roll, 'YXZ')))
  root.quaternion.slerp(facing, frame.from ? 1 : blend)
  root.position.copy(framedCenter)
    .sub(new Vector3(0, centerHeight, 0).applyQuaternion(root.quaternion))
}
