import {
  BoxGeometry, BufferAttribute, CatmullRomCurve3, Color, ConeGeometry, Curve, CylinderGeometry, Euler, IcosahedronGeometry,
  OctahedronGeometry, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { palette } from '../../config/palette'
import { hashSeed } from '../../world/planet'
import { randomStream } from '../../world/resourceClusters'
import type { VegetationKind } from '../../content/vegetation'
import type { ColoredGeometry } from './surfaceModels'

// D-087: the material vegetation of docs/boards/vegetation-preview.html as geometry templates. Local +Y is the ground normal,
// the origin is the ground point and one unit is the preview's planet radius. A template is a list of merged geometries,
// one per palette color and finish, so the view can draw every copy with instanced meshes. Branching plants take a
// growth 0..1 and show one more fork per step; the others switch shape at growth 0.45 and 0.8, like the preview.
// A planet carries up to 400 plants, so every part uses fewer faces than the preview: open rods, low spheres, and
// studs only where no brick sits on them.

/** How a part is lit. Each finish is one material in the view; see `vegetationFinishes`. */
export type Finish = 'matte' | 'gloss' | 'metal' | 'patina' | 'wool' | 'glow' | 'frost' | 'blade' | 'glass'
export interface VegetationPart extends ColoredGeometry { finish: Finish }

export interface FinishLook {
  roughness: number
  metalness?: number
  clearcoat?: number
  clearcoatRoughness?: number
  sheen?: number
  sheenRoughness?: number
  sheenColor?: string
  emissive?: string
  emissiveIntensity?: number
  /** Below 1 the finish is see-through. */
  opacity?: number
  iridescence?: boolean
  flat?: boolean
}

const v = palette.vegetation
export const vegetationFinishes: Record<Finish, FinishLook> = {
  matte: { roughness: 0.8 },
  gloss: { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 },
  metal: { roughness: 0.3, metalness: 0.9 },
  patina: { roughness: 0.45, metalness: 0.55 },
  wool: { roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: v.fur.sheen },
  glow: { roughness: 0.4, emissive: v.metal.glowLight, emissiveIntensity: 1.2 },
  // No clearcoat: fern twigs are so thin that they are seen almost edge-on, where a coat reflects the dark lower half
  // of the environment and outlines every twig in black.
  frost: { roughness: 0.3, emissive: v.ice.frostGlow, emissiveIntensity: 0.35 },
  blade: { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, emissive: v.ice.bladeGlow, emissiveIntensity: 0.1, flat: true },
  glass: { roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, opacity: 0.86, iridescence: true,
    emissive: v.ice.crystalGlow, emissiveIntensity: 0.12, flat: true },
}

const UP = new Vector3(0, 1, 0)
type Random = () => number

class Parts {
  readonly list: VegetationPart[] = []
  add(color: string, finish: Finish, geometry: BufferGeometry) {
    this.list.push({ color, finish, geometry })
    return this
  }
}

// Position and normal only, unindexed, so parts of any kind merge.
function plain(geometry: BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  if (flat !== geometry) geometry.dispose()
  for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name)
  return flat
}

function merged(parts: VegetationPart[]): VegetationPart[] {
  const groups = new Map<string, VegetationPart[]>()
  for (const part of parts) {
    const key = `${part.color}|${part.finish}`
    groups.set(key, [...(groups.get(key) ?? []), part])
  }
  return [...groups.values()].map((group) => {
    const geometry = mergeGeometries(group.map(({ geometry }) => plain(geometry)))
    group.forEach((part) => part.geometry.dispose())
    return { color: group[0].color, finish: group[0].finish, geometry }
  })
}

// An open tapered rod from `a` to `b`: the ends are always hidden in a joint, a leaf or the ground.
function rod(a: Vector3, b: Vector3, r0: number, r1 = r0, sides = 4) {
  const d = b.clone().sub(a)
  return new CylinderGeometry(r1, r0, Math.max(d.length(), 1e-5), sides, 1, true)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, d.normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]

// Value noise in three dimensions, for lumpy felt.
function hash3(x: number, y: number, z: number) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
function valueNoise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const fx = x - xi, fy = y - yi, fz = z - zi
  const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), s = fz * fz * (3 - 2 * fz)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz)
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), w),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), w), s) * 2 - 1
}

