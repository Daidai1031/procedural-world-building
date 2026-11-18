import type { NavEdge, NavGraph } from '../graph/surfaceGraph'
import { tuning } from '../config/tuning'
import { HALF, distance, scale, surfaceRadius, unit, type Vec3 } from './geometry'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'

// Creature footprints are shallow dents in the ground. A print that lands on another is not drawn again above it;
// the one already there is pressed deeper.

type DensityAt = (x: number, y: number, z: number) => number
type Ground = { densityAt: DensityAt; waterRadius?: number; chunks?: readonly { mesh: { positions: Float32Array } }[] }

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
/** The soil a foot pushes aside, as a share of how deep it sank, and how far out it reaches (times the print). */
const PILE = 0.8
const RIDGE_AT = 1.55
const SKIRT_AT = 2.3

export const footprintDepth = (overlaps: number) => Math.min(DENT_CAP, DENT + EXTRA * Math.max(0, overlaps))

// `densityAt` answers with the nearest sample, so it is a staircase: a zero crossing found on it lands on a voxel face,
// up to half a voxel above or below the mesh that is drawn (a print then floats). The mesh puts its vertices where the
// samples, blended linearly, cross zero, so read the field the same way.
export function smoothDensity(densityAt: DensityAt, x: number, y: number, z: number) {
  const spacing = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1)
  const gx = (x + HALF) / spacing, gy = y / spacing, gz = (z + HALF) / spacing
  const x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz)
  const fx = gx - x0, fy = gy - y0, fz = gz - z0
  const at = (i: number, j: number, k: number) => densityAt(i * spacing - HALF, j * spacing, k * spacing - HALF)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const edge = (j: number, k: number) => lerp(at(x0, j, k), at(x0 + 1, j, k), fx)
  const face = (k: number) => lerp(edge(y0, k), edge(y0 + 1, k), fy)
  return lerp(face(z0), face(z0 + 1), fz)
}

// The density surface along a direction. `surfaceRadius` stops on a solid sample, which can sit inside the mesh
// or, once a print is lifted off it, leave the print in the air. This walks to the zero crossing.
export function shellRadius(densityAt: DensityAt, direction: Vec3) {
  const spacing = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1)
  const solid = surfaceRadius(densityAt, direction)
  if (solid <= 0.5) return 0
  let inside = solid
  let outside = Math.min(HALF - spacing, solid + spacing / 2)
  const sample = (r: number) => smoothDensity(densityAt, direction[0] * r, direction[1] * r + HALF, direction[2] * r)
  for (let i = 0; i < 4 && sample(inside) >= 0; i += 1) {
    outside = inside
    inside -= spacing / 2
  }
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

// The ground as it is drawn. Far chunks are meshed coarser than the field they came from, so the field alone still leaves
// a print a hair above or below them; the triangles on screen are the only thing a print has to sit on.
const boxes = new WeakMap<Float32Array, number[]>()
function boxOf(positions: Float32Array) {
  let box = boxes.get(positions)
  if (box) return box
  box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 3) {
    const y = positions[i + 1] - HALF
    box[0] = Math.min(box[0], positions[i]); box[3] = Math.max(box[3], positions[i])
    box[1] = Math.min(box[1], y); box[4] = Math.max(box[4], y)
    box[2] = Math.min(box[2], positions[i + 2]); box[5] = Math.max(box[5], positions[i + 2])
  }
  boxes.set(positions, box)
  return box
}

/** Does the ray from the planet centre along `d` pass through the box? */
function rayHitsBox(d: Vec3, box: number[]) {
  let near = 0, far = Infinity
  for (let axis = 0; axis < 3; axis += 1) {
    if (Math.abs(d[axis]) < 1e-9) { if (box[axis] > 0 || box[axis + 3] < 0) return false; continue }
    const a = box[axis] / d[axis], b = box[axis + 3] / d[axis]
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b))
  }
  return near <= far
}

