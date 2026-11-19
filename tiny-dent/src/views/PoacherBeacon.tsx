import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { RefObject } from 'react'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'

// D-113: puts the poacher's marker on his screen position, or on the spot he was last seen leaving while he is uncaught.
// It hides while that place is on the far side of the planet or he is loaded on the cart.
const point = new Vector3(), toCamera = new Vector3(), lift = new Vector3()
export function PoacherBeacon({ store, markerRef }: { store: ReturnType<typeof createRunStore>; markerRef: RefObject<HTMLButtonElement | null> }) {
  useFrame(({ camera, gl }) => {
    const el = markerRef.current
    if (!el) return
    const state = store.getState()
    const body = state.poachers?.[0]
    const trace = registryFor(store).poachers.getState().lastSeen
    const at = body ? (body.aboard ? null : body.position) : trace && trace.planet === state.seed ? trace.spot : null
    if (!at) { el.style.display = 'none'; return }
    point.set(...at)
    toCamera.copy(camera.position).sub(point)
    if (point.dot(toCamera) <= 0) { el.style.display = 'none'; return }
    const rect = gl.domElement.getBoundingClientRect()
    point.add(lift.copy(point).normalize().multiplyScalar(0.25)).project(camera)
    el.style.display = ''
    el.style.transform = `translate(${(rect.left + (point.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top + (1 - point.y) / 2 * rect.height).toFixed(1)}px) translate(-50%, -100%)`
  })
  return null
}