/* ------------------------------------------------------------------ branching growth (preview: makeBranches) */
// The structure is drawn from the seed once and can then be shown at any growth 0..1. Level L grows while
// growth × levels runs from L to L + 1, so a seedling is one stem and each stage adds a fork.
interface Segment { from: Vector3; dir: Vector3; len: number; level: number; kids: Segment[]; seed: number }
interface BranchRule {
  levels: number
  len: number
  start?: Vector3
  dir?: Vector3
  kids(level: number, random: Random): number
  childAt?(i: number, n: number, level: number, random: Random): number
  decay(level: number, i: number, n: number, random: Random): number
  turn(dir: Vector3, level: number, i: number, n: number, random: Random): Vector3
}

function makeBranches(random: Random, rule: BranchRule) {
  const segments: Segment[] = []
  const grow = (from: Vector3, dir: Vector3, len: number, level: number): Segment => {
    const segment: Segment = { from, dir, len, level, kids: [], seed: Math.floor(random() * 1e9) }
    segments.push(segment)
    if (level >= rule.levels - 1) return segment
    const n = rule.kids(level, random)
    for (let i = 0; i < n; i += 1) {
      const at = rule.childAt ? rule.childAt(i, n, level, random) : 1
      segment.kids.push(grow(from.clone().addScaledVector(dir, len * at), rule.turn(dir, level, i, n, random),
        len * rule.decay(level, i, n, random), level + 1))
    }
    return segment
  }
  grow(rule.start ?? new Vector3(), rule.dir ?? UP.clone(), rule.len, 0)
  return segments
}

interface BranchDraw {
  rod(from: Vector3, to: Vector3, segment: Segment, f: number): void
  /** Called on every grown end that has not forked yet; `last` is true on the final level. */
  tip?(at: Vector3, segment: Segment, f: number, last: boolean): void
}
function drawBranches(segments: Segment[], growth: number, levels: number, draw: BranchDraw) {
  const g = growth * levels
  for (const segment of segments) {
    const f = Math.min(1, g - segment.level)
    if (f <= 0) continue
    const to = segment.from.clone().addScaledVector(segment.dir, segment.len * f)
    draw.rod(segment.from, to, segment, f)
    const forked = segment.kids.some((kid) => g - kid.level > 0)
    if (draw.tip && !forked) draw.tip(to, segment, f, segment.level === levels - 1)
  }
}

const spreadTurn = (bend: [number, number], toUp = 0.2) => (dir: Vector3, _level: number, i: number, n: number, random: Random) => {
  const side = new Vector3(1, 0, 0).applyAxisAngle(UP, random() * 6.28)
  return dir.clone().applyAxisAngle(side, bend[0] + random() * (bend[1] - bend[0]))
    .applyAxisAngle(UP, (i / n) * Math.PI * 2 + random()).lerp(UP, toUp).normalize()
}

const stageOf = (growth: number) => growth < 0.45 ? 0 : growth < 0.8 ? 1 : 2

/* ------------------------------------------------------------------ rock */
function lichenBase(parts: Parts, random: Random, k: number) {
  for (let i = 0; i < 8; i += 1) {
    const s = (0.009 + random() * random() * 0.016) * k
    parts.add(v.rock.lichen[Math.floor(random() * random() * v.rock.lichen.length)], 'matte',
      new SphereGeometry(1, 6, 2).scale(s, s * 0.3, s * (0.6 + random() * 0.4)).rotateY(random() * 3)
        .translate((random() + random() - 1) * 0.04 * k, 0.001, (random() + random() - 1) * 0.04 * k))
  }
}

// A clump of leaf blobs on one tip; a canopy is the union of the clumps. After the first, blobs are octahedra, which
// read the same inside a canopy at less than half the faces.
function leaves(parts: Parts, at: Vector3, seed: number, size: number, count: number, spread: number, lift: number) {
  const r = randomStream(seed)
  for (let i = 0; i < count; i += 1) {
    const o = new Vector3(r() - 0.5, r() * lift, r() - 0.5).multiplyScalar(size * spread)
    const radius = size * (0.75 + r() * 0.5)
    parts.add(pick(r, v.rock.leaf), 'matte', (i === 0 ? new IcosahedronGeometry(radius, 0) : new OctahedronGeometry(radius * 1.1, 0)).translate(at.x + o.x, at.y + o.y, at.z + o.z))
  }
}

