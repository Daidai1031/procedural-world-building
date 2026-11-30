import type { Vector3 } from 'three'

// Remember tunnel entry until the resident leaves. Height alone is ambiguous while peeking at the mouth.
export function stepBurrowMotion(
  shown: Vector3, goal: Vector3, mouth: Vector3, inTunnel: boolean, returning: boolean,
  near: number, ease: number, walk: (goal: Vector3) => void,
): boolean {
  if (returning) {
    if (!inTunnel && shown.distanceTo(mouth) <= near) inTunnel = true
    if (inTunnel) shown.lerp(goal, ease)
    else walk(mouth)
  } else if (inTunnel) {
    shown.lerp(mouth, ease)
    if (shown.distanceTo(mouth) <= near) inTunnel = false
  } else walk(goal)
  return inTunnel
}