/** How far from the centre the drawn mesh crosses `direction`, taking the crossing nearest `near`; null when none is close. */
export function meshRadius(chunks: readonly { mesh: { positions: Float32Array } }[], direction: Vec3, near: number, reach = 0.2) {
  let best: number | null = null
  const [dx, dy, dz] = direction
  for (const { mesh } of chunks) {
    const p = mesh.positions
    if (p.length === 0 || !rayHitsBox(direction, boxOf(p))) continue
    for (let i = 0; i + 8 < p.length; i += 9) {
      const ax = p[i], ay = p[i + 1] - HALF, az = p[i + 2]
      const e1x = p[i + 3] - ax, e1y = p[i + 4] - HALF - ay, e1z = p[i + 5] - az
      const e2x = p[i + 6] - ax, e2y = p[i + 7] - HALF - ay, e2z = p[i + 8] - az
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x
      const det = e1x * px + e1y * py + e1z * pz
      if (Math.abs(det) < 1e-12) continue
      const u = (-ax * px - ay * py - az * pz) / det
      if (u < 0 || u > 1) continue
      const qx = -ay * e1z + az * e1y, qy = -az * e1x + ax * e1z, qz = -ax * e1y + ay * e1x
      const v = (dx * qx + dy * qy + dz * qz) / det
      if (v < 0 || u + v > 1) continue
      const t = (e2x * qx + e2y * qy + e2z * qz) / det
      if (Math.abs(t - near) <= reach && (best === null || Math.abs(t - near) < Math.abs(best - near))) best = t
    }
  }
  return best
}

export interface Footprint {
  /** The bottom of the dent, `depth` under the ground. */
  center: Vec3
  /** The same spot at ground level. The bottom itself is under the drawn terrain, so a print is drawn with this one, dark. */
  floor: Vec3
  /** The lip of the dent, level with the ground. */
  rim: Vec3[]
  /** The soil pushed up beside the dent: higher than the ground, most of all along the two flanks. */
  ridge: Vec3[]
  /** Where that soil settles back to the ground. */
  skirt: Vec3[]
  depth: number
  overlaps: number
}

interface Stamp { normal: Vec3; side: Vec3; forward: Vec3; shell: number; overlaps: number }

export function planFootprints(world: Ground, graph: NavGraph, edges: readonly NavEdge[]): Footprint[] {
  const ground = (direction: Vec3) => {
    const field = shellRadius(world.densityAt, direction)
    return field > 0.5 && world.chunks ? meshRadius(world.chunks, direction, field) ?? field : field
  }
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
      const shell = ground(normal)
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
    // One ring of eight points around the print, `reach` times its size, each laid on the ground and then raised by `lift`.
    const ring = (reach: number, lift: (flank: number) => number) => {
      const points: Vec3[] = []
      for (let i = 0; i < 8; i += 1) {
        const angle = i * Math.PI / 4
        const offset: Vec3 = [0, 1, 2].map(axis =>
          (stamp.side[axis] * Math.cos(angle) * ACROSS + stamp.forward[axis] * Math.sin(angle) * ALONG) * reach) as Vec3
        const dir = unit([0, 1, 2].map(axis => stamp.normal[axis] * stamp.shell + offset[axis]) as Vec3)
        points.push(scale(dir, (ground(dir) || stamp.shell) + lift(Math.abs(Math.cos(angle)))))
      }
      return points
    }
    const rim = ring(1, () => RIM_LIFT)
    // The soil that came out of the dent goes beside it, a little more on the two flanks than at heel and toe.
    const ridge = ring(RIDGE_AT, flank => RIM_LIFT + PILE * depth * (0.5 + 0.5 * flank))
    const skirt = ring(SKIRT_AT, () => RIM_LIFT)
    return { center: scale(stamp.normal, stamp.shell - depth), floor: scale(stamp.normal, stamp.shell + RIM_LIFT), rim, ridge, skirt, depth, overlaps: stamp.overlaps }
  })
}