function tree(parts: Parts, random: Random, growth: number) {
  const L = 5
  lichenBase(parts, random, 0.5 + growth * 0.5)
  const segments = makeBranches(random, { levels: L, len: 0.034,
    kids: (l, r) => l === 0 ? 3 : r() > 0.4 ? 3 : 2,
    childAt: (_i, _n, l, r) => l === 0 ? 0.75 + r() * 0.25 : 0.55 + r() * 0.45,
    decay: (_l, _i, _n, r) => 0.7 + r() * 0.1,
    turn: spreadTurn([0.45, 0.8], 0.18) })
  const thick = 0.5 + growth * 0.5
  drawBranches(segments, growth, L, {
    rod: (a, b, s) => parts.add(v.rock.bark, 'matte', rod(a, b, (0.0011 + 0.0012 * (L - s.level)) * thick, (0.0008 + 0.0012 * (L - 1 - s.level)) * thick, s.level < 2 ? 5 : 3)),
    tip: (p, s, f) => leaves(parts, p, s.seed, (0.008 + 0.004 * s.level / L) * (0.4 + 0.6 * f), 2, 1.4, 0.6),
  })
}

function shrub(parts: Parts, random: Random, growth: number) {
  const L = 3
  const stems = 4 + Math.floor(random() * 2)
  for (let s = 0; s < stems; s += 1) {
    const dir = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 0, 1), 1.0 - random() * 0.25).applyAxisAngle(UP, (s / stems) * 6.28 + random() * 0.5)
    const segments = makeBranches(random, { levels: L, len: 0.02 + random() * 0.008, dir,
      kids: (_l, r) => r() > 0.3 ? 3 : 2, childAt: (_i, _n, _l, r) => 0.5 + r() * 0.5,
      decay: () => 0.72 + random() * 0.12, turn: spreadTurn([0.35, 0.7], 0.3) })
    drawBranches(segments, growth, L, {
      rod: (a, b, seg) => parts.add(v.rock.twig, 'matte', rod(a, b, 0.0012 + 0.0007 * (L - seg.level), 0.0009 + 0.0007 * (L - 1 - seg.level), 3)),
      tip: (p, seg, f, last) => {
        const size = 0.0075 * (0.45 + 0.55 * f)
        leaves(parts, p, seg.seed, size, 2, 1.5, 0.5)
        const r = randomStream(seg.seed ^ 0x5bd1)
        if (last && growth > 0.85 && r() > 0.45) parts.add(v.rock.berry, 'gloss', new SphereGeometry(0.0026, 5, 3).translate(p.x, p.y + size, p.z))
      },
    })
  }
}

function flower(parts: Parts, random: Random, growth: number) {
  const L = 3
  for (let i = 0; i < 5; i += 1) {
    parts.add(v.rock.leaf[0], 'matte', new SphereGeometry(1, 6, 3).scale(0.012, 0.0018, 0.004).translate(0.01, 0.001, 0).rotateZ(0.2).rotateY((i / 5) * 6.28 + random()))
  }
  const clumps = 3 + Math.floor(random() * 2)
  for (let c = 0; c < clumps; c += 1) {
    const color = pick(random, v.rock.petal)
    const a = (c / clumps) * 6.28 + random(), d = 0.004 + random() * 0.01
    const segments = makeBranches(random, { levels: L, len: 0.022 + random() * 0.012, start: new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d),
      dir: new Vector3(Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25).normalize(),
      kids: (_l, r) => r() > 0.5 ? 3 : 2, decay: () => 0.5 + random() * 0.15, turn: spreadTurn([0.35, 0.55], 0.35) })
    drawBranches(segments, growth, L, {
      rod: (p0, p1) => parts.add(v.rock.stem, 'matte', rod(p0, p1, 0.0009, 0.0008, 3)),
      tip: (p, seg, f, last) => {
        // A bud until the last fork has grown; then it opens.
        if (!(last && f > 0.98 && growth > 0.8)) {
          parts.add(v.rock.bud, 'matte', new SphereGeometry(0.0022 + 0.001 * f, 5, 3).scale(1, 1.4, 1).translate(p.x, p.y, p.z))
          return
        }
        const r = randomStream(seg.seed), yaw = r() * 6.28
        for (let i = 0; i < 5; i += 1) {
          parts.add(color, 'matte', new SphereGeometry(1, 4, 2).scale(0.0045, 0.001, 0.0028).translate(0.0045, 0, 0).rotateZ(0.35)
            .rotateY(yaw + (i / 5) * 6.28).translate(p.x, p.y, p.z))
        }
        parts.add(v.rock.heart, 'matte', new OctahedronGeometry(0.0018, 0).translate(p.x, p.y + 0.0008, p.z))
      },
    })
  }
}

