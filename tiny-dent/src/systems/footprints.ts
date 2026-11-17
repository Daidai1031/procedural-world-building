import type { NavEdge, NavGraph } from '../graph/surfaceGraph'
import { tuning } from '../config/tuning'
import { HALF, distance, scale, surfaceRadius, unit, type Vec3 } from './geometry'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'

// Creature footprints are shallow dents in the ground. A print that lands on another is not drawn again above it;
// the one already there is pressed deeper.

type DensityAt = (x: number, y: number, z: number) => number
type Ground = { densityAt: DensityAt; waterRadius?: number }

const STEP = 0.14
const FOOT = 0.025
const ACROSS = 0.013
const ALONG = 0.026
/** Just clear of the mesh, so the lip of a dent does not flicker. */
const RIM_LIFT = 0.003
/** Closer than this, two prints are the same step piled up. */
const SAME_STEP = 0.04
const DENT = 0.008
const EXTRA = 0.01
const DENT_CAP = 0.028

export const footprintDepth = (overlaps: number) => Math.min(DENT_CAP, DENT + EXTRA * Math.max(0, overlaps))

// The density surface along a direction. `surfaceRadius` stops on a solid sample, which can sit inside the mesh
// or, once a print is lifted off it, leave the print in the air. This walks to the zero crossing.
export function shellRadius(densityAt: DensityAt, direction: Vec3) {
  const spacing = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1)
  const solid = surfaceRadius(densityAt, direction)
  if (solid <= 0.5) return 0
  let inside = solid
  let outside = Math.min(HALF - spacing, solid + spacing / 2)
  const sample = (r: number) => densityAt(direction[0] * r, direction[1] * r + HALF, direction[2] * r)
  for (let i = 0; i < 4 && sample(outside) < 0; i += 1) {
    inside = outside
    outside = Math.min(HALF - spacing, outside + spacing / 2)
  }
  for (let i = 0; i < 8; i += 1) {
    const mid = (inside + outside) / 2
    if (sample(mid) < 0) inside = mid
    else outside = mid
  }
  return (inside + outside) / 2
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export interface Footprint {
  center: Vec3
  rim: Vec3[]
  depth: number
  overlaps: number
}

interface Stamp { normal: Vec3; side: Vec3; forward: Vec3; shell: number; overlaps: number }

export function planFootprints(world: Ground, graph: NavGraph, edges: readonly NavEdge[]): Footprint[] {
  const stamps: Stamp[] = []
  for (const edge of edges) {
    const a = graph.nodes[edge.a].pos, b = graph.nodes[edge.b].pos
    const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    const steps = Math.max(1, Math.floor(edge.len / STEP))
    for (let step = 0; step < steps; step += 1) {
      const t = (step + 0.5) / steps
      const centre: Vec3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
      const side = unit(cross(along, unit(centre)))
      const foot = step % 2 ? FOOT : -FOOT
      const normal = unit(centre.map((value, axis) => value + side[axis] * foot) as Vec3)
      const shell = shellRadius(world.densityAt, normal)
      if (shell <= 0.5 || (world.waterRadius && shell <= world.waterRadius)) continue
      stamps.push({ normal, side, forward: unit(cross(normal, side)), shell, overlaps: 0 })
    }
  }
  const bins = new Map<string, number[]>()
  const kept: Stamp[] = []
  const keyAt = (p: Vec3, ox = 0, oy = 0, oz = 0) =>
    `${Math.floor(p[0] / SAME_STEP) + ox},${Math.floor(p[1] / SAME_STEP) + oy},${Math.floor(p[2] / SAME_STEP) + oz}`
  for (const stamp of stamps) {
    const at = scale(stamp.normal, stamp.shell)
    let host = -1
    for (let z = -1; z <= 1 && host < 0; z += 1) for (let y = -1; y <= 1 && host < 0; y += 1) for (let x = -1; x <= 1 && host < 0; x += 1) {
      for (const index of bins.get(keyAt(at, x, y, z)) ?? []) {
        if (distance(at, scale(kept[index].normal, kept[index].shell)) <= SAME_STEP) { host = index; break }
      }
    }
    if (host >= 0) kept[host].overlaps += 1
    else {
      const list = bins.get(keyAt(at))
      if (list) list.push(kept.length)
      else bins.set(keyAt(at), [kept.length])
      kept.push(stamp)
    }
  }
  return kept.map(stamp => {
    const depth = footprintDepth(stamp.overlaps)
    const rim: Vec3[] = []
    for (let i = 0; i < 8; i += 1) {
      const angle = i * Math.PI / 4
      const offset: Vec3 = [0, 1, 2].map(axis =>
        stamp.side[axis] * Math.cos(angle) * ACROSS + stamp.forward[axis] * Math.sin(angle) * ALONG) as Vec3
      const dir = unit([0, 1, 2].map(axis => stamp.normal[axis] * stamp.shell + offset[axis]) as Vec3)
      const shell = shellRadius(world.densityAt, dir) || stamp.shell
      rim.push(scale(dir, shell + RIM_LIFT))
    }
    return { center: scale(stamp.normal, stamp.shell - depth), rim, depth, overlaps: stamp.overlaps }
  })
}
