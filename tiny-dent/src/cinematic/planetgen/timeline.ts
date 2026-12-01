import { tuning } from '../../config/tuning'
import type { PlanetConfig, PlanetShape } from '../../world/planet'
import type { SurfaceKind } from '../../content/surfaces'

/**
 * D-121: the B01 planet-generation sequence. A base rock planet (the home config) stands in the middle; the generator's
 * real variables come in one at a time, each swept through its real range while the others stay at the base, and each
 * planet shown is a real regeneration. Continuous variables move in steps, because a regeneration takes 0.3-0.5 s and
 * every planet shown is built ahead of time.
 */
export type Variable = 'size' | 'relief' | 'shape' | 'material' | 'resources'
export const variables: Variable[] = ['size', 'relief', 'shape', 'material', 'resources']

/** The home planet's seed: every planet in the sequence is generated from it. */
export const SEED = '1380'

export interface Segment { id: 'intro' | Variable | 'outro'; start: number; end: number }
export const segments: Segment[] = [
  { id: 'intro', start: 0, end: 3.4 },
  { id: 'size', start: 3.4, end: 8.6 },
  { id: 'relief', start: 8.6, end: 13.2 },
  { id: 'shape', start: 13.2, end: 18.2 },
  { id: 'material', start: 18.2, end: 22.6 },
  { id: 'resources', start: 22.6, end: 27.2 },
  { id: 'outro', start: 27.2, end: 29.2 },
]
export const duration = segments[segments.length - 1].end

/** The fixed camera, and the planet's turn about y (radians a second); B02 opens on the last frame these make (D-122). */
export const view = { position: [0.35, 1.8, 11.2] as [number, number, number], lookAt: [0.35, 0, 0] as [number, number, number], fov: 36 }
export const spinRate = 0.15

export const base: PlanetConfig = { ...tuning.planets.home }
const { radius: [rMin, rMax], relief: [eMin, eMax], minerals: [mMin, mMax], shapes, surfaces, smoothBelow } = tuning.planets

const steps = (min: number, max: number, n: number) => Array.from({ length: n }, (_, i) => +(min + (max - min) * i / (n - 1)).toFixed(4))
export const sizeSteps = [...new Set([...steps(rMin, rMax, 8), base.radius])].sort((a, b) => a - b)
export const reliefSteps = steps(eMin, eMax, 6)
export const shapeSteps = shapes as readonly PlanetShape[]
export const materialSteps = surfaces as readonly SurfaceKind[]

const nearest = (list: number[], value: number) => list.reduce((best, v) => Math.abs(v - value) < Math.abs(best - value) ? v : best, list[0])
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k) }
/** Piecewise path through `points` ([time, value]), easing between them. */
function path(points: [number, number][], t: number) {
  if (t <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [t0, v0] = points[i - 1], [t1, v1] = points[i]
    if (t <= t1) return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0))
  }
  return points[points.length - 1][1]
}

export const segmentAt = (t: number) => segments.find(s => t >= s.start && t < s.end) ?? segments[segments.length - 1]

export interface Frame {
  segment: Segment
  /** The seed of the planet on screen. */
  seed: string
  /** Which variable is highlighted, if any. */
  active: Variable | null
  /** Variables whose row is on screen: those already introduced. */
  shown: Variable[]
  /** The config the planet on screen was generated from. */
  config: PlanetConfig
  /** The slider positions shown, 0..1 of each real range (sliders move smoothly; the planet follows in steps). */
  slider: { size: number; relief: number; resources: number }
  /** How far the ground has turned to wire, 0 solid to 1 wire with the deposits showing. */
  xray: number
  /** The opening fade, 0..1 each: the planet first, then the left column, then the code. */
  appear: { planet: number; left: number; code: number }
  /** Seconds into the active segment, 0..1, for UI entrances. */
  progress: number
}

export function frameAt(t: number): Frame {
  const segment = segmentAt(t)
  const local = t - segment.start, span = segment.end - segment.start
  const active = (variables as string[]).includes(segment.id) ? segment.id as Variable : null
  const index = active ? variables.indexOf(active) : segment.id === 'outro' ? variables.length : -1
  const shown = variables.slice(0, index + 1)
  const config: PlanetConfig = { ...base }
  const slider = { size: (base.radius - rMin) / (rMax - rMin), relief: (base.relief - eMin) / (eMax - eMin), resources: (base.minerals - mMin) / (mMax - mMin) }
  let xray = 0
  const seed = SEED
  if (active === 'size') {
    const r = path([[0.4, base.radius], [2.0, rMin], [4.0, rMax], [span, rMax]], local)
    slider.size = (r - rMin) / (rMax - rMin)
    config.radius = nearest(sizeSteps, r)
  } else if (active === 'relief') {
    const e = path([[0.4, base.relief], [1.6, eMin], [3.4, eMax], [span, eMax]], local)
    slider.relief = (e - eMin) / (eMax - eMin)
    const step = nearest(reliefSteps, e)
    // The generator's own rule: a planet rougher than nothing but below `smoothBelow` is made exactly smooth.
    config.relief = step < smoothBelow ? 0 : step
  } else if (active === 'shape') {
    const each = span / (shapeSteps.length + 0.5)
    const i = Math.min(shapeSteps.length - 1, Math.floor(Math.max(0, local - 0.3) / each))
    config.shape = shapeSteps[i]
    // Only spheres carry relief (D-058); the other solids are bare geometry.
    if (config.shape !== 'sphere') { config.relief = 0; slider.relief = 0 }
  } else if (active === 'material') {
    const each = span / (materialSteps.length + 0.3)
    config.surface = materialSteps[Math.min(materialSteps.length - 1, Math.floor(Math.max(0, local - 0.3) / each))]
  } else if (active === 'resources') {
    const m = path([[0.6, mMin], [3.4, mMax], [span, mMax]], local)
    slider.resources = (m - mMin) / (mMax - mMin)
    config.minerals = +m.toFixed(2)
    xray = smooth(local / 0.7)
  }
  if (segment.id === 'outro') xray = 1 - smooth(local / 1)
  const appear = { planet: smooth(t / 1.0), left: smooth((t - 0.15) / 0.7), code: smooth((t - 0.3) / 0.7) }
  return { segment, seed, active, shown, config, slider, xray, appear, progress: clamp01(local / span) }
}

/** The key a pre-built planet is stored under: its seed (which seeds the noise) and everything but the minerals, which only move the deposits. */
export const worldKey = (seed: string, c: PlanetConfig) => `${seed}|${c.radius}|${c.relief}|${c.shape}|${c.surface}`

/** Every planet the sequence shows, to build before it plays. */
export function configsNeeded(): { seed: string; config: PlanetConfig }[] {
  const seen = new Map<string, { seed: string; config: PlanetConfig }>()
  for (let t = 0; t <= duration; t += 1 / 30) { const f = frameAt(t); seen.set(worldKey(f.seed, f.config), { seed: f.seed, config: f.config }) }
  return [...seen.values()]
}