/* ------------------------------------------------------------------ metal */
function tincap(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  const label = pick(random, v.metal.label)
  const r = 0.026 + random() * 0.006, h = [0.022, 0.06, 0.068][stage] * (0.85 + random() * 0.3)
  const sink = stage === 0 ? -0.004 : 0
  const add = (color: string, finish: Finish, geometry: BufferGeometry) => parts.add(color, finish, geometry.translate(0, sink, 0))
  add(v.metal.tin, 'metal', new CylinderGeometry(r, r, h, 14, 1, true).translate(0, h / 2, 0))
  for (const f of [0.08, 0.92]) add(v.metal.tin, 'metal', new TorusGeometry(r, 0.0018, 3, 14).rotateX(Math.PI / 2).translate(0, h * f, 0))
  if (stage > 0) add(label, 'matte', new CylinderGeometry(r * 1.02, r * 1.02, h * 0.45, 14, 1, true).translate(0, h * 0.5, 0))
  // The lid hangs from a hinge on one edge; a mature can has popped it open, with verdigris leaves curling out.
  const open = stage === 2 ? -2.0 : 0
  const lid = (geometry: BufferGeometry) => geometry.rotateZ(open).translate(r, h, 0)
  add(v.metal.tin, 'metal', lid(new CylinderGeometry(r, r, 0.003, 14).translate(-r, 0.0015, 0)))
  add(v.metal.tin, 'metal', lid(new TorusGeometry(0.006, 0.0012, 3, 8).rotateX(Math.PI / 2).translate(-r * 1.6, 0.004, 0)))
  if (stage === 2) {
    for (let i = 0; i < 3; i += 1) {
      add(v.metal.patina, 'patina', new TorusGeometry(0.014 + random() * 0.006, 0.003, 3, 10, Math.PI * 1.15).scale(1, 1, 0.35)
        .rotateY(Math.PI / 2).translate(0, 0.012, 0).rotateY(i * 2.1 + random()).translate(-r * 0.2, h, 0))
    }
  }
}

class Helix extends Curve<Vector3> {
  constructor(readonly r: number, readonly h: number, readonly turns: number, readonly phase: number) { super() }
  getPoint(t: number, out = new Vector3()) {
    const a = t * this.turns * Math.PI * 2 + this.phase, rr = this.r * (1 - t * 0.6)
    return out.set(Math.cos(a) * rr, t * this.h, Math.sin(a) * rr)
  }
}

function coil(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  const n = [2, 4, 6][stage]
  for (let i = 0; i < n; i += 1) {
    const h = [0.035, 0.07, 0.1][stage] * (0.7 + random() * 0.5)
    const color = random() > 0.4 ? v.metal.steel : v.metal.copper
    const turns = 4 + random() * 3
    const geometry = new TubeGeometry(new Helix(0.007 + random() * 0.004, h, turns, random() * 6), Math.round(turns * 7), 0.0019, 3)
    const a = random() * Math.PI * 2, d = random() * 0.03
    geometry.rotateZ((random() - 0.5) * 0.4).rotateX((random() - 0.5) * 0.4)
    parts.add(color, 'metal', geometry.translate(Math.cos(a) * d, 0, Math.sin(a) * d))
  }
}

function spark(parts: Parts, random: Random, growth: number) {
  const L = 5
  // Jagged forks like a discharge; the lit points are always the newest tips.
  const segments = makeBranches(random, { levels: L, len: 0.03, dir: new Vector3((random() - 0.5) * 0.3, 1, (random() - 0.5) * 0.3).normalize(),
    kids: (_l, r) => r() > 0.5 ? 2 : 3, childAt: (_i, _n, _l, r) => 0.6 + r() * 0.4,
    decay: (_l, _i, _n, r) => 0.6 + r() * 0.2, turn: spreadTurn([0.5, 1.0], 0.12) })
  drawBranches(segments, growth, L, {
    rod: (a, b, s) => parts.add(v.metal.spark, 'metal', rod(a, b, 0.0011 + 0.0011 * (L - s.level), 0.0008 + 0.0011 * (L - 1 - s.level), s.level < 2 ? 4 : 3)),
    tip: (p, _s, f) => parts.add(v.metal.glow, 'glow', new OctahedronGeometry(0.0028 + 0.0015 * f, 0).translate(p.x, p.y, p.z)),
  })
}

