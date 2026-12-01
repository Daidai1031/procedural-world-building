import { create } from 'zustand'

/**
 * D-120: scripted orbit moves for recording, steadier than a hand drag. A move turns the orbit camera once round the
 * planet's centre at an even speed, easing in and out at the ends. 'orbit' keeps level with the equator, looking
 * straight at the centre; 'rise' climbs from there to 35° above it as it goes round.
 */
export type CameraMoveKind = 'orbit' | 'rise'
export interface CameraMove { kind: CameraMoveKind; seconds: number; startedAt: number; azimuth: number; polar: number }

export const useCameraMove = create<{ move: CameraMove | null }>(() => ({ move: null }))

/** Fraction of the turn done `k` of the way through: even speed, with a gentle start and stop over `ramp` of it. */
export function evenTurn(k: number, ramp: number) {
  const t = Math.max(0, Math.min(1, k)), r = Math.max(1e-3, Math.min(0.5, ramp))
  const top = 1 / (1 - r)
  if (t < r) return top * t * t / (2 * r)
  if (t > 1 - r) return 1 - top * (1 - t) * (1 - t) / (2 * r)
  return top * (t - r / 2)
}

const level = Math.PI / 2, above = Math.PI / 2 - 35 * Math.PI / 180
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }

/** The camera's angles `elapsed` seconds into a move, and whether the move is over. */
export function cameraMoveAt(move: CameraMove, elapsed: number) {
  const k = elapsed / move.seconds
  const ramp = Math.min(0.25, 1.5 / move.seconds)
  const azimuth = move.azimuth + 2 * Math.PI * evenTurn(k, ramp)
  // It levels out to the front view over the first ramp; the rising move then climbs across the whole turn.
  const toLevel = move.polar + (level - move.polar) * smooth(k / ramp)
  const polar = move.kind === 'orbit' ? toLevel : toLevel + (above - level) * smooth(k)
  return { azimuth, polar, done: k >= 1 }
}

export function startCameraMove(kind: CameraMoveKind, seconds: number, azimuth: number, polar: number) {
  useCameraMove.setState({ move: { kind, seconds, startedAt: performance.now(), azimuth, polar } })
}
export const stopCameraMove = () => useCameraMove.setState({ move: null })
