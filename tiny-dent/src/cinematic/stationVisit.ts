import { smoothstep, type Vec3 } from './model'
import type { ResidentKind } from '../content/residents'

export const trainScale = 0.45
const progress = (t: number, at: number, seconds: number) => Math.max(0, Math.min(1, (t - at) / seconds))
export const stationPassengers: { id: string; kind: ResidentKind; direction: 'off' | 'on'; at: number; seconds: number; door: number; lane: number; row?: number }[] = [
  { id: 'arrival-1', kind: 'facet', direction: 'off', at: 3.6, seconds: 1.5, door: 0.1375, lane: 0.22 },
  { id: 'arrival-2', kind: 'crystal', direction: 'off', at: 4, seconds: 1.6, door: -0.2225, lane: -0.18 },
  { id: 'arrival-3', kind: 'moss', direction: 'off', at: 4.6, seconds: 1.5, door: 0.1375, lane: 0.34 },
  { id: 'departure-1', kind: 'facet', direction: 'on', at: 6.2, seconds: 1.5, door: 0.1375, lane: 0.03 },
  { id: 'departure-2', kind: 'cairn', direction: 'on', at: 6.7, seconds: 1.5, door: -0.2225, lane: -0.12, row: 0.22 },
]

export function stationVisitAt(t: number) {
  const arrival = smoothstep(progress(t, 0.3, 2.7)), departure = smoothstep(progress(t, 9.2, 3))
  return { along: -2.1 * (1 - arrival) + 0.25 + 2.7 * departure,
    doors: smoothstep(progress(t, 3.15, 0.35)) * (1 - smoothstep(progress(t, 8.5, 0.4))) }
}

/** Station-local feet: inside the carriage, across the threshold, down onto the platform, then clear of the queue. */
export function stationPassengerAt(index: number, t: number) {
  const passenger = stationPassengers[index], u = progress(t, passenger.at, passenger.seconds)
  const phase = passenger.direction === 'off' ? u : 1 - u
  const inside: Vec3 = [passenger.door, 0.15, 0]
  const threshold: Vec3 = [passenger.door, 0.15, 0.09]
  const platform: Vec3 = [passenger.door, 0.062, 0.2]
  const clear: Vec3 = [passenger.lane, 0.062, passenger.row ?? 0.31]
  const mix = (a: Vec3, b: Vec3, x: number): Vec3 => a.map((v, i) => v + (b[i] - v) * x) as Vec3
  const position = phase < 0.3 ? mix(inside, threshold, phase / 0.3)
    : phase < 0.65 ? mix(threshold, platform, (phase - 0.3) / 0.35)
      : mix(platform, clear, (phase - 0.65) / 0.35)
  return { position, visible: passenger.direction === 'off' ? u > 0.03 : u < 0.97,
    walking: u > 0 && u < 1, progress: u }
}