/* ------------------------------------------------------------------ plastic */
function brick(parts: Parts, random: Random, growth: number) {
  // Toy bricks on a stud grid: unit u per stud, a brick is 1.2 u tall, a plate a third of that.
  const stage = stageOf(growth)
  const u = 0.008, bh = 0.0096, ph = bh / 3
  const placed: { x0: number; z0: number; w: number; d: number; layer: number; color: string; plate: boolean }[] = []
  const put = (x0: number, z0: number, w: number, d: number, layer: number, color: string, plate = false) => placed.push({ x0, z0, w, d, layer: plate ? -1 : layer, color, plate })
  const green = () => pick(random, v.plastic.crown)
  if (stage === 0) {
    put(-2, -2, 4, 4, 0, v.plastic.base, true); put(-1, -1, 2, 2, 0, v.plastic.trunk); put(-1, -1, 1, 1, 1, green())
  } else {
    put(-3, -3, 6, 6, 0, v.plastic.base, true)
    const trunk = stage === 1 ? 3 : 4
    for (let l = 0; l < trunk; l += 1) put(-1, -1, 2, 2, l, v.plastic.trunk)
    if (stage === 1) {
      put(-2, -1, 2, 2, trunk, green()); put(0, -1, 2, 2, trunk, green()); put(-1, -1, 2, 2, trunk + 1, green())
    } else {
      for (const x of [-3, -1, 1]) for (const z of [-3, -1, 1]) {
        if (!(Math.abs(x) === 3 || x === 1) || !(Math.abs(z) === 3 || z === 1) || random() > 0.5) put(x, z, 2, 2, trunk, green())
      }
      for (const x of [-2, 0]) for (const z of [-2, 0]) put(x, z, 2, 2, trunk + 1, green())
      put(-1, -1, 2, 2, trunk + 2, green())
      put(-1, -1, 1, 1, trunk + 3, v.plastic.bands[0])
      put(2, -3, 1, 1, trunk + 1, v.plastic.bands[0])
      put(-3, 2, 1, 1, trunk + 1, v.plastic.bands[1])
    }
  }
  // A stud only shows where nothing sits on it.
  const covered = new Set<string>()
  for (const b of placed) for (let i = 0; i < b.w; i += 1) for (let j = 0; j < b.d; j += 1) covered.add(`${b.x0 + i},${b.z0 + j},${b.layer}`)
  for (const b of placed) {
    const h = b.plate ? ph : bh, y = b.plate ? 0 : ph + b.layer * bh
    parts.add(b.color, 'gloss', new BoxGeometry(b.w * u * 0.985, h * 0.985, b.d * u * 0.985).translate((b.x0 + b.w / 2) * u, y + h / 2, (b.z0 + b.d / 2) * u))
    for (let i = 0; i < b.w; i += 1) for (let j = 0; j < b.d; j += 1) {
      if (covered.has(`${b.x0 + i},${b.z0 + j},${b.layer + 1}`)) continue
      parts.add(b.color, 'gloss', new CylinderGeometry(0.3 * u, 0.3 * u, 0.2 * u, 6, 1, false).translate((b.x0 + i + 0.5) * u, y + h + 0.1 * u, (b.z0 + j + 0.5) * u))
    }
  }
}

function straw(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  const n = [2, 4, 7][stage], stripes = 7
  for (let i = 0; i < n; i += 1) {
    const h = (0.05 + random() * 0.05) * [0.6, 0.85, 1][stage], color = pick(random, v.plastic.bands)
    const curve = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0, h * 0.5, 0), new Vector3(0, h, 0),
      new Vector3(0.006, h + 0.009, 0), new Vector3(0.022, h + 0.016, 0)], false, 'centripetal')
    const a = random() * Math.PI * 2, d = random() * 0.032
    const tilt = new Euler((random() - 0.5) * 0.35, random() * Math.PI * 2, (random() - 0.5) * 0.35)
    for (let s = 0; s < stripes; s += 1) {
      const sub = Array.from({ length: 4 }, (_, j) => curve.getPoint((s + j / 3) / stripes))
      parts.add(s % 2 ? v.plastic.stripe : color, 'gloss', new TubeGeometry(new CatmullRomCurve3(sub), 3, 0.0032, 5)
        .applyQuaternion(new Quaternion().setFromEuler(tilt)).translate(Math.cos(a) * d, 0, Math.sin(a) * d))
    }
  }
}

function cap(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  const capGeometry = () => new CylinderGeometry(0.012, 0.012, 0.007, 10)
  if (stage === 0) {
    parts.add(pick(random, v.plastic.bands), 'gloss', capGeometry().translate(0, 0.0035, 0).rotateX(0.2))
    return
  }
  const h = stage === 1 ? 0.04 : 0.065
  parts.add(v.plastic.stalk, 'gloss', rod(new Vector3(), new Vector3(0.004, h, 0), 0.0028, 0.0028, 6))
  parts.add(v.plastic.stalk, 'gloss', new SphereGeometry(1, 6, 3).scale(0.012, 0.002, 0.005).translate(0.012, 0, 0).rotateZ(0.5).translate(0.002, h * 0.4, 0))
  const petals = stage === 1 ? 3 : 6, base = Math.floor(random() * 4)
  const head = (geometry: BufferGeometry) => geometry.translate(0.004, h, 0)
  for (let i = 0; i < petals; i += 1) {
    parts.add(v.plastic.bands[(base + i) % 4], 'gloss', head(capGeometry().rotateX(stage === 1 ? 1.2 : 0.45)
      .translate(0, stage === 1 ? 0.008 : 0.003, stage === 1 ? 0.008 : 0.017).rotateY((i / petals) * Math.PI * 2)))
  }
  parts.add(v.plastic.bands[(base + 2) % 4], 'gloss', head(capGeometry().translate(0, 0.004, 0)))
}

/* ------------------------------------------------------------------ fur */
function rosette(parts: Parts, random: Random, color: string, count: number, len: number, width: number, finish: Finish) {
  for (let i = 0; i < count; i += 1) {
    parts.add(color, finish, new SphereGeometry(1, 6, 3).scale(len, 0.0025, width).translate(len * 0.9, 0.002, 0).rotateZ(0.2).rotateY((i / count) * Math.PI * 2 + random()))
  }
}

function edelweiss(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  rosette(parts, random, v.fur.woolLeaf, 6, 0.018, 0.006, 'wool')
  if (stage === 0) return
  const h = stage === 1 ? 0.045 : 0.07
  parts.add(v.fur.woolLeaf, 'wool', rod(new Vector3(), new Vector3(0.003, h, 0), 0.0028, 0.002, 5))
  const head = (geometry: BufferGeometry) => geometry.translate(0.003, h, 0)
  if (stage === 1) {
    parts.add(v.fur.wool, 'wool', head(new SphereGeometry(0.009, 8, 6).scale(1, 1.3, 1)))
    return
  }
  // Nine felted petals, opened to the preview's resting tilt, round a yellow-green heart.
  for (let i = 0; i < 9; i += 1) {
    const yaw = (i / 9) * Math.PI * 2 + random() * 0.2, len = 0.022 + random() * 0.008
    parts.add(v.fur.wool, 'wool', head(new SphereGeometry(1, 8, 4).scale(len, 0.0035, 0.0075).translate(len * 0.95, 0, 0).rotateZ(0.22).rotateY(yaw)))
  }
  for (let i = 0; i < 8; i += 1) {
    const a = random() * 6.28, d = random() * 0.007
    parts.add(v.fur.heart, 'wool', head(new SphereGeometry(0.0035 + random() * 0.002, 5, 3).translate(Math.cos(a) * d, 0.003, Math.sin(a) * d)))
  }
}

function puff(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  rosette(parts, random, v.fur.puffLeaf, 5, 0.022, 0.005, 'wool')
  if (stage === 0) return
  const h = stage === 1 ? 0.05 : 0.085
  parts.add(v.fur.puffLeaf, 'wool', rod(new Vector3(), new Vector3(0.005, h, 0), 0.0018, 0.0014, 5))
  const head = (geometry: BufferGeometry) => geometry.translate(0.005, h, 0)
  if (stage === 1) {
    for (let i = 0; i < 16; i += 1) {
      parts.add(v.fur.floret, 'matte', head(new BoxGeometry(0.012, 0.0012, 0.003).translate(0.006, 0, 0).rotateZ(0.5).rotateY((i / 16) * 6.28)))
    }
    parts.add(v.fur.floretHeart, 'matte', head(new SphereGeometry(0.005, 6, 4)))
    return
  }
  // The seed head: filaments from the core, a tuft at each end, spread evenly on a sphere.
  const N = 44, R = 0.024
  for (let i = 0; i < N; i += 1) {
    const y = 1 - ((i + 0.5) / N) * 2, ring = Math.sqrt(1 - y * y), a = i * 2.39996
    const end = new Vector3(Math.cos(a) * ring * R, y * R, Math.sin(a) * ring * R)
    parts.add(v.fur.seed, 'wool', head(rod(new Vector3(), end, 0.00045, 0.00035, 3)))
    parts.add(v.fur.seed, 'wool', head(new OctahedronGeometry(0.0032, 0).translate(end.x, end.y, end.z)))
  }
  parts.add(v.fur.core, 'matte', head(new SphereGeometry(0.004, 6, 4)))
}

function felt(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  const n = [2, 4, 7][stage], sc = [0.55, 0.8, 1][stage]
  for (let i = 0; i < n; i += 1) {
    const r = (0.014 + random() * 0.012) * sc
    const ball = new IcosahedronGeometry(r, 1)
    ball.deleteAttribute('uv')
    ball.deleteAttribute('normal')
    const geometry = mergeVertices(ball)
    ball.dispose()
    const p = geometry.attributes.position
    const at = new Vector3()
    for (let j = 0; j < p.count; j += 1) {
      at.fromBufferAttribute(p, j)
      at.multiplyScalar(1 + valueNoise(at.x * 300, at.y * 300, at.z * 300) * 0.18)
      p.setXYZ(j, at.x, at.y, at.z)
    }
    geometry.computeVertexNormals()
    const a = random() * 6.28, d = random() * 0.022 * sc
    parts.add(pick(random, v.fur.felt), 'wool', geometry.translate(Math.cos(a) * d, r * 0.8 + (i > 3 ? r * 0.9 : 0), Math.sin(a) * d))
  }
}

/* ------------------------------------------------------------------ ice */
function fern(parts: Parts, random: Random, growth: number) {
  // Frost on a window: each frond forks at 60°, three pairs of side fronds per segment, one level per growth step.
  // The last level forks once on each side instead of three times, which keeps a planet of ferns affordable.
  const L = 4
  for (let i = 0; i < 3; i += 1) {
    const yaw = (i / 3) * Math.PI * 2 + random() * 0.5
    const side = new Vector3(0, 0, 1).applyAxisAngle(UP, yaw)
    const at = [0.3, 0.3, 0.55, 0.55, 0.8, 0.8]
    const segments = makeBranches(random, { levels: L, len: 0.06 * (0.8 + random() * 0.4), dir: new Vector3(0.45, 1, 0).normalize().applyAxisAngle(UP, yaw),
      kids: (l) => l < L - 2 ? 6 : 2, childAt: (k, n) => n === 6 ? at[k] : 0.55 + k * 0.25, decay: (_l, k, n) => 0.42 * (1.1 - (n === 6 ? at[k] : 0.55 + k * 0.25) * 0.4),
      turn: (dir, _l, k) => dir.clone().applyAxisAngle(side, (k % 2 ? 1 : -1) * Math.PI / 3) })
    drawBranches(segments, growth, L, {
      rod: (a, b, s) => parts.add(v.ice.frost, 'frost', rod(a, b, 0.0009 + (L - 1 - s.level) * 0.0005, 0.0006 + (L - 1 - s.level) * 0.0004, 3)),
    })
  }
}

/** The snow apron under a stand of penitentes, in template units: half-widths across and along the sun's path.
 * 0.8 of the preview's, because a planet's stands are closer together than the preview's and the aprons would merge. */
export function penitenteApron(growth: number) {
  const stage = stageOf(growth)
  return { across: (0.026 + [3, 5, 6][stage] * 0.0055) * 0.8, along: (0.018 + [1, 2, 3][stage] * 0.01) * 0.8 }
}

function penitente(parts: Parts, random: Random, growth: number) {
  // Real penitentes: thin blades in rows across the sun's path, every blade leaning toward the star. The template leans
  // toward local +Z and the view turns each stand so +Z points at the sun. Blue at the root, white above.
  const stage = stageOf(growth)
  const lean = new Quaternion().setFromUnitVectors(UP, UP.clone().addScaledVector(new Vector3(0, 0, 1), 0.5).normalize())
  const rows = [1, 2, 3][stage], per = [3, 5, 6][stage], hs = [0.5, 0.78, 1][stage], split = 0.45
  for (let r = 0; r < rows; r += 1) for (let i = 0; i < per; i += 1) {
    const across = i - (per - 1) / 2, mid = 1 - (Math.abs(across) / (per / 2 + 0.5)) * 0.5
    const h = (0.034 + random() * 0.018) * mid * hs * (1 - r * 0.12), w = h * (0.2 + random() * 0.05)
    const turn = (random() - 0.5) * 0.3
    const x = across * 0.0105 + (random() - 0.5) * 0.003, z = (r - (rows - 1) / 2) * 0.017 + (random() - 0.5) * 0.003
    const place = (geometry: BufferGeometry) => geometry.rotateY(Math.PI / 4).scale(w, h, w * 0.32).rotateY(turn).applyQuaternion(lean).translate(x, -0.002, z)
    parts.add(v.ice.blade, 'blade', place(new CylinderGeometry(1 - split, 1, split, 4, 1, true).translate(0, split / 2, 0)))
    parts.add(v.ice.bladeTip, 'blade', place(new ConeGeometry(1 - split, 1 - split, 4, 1, true).translate(0, split + (1 - split) / 2, 0)))
  }
}

// A hexagonal ice crystal: a slightly tapering six-sided prism with a pyramid point, white at the root, tinted above.
function crystal(parts: Parts, len: number, r: number, tip: string, position: Vector3, tilt: number, yaw: number) {
  const q = new Quaternion().setFromEuler(new Euler(tilt, yaw, 0, 'YXZ'))
  const place = (geometry: BufferGeometry) => geometry.applyQuaternion(q).translate(position.x, position.y, position.z)
  const low = len * 0.4, body = len * 0.74, rMid = r - (r - r * 0.88) * (low / body)
  parts.add(v.ice.crystal, 'glass', place(new CylinderGeometry(rMid, r, low, 6, 1, true).translate(0, low / 2, 0)))
  parts.add(tip, 'glass', place(new CylinderGeometry(r * 0.88, rMid, body - low, 6, 1, true).translate(0, low + (body - low) / 2, 0)))
  parts.add(tip, 'glass', place(new ConeGeometry(r * 0.88, len * 0.26, 6, 1, true).translate(0, len * 0.87, 0)))
}

function prism(parts: Parts, random: Random, growth: number) {
  const stage = stageOf(growth)
  const tint = random() > 0.5 ? v.ice.tint[0] : v.ice.tint[1]
  // A little rosette of crystals at the root, at every stage.
  for (let i = 0; i < 3; i += 1) {
    const a = i * 2.1 + random()
    crystal(parts, 0.009 + random() * 0.006, 0.0022, tint, new Vector3(Math.cos(a) * 0.005, 0, Math.sin(a) * 0.005), 0.55 + random() * 0.3, a + Math.PI / 2)
  }
  if (stage === 0) return
  const h = stage === 1 ? 0.028 : 0.042, head = new Vector3(0, h * 0.95, 0)
  crystal(parts, h, 0.0021, v.ice.stalk, new Vector3(), 0, 0)
  const outer = stage === 1 ? 0.014 : 0.026
  for (let i = 0; i < 6; i += 1) crystal(parts, outer * (0.9 + random() * 0.2), stage === 1 ? 0.0028 : 0.0034, tint, head, stage === 1 ? 0.22 : 1.08, (i / 6) * Math.PI * 2)
  if (stage === 2) {
    for (let i = 0; i < 6; i += 1) crystal(parts, 0.016 * (0.9 + random() * 0.2), 0.0026, v.ice.crystal, head, 0.58, ((i + 0.5) / 6) * Math.PI * 2)
    for (let i = 0; i < 3; i += 1) crystal(parts, 0.009 + random() * 0.004, 0.0018, tint, head, 0.12 + random() * 0.1, random() * 6.28)
  }
}

const builders: Record<VegetationKind, (parts: Parts, random: Random, growth: number) => void> = {
  tree, shrub, flower, tincap, coil, spark, brick, straw, cap, edelweiss, puff, felt, fern, penitente, prism,
}

/** One plant shape at one growth, seeded by `key`. Parts are merged per color and finish. */
export function vegetationGeometries(kind: VegetationKind, key: string, growth = 1): VegetationPart[] {
  const parts = new Parts()
  builders[kind](parts, randomStream(hashSeed(`${key}:${kind}`)), growth)
  return merged(parts.list)
}

/** A template's parts merged per finish, each part's palette color written into a `color` attribute (linear). */
export function paintedGeometries(parts: VegetationPart[]) {
  const groups = new Map<Finish, BufferGeometry[]>()
  const color = new Color()
  for (const part of parts) {
    color.set(part.color)
    const count = part.geometry.attributes.position.count
    const values = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) values.set([color.r, color.g, color.b], i * 3)
    const geometry = part.geometry.clone()
    geometry.setAttribute('color', new BufferAttribute(values, 3))
    groups.set(part.finish, [...(groups.get(part.finish) ?? []), geometry])
  }
  return [...groups].map(([finish, geometries]) => {
    const geometry = mergeGeometries(geometries)
    geometries.forEach((g) => g.dispose())
    geometry.computeBoundingSphere()
    return { finish, geometry }
  })
}

export const triangleCount = (parts: { geometry: BufferGeometry }[]) =>
  parts.reduce((sum, { geometry }) => sum + (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3, 0)
