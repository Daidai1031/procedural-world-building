import {
  Box3, BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, MathUtils, Mesh,
  LatheGeometry, MeshStandardMaterial, Path, Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
  type BufferGeometry, type Material,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { palette } from '../../config/palette'
import { residentGuide, type ClayKind } from '../../content/residentGuide'
import { UP, ease, finish, hash3, makeEye, makeLegs, mesh, mulberry, pebble, seg, shade, type ClayEye, type Paint } from './clayResidents'
import { ACTIONS, capHop, type ClayAction } from './clayActions'
import { tuning } from '../../config/tuning'
import type { ResidentKit, ResidentModel, ResidentPose } from './residents'

// D-093: the five clay residents of docs/boards/creatures-clay.html, its BUILD functions ported line for line. Each takes
// v = { variant, color, size, seed }, which the game draws from the resident's body seed exactly as the HTML's reroll()
// draws them from Math.random. The HTML's `c.root` is the `act` group here.

const { clay } = palette.resident

/** One individual's look: which of three variants, which palette colour, how big, and the seed of its details. */
export interface ClayLook { variant: number; color: number; size: number; seed: number }

/** The HTML's reroll(), with the body seed's random stream in place of Math.random. */
export function clayLook(kind: ClayKind, seed: number): ClayLook {
  const r = mulberry(seed)
  return {
    variant: Math.floor(r() * 3),
    color: Math.floor(r() * residentGuide[kind].palette.length),
    size: +(0.82 + r() * 0.36).toFixed(2),
    seed: 1 + Math.floor(r() * 999),
  }
}

const tone = (kind: ClayKind, v: ClayLook) => residentGuide[kind].palette[v.color].color
function shuffle<T>(arr: readonly T[], rnd: () => number) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

interface Cap { g: Group; rest: Vector3; y0: number; h: number; r: number }
interface YarnEnd { g: Group; n: Vector3; ph: number }
interface Puff { m: Mesh; dir: Vector3; sp: number }

/** What a build hands to the idle loop and the actions (step 4), as the HTML's builders return it. */
export interface ClayRig {
  act: Group
  body: Group
  /** The body's rest height, so actions that sit or squash return to the right place. */
  by: number
  eyes: ClayEye[]
  legs: Group[]
  /** How long a leg is: sitting lowers the body by this much. */
  legLen: number
  hide: (h: number, t: number) => void
  sprout?: Group
  spin?: Group; bolt?: Group; sides?: number; edgeR?: number; nail?: boolean
  wobble?: Cap[]; top?: Cap
  core?: Group; cy?: number; ends?: YarnEnd[]
  crown?: Group; crystals?: Group[]; puddle?: Mesh; vapor?: Puff[]; vaporMat?: MeshStandardMaterial
  /** Materials this individual owns (the crown's vapour fades on its own). */
  own: Material[]
}

type Build = (act: Group, v: ClayLook, paint: Paint, kit: ResidentKit) => Omit<ClayRig, 'act' | 'own'> & { own?: Material[] }

/** A closed lid with a rolled lip and an open underside, all in one continuous shell. */
function capShell(r: number, h: number) {
  const flutes = 16
  const profile = [
    [0, h], [r * 0.6, h], [r * 0.9, h],
    [r * 0.96, h - 0.004], [r * 0.992, h - 0.012], [r, h - 0.024],
    [r * 1.005, h * 0.65], [r * 1.012, h * 0.35],
    [r * 1.025, 0.024], [r * 1.03, 0.014], [r * 1.018, 0.004],
    [r * 0.985, 0], [r * 0.95, 0.005], [r * 0.94, 0.016],
    [r * 0.94, h - 0.035], [r * 0.91, h - 0.026],
    [r * 0.6, h - 0.026], [0, h - 0.026],
  ].reverse().map(([x, y]) => new Vector2(x, y))
  const geo = new LatheGeometry(profile, flutes * 6)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const rad = Math.hypot(x, z)
    if (rad < r * 0.98) continue
    const along = y / h
    const skirt = ease((along - 0.08) / 0.12) * (1 - ease((along - 0.8) / 0.14))
    const lobe = Math.cos(Math.atan2(z, x) * flutes)
    const ridge = lobe > 0 ? lobe ** 2.4 : 0
    const next = rad + r * 0.045 * skirt * ridge
    p.setXYZ(i, x * next / rad, y, z * next / rad)
  }
  // Weld the lathe seam before computing normals so the highlight stays continuous.
  return finish(mergeVertices(geo.deleteAttribute('normal').deleteAttribute('uv')), { lumps: 0.0015 })
}

const BUILD: Record<ClayKind, Build> = {
  facet(act, v, paint) {
    const col = tone('facet', v) as string
    const body = new Group(); body.position.y = 0.06; act.add(body)
    mesh(pebble(0.42, 1.12, 0.86, 1, 11 + v.seed % 7).translate(0, 0.36, 0), paint(col), body)
    // A little moss cap, and the hairdo: one, two or three leaves on a short stem.
    mesh(pebble(0.2, 1.2, 0.32, 1, 4).translate(-0.04, 0.68, -0.05), paint(clay.mossCap), body)
    const sprout = new Group(); sprout.position.set(0.02, 0.72, 0); body.add(sprout)
    const leafCol = clay.leaf
    const n = v.variant + 1, stem = [0.15, 0.12, 0.09][v.variant]
    mesh(finish(new CylinderGeometry(0.012, 0.016, stem, seg(0.4)).translate(0, stem / 2, 0)), paint(clay.sproutStem), sprout)
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? 0.5 : n === 2 ? (i ? Math.PI : 0) + 0.3 : i / 3 * Math.PI * 2 + 0.5
      const lift = n === 1 ? 0.75 : n === 2 ? 0.55 : 0.35, L = n === 3 ? 0.11 : 0.135
      const leaf = new Group(); leaf.position.y = stem; leaf.rotation.set(0, a, lift, 'YXZ'); sprout.add(leaf)
      // A leaf is a flattened bean with a raised tip.
      mesh(finish(new SphereGeometry(1, seg(0.8), seg(0.5))).scale(L, 0.022, L * 0.55).translate(L * 0.95, 0, 0), paint(leafCol[i % 3]), leaf)
    }
    const eyes = [makeEye(paint, body, 0.105, -0.15, 0.44, 0.38), makeEye(paint, body, 0.105, 0.15, 0.44, 0.38)]
    const legs = makeLegs(paint, act, shade(col, 0.72))
    return { body, by: 0.06, eyes, legs, legLen: 0.2, sprout, hide(h) { body.position.y = 0.06 - 0.2 * h; legs.forEach(l => l.scale.y = Math.max(0.01, 1 - h)); sprout.scale.setScalar(1 - 0.5 * h) } }
  },
  sentinel(act, v, paint) {
    const col = tone('sentinel', v) as string, dark = shade(col, 0.62), light = shade(col, 1.25)
    const nail = v.variant === 2
    const by = nail ? 0.2 : 0.22
    const body = new Group(); body.position.y = by; act.add(body)
    const spin = new Group(); spin.position.y = nail ? 0.38 : 0.42; body.add(spin)
    let eye: ClayEye, bolt: Group, sides: number | undefined, edgeR: number | undefined
    if (!nail) {
      // Hex nut, or a square nut: same build, different number of sides.
      sides = v.variant === 1 ? 4 : 6
      const R = sides === 4 ? 0.4 : 0.42, off = sides === 4 ? Math.PI / 4 : Math.PI / 6
      const shape = new Shape()
      for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2 + off; if (i) shape.lineTo(Math.cos(a) * R, Math.sin(a) * R); else shape.moveTo(Math.cos(a) * R, Math.sin(a) * R) }
      const hole = new Path(); hole.absarc(0, 0, 0.2, 0, Math.PI * 2, true); shape.holes.push(hole)
      const geo = new ExtrudeGeometry(shape, { depth: sides === 4 ? 0.26 : 0.3, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: seg(1.4) }).translate(0, 0, sides === 4 ? -0.13 : -0.15)
      mesh(finish(geo, { lumps: 0.008 }), paint(col, 'metal'), spin)
      for (let i = 0; i < 3; i++) mesh(finish(new TorusGeometry(0.2, 0.012, 4, seg(1.5))).translate(0, 0, -0.1 + i * 0.1), paint(dark, 'metal'), spin)
      eye = makeEye(paint, spin, 0.17, 0, 0, 0.0, clay.nutIris)
      bolt = new Group(); bolt.position.set(0, sides === 4 ? 0.3 : 0.4, 0); spin.add(bolt)
      mesh(finish(new CylinderGeometry(0.028, 0.028, 0.16, seg(0.8))).translate(0, 0.08, 0), paint(dark, 'metal'), bolt)
      mesh(finish(new CylinderGeometry(0.075, 0.075, 0.055, 6)).translate(0, 0.18, 0), paint(light, 'metal'), bolt)
      edgeR = sides === 4 ? 0.37 : 0.44
    } else {
      // The nail: a round shaft standing on two legs, a flat head on top (it spins when tuning), a dull tip below.
      mesh(finish(new CylinderGeometry(0.15, 0.15, 0.66, seg(1.2))), paint(col, 'metal'), spin)
      for (let i = 0; i < 4; i++) mesh(finish(new TorusGeometry(0.152, 0.011, 4, seg(1.2))).rotateX(Math.PI / 2).translate(0, -0.28 + i * 0.05, 0), paint(dark, 'metal'), spin)
      mesh(finish(new ConeGeometry(0.15, 0.14, seg(1.2))).rotateX(Math.PI).translate(0, -0.4, 0), paint(dark, 'metal'), spin)
      bolt = new Group(); bolt.position.set(0, 0.33, 0); spin.add(bolt)
      mesh(finish(new CylinderGeometry(0.3, 0.32, 0.08, seg(1.6))).translate(0, 0.035, 0), paint(light, 'metal'), bolt)
      mesh(finish(new CylinderGeometry(0.05, 0.05, 0.012, 6)).translate(0, 0.086, 0), paint(dark, 'metal'), bolt)
      eye = makeEye(paint, spin, 0.14, 0, 0.1, 0.12, clay.nutIris)
    }
    const legs = makeLegs(paint, act, dark, 0.16)
    return { body, by, eyes: [eye], legs, legLen: 0.2, spin, bolt, sides, edgeR, nail,
      hide(h) { body.position.y = by - 0.75 * h; spin.rotation.y = h * Math.PI * 3; legs.forEach(l => l.scale.y = Math.max(0.01, 1 - h)) } }
  },
  cairn(act, v, paint) {
    const rnd = mulberry(v.seed * 7 + 3)
    const body = new Group(); act.add(body)
    // How many caps, and in what order of sizes. The chief has one oversized cap balanced near the top.
    const dims = [
      [[0.37, 0.18], [0.32, 0.17], [0.28, 0.2]],
      [[0.36, 0.2], [0.3, 0.21]],
      [[0.38, 0.15], [0.33, 0.14], [0.25, 0.13], [0.34, 0.14], [0.26, 0.18]],
    ][v.variant]
    // Color order: the default look keeps red-blue-orange; any other draw shuffles the whole palette.
    const pal = residentGuide.cairn.palette.map(p => p.color as string)
    const order = v.color === 0 && v.variant === 0 ? [...clay.capClassic] : [pal[v.color], ...shuffle(pal.filter(x => x !== pal[v.color]), rnd)]
    const caps: Cap[] = []
    let y = 0
    dims.forEach(([r, h], i) => {
      const colr = order[i % order.length]
      const g = new Group(); g.position.set((i % 2 ? 0.03 : -0.02) + (rnd() - 0.5) * 0.03, y, i * 0.01); body.add(g)
      mesh(capShell(r, h), paint(colr, 'glossy'), g)
      caps.push({ g, rest: g.position.clone(), y0: y, h, r })
      y += h + 0.012
    })
    const top = caps[caps.length - 1], rt = top.r
    const eyes = [makeEye(paint, top.g, 0.085, -rt * 0.39, top.h * 0.55, rt * 0.89), makeEye(paint, top.g, 0.085, rt * 0.39, top.h * 0.55, rt * 0.89)]
    const legs = makeLegs(paint, act, shade(order[1], 0.9), 0.15, 0.17)
    body.position.y = 0.19
    // Hidden: the tower slumps into a pile of caps on the ground.
    const pile = caps.map((_cp, i) => i === 0 ? new Vector3(0, -0.18, 0) : new Vector3(Math.cos(i * 2.3 + 0.4) * (0.3 + i * 0.04), -0.2 + (i > 2 ? 0.12 : 0), Math.sin(i * 2.3 + 0.4) * (0.24 + i * 0.03) + 0.1))
    const tilt = caps.map((_cp, i) => i ? (i % 2 ? 0.5 : -0.6) : 0)
    return { body, by: 0.19, eyes, legs, legLen: 0.17, wobble: caps, top, hide(h, t) {
      body.position.y = 0.19
      legs.forEach(l => l.scale.y = Math.max(0.01, 1 - h))
      caps.forEach((cp, i) => { const e = ease(h * 1.2 - i * 0.08); cp.g.position.lerpVectors(cp.rest, pile[i], e); cp.g.rotation.set(0, 0, tilt[i] * e + (1 - h) * Math.sin(t * 3 + i * 1.7) * 0.06) })
    } }
  },
  moss(act, v, paint) {
    // A ball of yarn. Variants change how tightly it is wound and how many loose ends stick out.
    const P = [
      { R0: 0.37, bands: 6, loops: 5, gap: 0.042, wob: 0, ends: 7, len: [0.13, 0.08] }, // standard
      { R0: 0.31, bands: 8, loops: 5, gap: 0.034, wob: 0, ends: 2, len: [0.08, 0.03] }, // wound tight
      { R0: 0.4, bands: 6, loops: 4, gap: 0.05, wob: 0.035, ends: 18, len: [0.17, 0.14] }, // frizzy
    ][v.variant]
    const yarn = tone('moss', v) as readonly string[]
    const body = new Group(); body.position.y = 0.02; act.add(body)
    const R0 = P.R0, coreY = 0.05 + R0, rnd = mulberry(5 + v.seed)
    const core = new Group(); core.position.y = coreY; body.add(core)
    mesh(finish(new SphereGeometry(R0 - 0.015, seg(1.4), seg(1))), paint(yarn[2]), core)
    const wraps = new Map<string, BufferGeometry[]>()
    for (let b = 0; b < P.bands; b++) {
      const axis = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize()
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), axis)
      const col = yarn[b % yarn.length], half = (P.loops - 1) / 2
      for (let j = -half; j <= half; j++) {
        const d = j * P.gap + (rnd() - 0.5) * 0.01, R = R0 + 0.004 + b * 0.002, r = Math.sqrt(R * R - d * d), a0 = rnd() * 6.28, ph = rnd() * 6
        // Frizzy yarn wanders off its loop and lifts off the ball.
        const pts = Array.from({ length: 33 }, (_, k) => {
          const a = a0 + k / 32 * Math.PI * 2, rr = r * (1 + P.wob * Math.sin(a * 5 + ph))
          return new Vector3(Math.cos(a) * rr, Math.sin(a) * rr, d + P.wob * 0.6 * Math.sin(a * 3 + ph)).applyQuaternion(q)
        })
        const geo = finish(new TubeGeometry(new CatmullRomCurve3(pts, true), 48, 0.019, seg(0.35), true))
        wraps.set(col, [...(wraps.get(col) || []), geo])
      }
    }
    for (const [col, list] of wraps) {
      const flat = list.map(g => g.index ? g.toNonIndexed() : g)
      mesh(mergeGeometries(flat), paint(col), core)
      for (const g of [...list, ...flat]) g.dispose()
    }
    // Loose ends point outward anywhere except the face and the underside.
    const fixed = [[-0.55, 0.75, 0.2], [0.6, 0.7, -0.1], [0.05, 0.95, -0.3], [-0.85, 0.1, -0.3], [0.85, -0.05, 0.25], [0.3, 0.3, -0.9], [-0.3, -0.5, -0.8]]
    const dirs: number[][] = []
    if (P.ends <= 7) dirs.push(...fixed.slice(0, P.ends === 2 ? 0 : P.ends))
    if (P.ends === 2) dirs.push([0.1, 0.98, -0.1], [0.8, 0.4, -0.3])
    while (dirs.length < P.ends) { const n = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); if ((n.z > 0.4 && n.y < 0.55) || n.y < -0.55) continue; dirs.push([n.x, n.y, n.z]) }
    const ends: YarnEnd[] = []
    dirs.forEach(([x, y, z], i) => {
      const n = new Vector3(x, y, z).normalize()
      const len = P.len[0] + rnd() * P.len[1], pts: Vector3[] = [], curl = v.variant === 2 ? 0.045 : 0.025
      for (let j = 0; j <= 8; j++) { const k = j / 8; pts.push(new Vector3(Math.sin(k * 7 + i) * curl * k, k * len, Math.cos(k * 5 + i) * curl * 0.8 * k)) }
      const g = new Group(); g.position.copy(n).multiplyScalar(R0 - 0.01); g.quaternion.setFromUnitVectors(UP, n); core.add(g)
      const ec = yarn[(i + 1) % yarn.length]
      mesh(finish(new TubeGeometry(new CatmullRomCurve3(pts), 20, 0.011, seg(0.3), false)), paint(ec), g)
      mesh(finish(new SphereGeometry(0.014, seg(0.4), seg(0.3))).translate(pts[8].x, pts[8].y, pts[8].z), paint(ec), g)
      ends.push({ g, n, ph: rnd() * 6 })
    })
    const f = R0 / 0.37
    for (const sx of [-1, 1]) mesh(finish(new SphereGeometry(0.05, seg(0.8), seg(0.5))).scale(1.2, 0.75, 0.35).translate(sx * 0.21 * f, -0.08 * f, 0.33 * f + (v.variant === 2 ? 0.02 : 0)), paint(clay.cheek), core)
    const ez = R0 - 0.005 + (v.variant === 2 ? 0.02 : 0)
    const eyes = [makeEye(paint, core, 0.12, -0.13 * f, 0.06 * f, ez, clay.fluffIris), makeEye(paint, core, 0.12, 0.13 * f, 0.06 * f, ez, clay.fluffIris)]
    const legs = makeLegs(paint, act, shade(yarn[2], 0.9), 0.15 * Math.min(1, f + 0.05), 0.2)
    return { body, by: 0.02, cy: coreY + 0.02, eyes, legs, legLen: 0.2, core, ends, hide(h, t) {
      const k = ease(h)
      core.scale.setScalar(1 - 0.55 * k)
      body.position.y = 0.02 - 0.2 * k * f
      ends.forEach(e => {
        e.g.scale.set(1 - 0.4 * k, 1 + 4.5 * k, 1 - 0.4 * k)
        e.g.position.copy(e.n).multiplyScalar(R0 - 0.01)
        e.g.rotation.z = 0; e.g.quaternion.setFromUnitVectors(UP, e.n)
        if (k > 0.05) e.g.rotateX(Math.sin(t * 40 + e.ph) * 0.03 * k)
      })
      eyes.forEach(e => e.g.scale.setScalar(1 + 0.35 * k))
      legs.forEach(l => l.scale.y = Math.max(0.01, 1 - k))
    } }
  },
  crystal(act, v, paint, kit) {
    const [shell, inner] = tone('crystal', v) as readonly string[]
    const body = new Group(); body.position.y = 0.09; act.add(body)
    let crownY: number, eyeY: number, eyeZ: number
    if (v.variant === 0) {
      mesh(pebble(0.36, 1.1, 0.95, 1, 31).translate(0, 0.34, 0), paint(shell, 'ice'), body)
      mesh(pebble(0.2, 1, 1, 1, 33).translate(0, 0.3, -0.02), paint(inner, 'ice'), body)
      crownY = 0.58; eyeY = 0.38; eyeZ = 0.33
    } else if (v.variant === 1) {
      // An ice cube with softened corners: a segmented box pulled toward a rounded box.
      const geo = new BoxGeometry(0.66, 0.6, 0.6, 8, 8, 8), p = geo.attributes.position, q = new Vector3(), inn = new Vector3(), rr = 0.09
      const hx = 0.33 - rr, hy = 0.3 - rr, hz = 0.3 - rr
      for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); inn.set(MathUtils.clamp(q.x, -hx, hx), MathUtils.clamp(q.y, -hy, hy), MathUtils.clamp(q.z, -hz, hz)); q.sub(inn); if (q.lengthSq() > 0) q.setLength(rr); q.add(inn); p.setXYZ(i, q.x, q.y, q.z) }
      mesh(finish(mergeVertices(geo.deleteAttribute('normal').deleteAttribute('uv')).translate(0, 0.36, 0), { lumps: 0.01 }), paint(shell, 'ice'), body)
      mesh(finish(new BoxGeometry(0.28, 0.26, 0.26, 3, 3, 3).translate(0, 0.34, -0.02)), paint(inner, 'ice'), body)
      crownY = 0.65; eyeY = 0.41; eyeZ = 0.3
    } else {
      // A tall six-sided column, one face to the front.
      mesh(finish(new CylinderGeometry(0.29, 0.32, 0.66, 6, 4).rotateY(Math.PI / 6).translate(0, 0.42, 0), { lumps: 0.01 }), paint(shell, 'ice'), body)
      mesh(finish(new CylinderGeometry(0.13, 0.15, 0.4, 6).rotateY(Math.PI / 6).translate(0, 0.42, -0.02)), paint(inner, 'ice'), body)
      crownY = 0.74; eyeY = 0.5; eyeZ = 0.27
    }
    const crown = new Group(); crown.position.y = crownY; crown.scale.setScalar(v.variant ? 1.2 : 1); body.add(crown)
    const tints = [inner, ...clay.crownTints, inner], crystals: Group[] = []
    const nC = v.variant === 2 ? 3 : 5
    for (let i = 0; i < nC; i++) {
      const len = (0.18 + (i % 2) * 0.08) * (v.variant === 2 ? 1.25 : 1), r = 0.045
      const g = new Group(); g.rotation.set(v.variant === 2 ? 0.3 : 0.42, i / nC * Math.PI * 2 + 0.3, 0, 'YXZ'); crown.add(g)
      mesh(finish(new CylinderGeometry(r * 0.9, r, len * 0.72, 6).translate(0, len * 0.36, 0)), paint(tints[i], 'ice'), g)
      mesh(finish(new ConeGeometry(r * 0.9, len * 0.28, 6).translate(0, len * 0.86, 0)), paint(tints[i], 'ice'), g)
      crystals.push(g)
    }
    const eyes = [makeEye(paint, body, 0.1, -0.14, eyeY, eyeZ), makeEye(paint, body, 0.1, 0.14, eyeY, eyeZ)]
    const legs = makeLegs(paint, act, shade(inner, 0.85))
    const puddle = mesh(finish(new CylinderGeometry(0.5, 0.56, 0.035, seg(2)), { lumps: 0.02 }).translate(0, 0.02, 0), paint(shade(shell, 0.95), 'ice'), act)
    puddle.visible = false; puddle.castShadow = false
    const vaporMat = new MeshStandardMaterial({ color: shell, emissive: shell, emissiveIntensity: 0.25, roughness: 0.6, transparent: true, opacity: 0, depthWrite: false })
    if (kit.environment) { vaporMat.envMap = kit.environment; vaporMat.envMapIntensity = kit.environmentIntensity }
    const rv = mulberry(9)
    const vapor = Array.from({ length: 16 }, () => {
      const m = new Mesh(new SphereGeometry(0.09 + rv() * 0.07, 14, 10), vaporMat); m.visible = false; act.add(m)
      return { m, dir: new Vector3(rv() - 0.5, rv() * 0.8, rv() - 0.5).normalize(), sp: 0.4 + rv() * 0.5 }
    })
    return { body, by: 0.09, eyes, legs, legLen: 0.2, crown, crystals, puddle, vapor, vaporMat, own: [vaporMat], hide() {} }
  },
}

/** Builds the HTML's stack for one individual: `object` (placed by the view) > size > jump > act. */
export function buildClayRig(kind: ClayKind, v: ClayLook, kit: ResidentKit) {
  const object = new Group()
  object.name = `resident-${kind}`
  const sized = new Group(); sized.scale.setScalar(v.size); object.add(sized)
  const jump = new Group(); sized.add(jump)
  const act = new Group(); jump.add(act)
  const built = BUILD[kind](act, v, (color, finish) => kit.clay(color, finish), kit)
  const rig: ClayRig = { ...built, act, own: built.own ?? [] }
  return { object, jump, rig }
}

/** The guide's default look of a species: the first variant and colour at size 1, as its family portrait shows. */
export const baseLook: ClayLook = { variant: 0, color: 0, size: 1, seed: 0 }

// D-095: the HTML's main loop for one resident, on the game's pose. `shut` is the HTML's hide target (eased at its
// rates, 3.2 in and 1.1 out); `tuck` sits it down (legs in, body one leg length lower) with its eyes open, which the HTML
// has no pose for; `peek` only quickens the glance, as coming back out does in the HTML; a rise in `shake` plays the
// species' STARTLE once; `walk` is a gait made from the HTML's own formulas (the game walks, the HTML does not).
// Actions run on top, by id, as `play()`; the idle runs on the HTML's stop-motion clock of twelve frames a second.
export interface ClayModel extends ResidentModel { rig: ClayRig; look: ClayLook; play(action: string): void; action(): string | null }

const TAU = Math.PI * 2
/** The HTML's id of each species, whose length seeds its stop-motion jitter there. */
const stageId: Record<ClayKind, string> = { facet: 'pebble', sentinel: 'nut', cairn: 'stack', moss: 'fluff', crystal: 'crown' }

export function createClayModel(kind: ClayKind, seed: number, kit: ResidentKit, look = clayLook(kind, seed)): ClayModel {
  const { object, jump, rig } = buildClayRig(kind, look, kit)
  const guide = residentGuide[kind], actions = ACTIONS[kind]
  const rnd = mulberry(seed ^ 0x5bd1e995)
  const phase = rnd() * TAU
  // The game's eased channels, and the HTML's own state (h, its scare timer and the blink clock).
  const s: ResidentPose = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
  const st = { h: 0, target: 0, timer: 0, blink: 3 + rnd() * 3, blinkT: -1, blinkLen: 0.26, again: false, gaze: 0, gazeTo: 0, gazeWait: 1 + rnd() * 2 }
  let action: { id: string; t: number; def: ClayAction } | null = null
  let stride = 0, roll = 0, hop = 0, lastShake = 0, lastShut = 0
  // Walking speed in model units: the view walks a creature at `walk.speed` world units a second.
  const speed = tuning.residents.look.walk.speed / tuning.residents.look.modelScale
  const glides = kind === 'crystal'

  function endAction() {
    if (!action) return
    action.def.end?.(rig)
    rig.act.position.set(0, 0, 0); rig.act.rotation.set(0, 0, 0); rig.act.scale.set(1, 1, 1)
    action = null
  }
  function scare() { if (st.target === 1) return; st.target = 1; st.timer = 2.4 + rnd() * 0.6 }
  function play(id: string) {
    if (id === 'hide') { endAction(); scare(); return }
    if (!actions[id]) return
    endAction()
    action = { id, t: 0, def: actions[id] }
  }

  function apply(real: number, delta: number, gait: number) {
    // Clay moves on twelves, like stop motion.
    const t = Math.floor(real * 12) / 12
    if (st.target === 1) { st.timer -= delta; if (st.timer <= 0) st.target = 0 }
    const hTarget = Math.max(s.shut, st.target)
    st.h += (hTarget - st.h) * Math.min(1, delta * (hTarget ? 3.2 : 1.1))
    const h = st.h
    const peek = (hTarget === 0 && h > 0.05) || s.peek > 0.5 ? 1 : 0
    rig.hide(h, t)
    // The crown has no hiding gesture: it is mist. Held here as the vapour action leaves it, so it sinks unseen.
    const mist = glides ? Math.max(0.01, 1 - h) : 1
    if (glides) rig.legs.forEach(l => { l.scale.y = Math.max(0.01, 1 - h) })
    // Sitting, with the eyes open: legs in, body down one leg length, unless the hiding gesture has it down already.
    const sit = Math.max(s.tuck, glides ? s.walk : 0)
    rig.legs.forEach(l => { l.scale.y = Math.min(l.scale.y, Math.max(0.01, 1 - sit)) })
    jump.position.y = -rig.legLen * sit * (1 - h)
    jump.rotation.y = 0
    // Idle: breathe, glance about, blink. Peeking (coming back out) makes the glance quicker.
    const breathe = Math.sin(t * 2 + phase) * 0.012 * (1 - h)
    rig.body.scale.set(mist, mist * (1 + breathe), mist)
    // Peeking keeps the old quick sweep. Otherwise the eyes dart to a new spot, settle, rest, and dart again.
    // A held pose (reduced motion passes time 0) keeps the eyes open and still.
    const alive = real > 0
    if (alive) st.gazeWait -= delta
    if (alive && st.gazeWait <= 0) { st.gazeTo = (rnd() * 2 - 1) * 0.5; st.gazeWait = 0.8 + rnd() * 2.6 }
    if (alive) st.gaze += (st.gazeTo - st.gaze) * Math.min(1, delta * 14)
    const glance = peek || !alive ? Math.sin(t * (peek ? 3.2 : 0.7) + phase) * 0.35 : st.gaze
    rig.eyes.forEach(e => { e.pupil.position.x = glance * e.r * 0.45 })
    // A blink shuts quickly, rests a beat, and opens a little slower; now and then it comes twice. It runs on real
    // time, not the stop-motion twelves, so the lid moves smoothly.
    if (!alive) st.blinkT = -1
    else if (st.blinkT < 0) {
      st.blink -= delta
      if (st.blink < 0) { st.blinkT = 0; st.blinkLen = 0.2 + rnd() * 0.1; st.again = rnd() < 0.22 }
    } else {
      st.blinkT += delta
      if (st.blinkT >= st.blinkLen) {
        if (st.again) { st.again = false; st.blinkT = -0.1; st.blinkLen = 0.2 + rnd() * 0.06 }
        else { st.blinkT = -1; st.blink = 2.5 + rnd() * 3 }
      }
    }
    let shut = 0
    if (st.blinkT >= 0) {
      const u = Math.min(1, st.blinkT / st.blinkLen)
      shut = u < 0.35 ? 1 - Math.pow(1 - u / 0.35, 2) : Math.pow(1 - (u - 0.35) / 0.65, 1.6)
    }
    const blink = 1 - 0.94 * shut
    rig.eyes.forEach(e => { e.lid.scale.y = Math.max(0.06, Math.min(blink, 1 - h * 1.4)) })
    if (rig.sprout) rig.sprout.rotation.z = Math.sin(t * 1.9 + phase) * 0.09
    if (rig.wobble) rig.wobble.forEach((cp, i) => { if (h < 0.02) cp.g.rotation.z = Math.sin(t * 2.4 + i * 1.7) * 0.05 })
    // The gait, from the HTML's formulas: quick steps, the patrol's roll or hop, the excited hop, the roll, the glide.
    const w = s.walk
    if (kind === 'cairn' && !action) { rig.act.position.y = 0; rig.act.scale.set(1, 1, 1) }
    if (w > 0.001) {
      stride += delta * 9 * gait * w
      if (kind === 'facet') {
        rig.legs.forEach((l, i) => { l.rotation.x = w * Math.sin(stride + (i ? Math.PI : 0)) * 0.55 })
        jump.position.y += w * Math.abs(Math.sin(stride)) * 0.05
      } else if (kind === 'sentinel') {
        rig.legs.forEach(l => { l.scale.y = Math.min(l.scale.y, Math.max(0.01, 1 - w)) })
        jump.rotation.y = -Math.PI / 2 * w
        if (rig.nail) {
          hop += delta * (7 * Math.PI / 4.2) * w
          const bounce = Math.abs(Math.sin(hop))
          rig.body.position.y = rig.by + bounce * 0.22 * w - 0.06 * w
          rig.spin!.rotation.z = -0.18 * w
        } else {
          roll -= delta * speed * w / rig.edgeR!
          if (w < 0.5) roll += (Math.round(roll / TAU) * TAU - roll) * Math.min(1, delta * 8)
          rig.spin!.rotation.z = roll
          const bump = Math.abs(Math.sin(roll * rig.sides! / 2))
          rig.body.position.y = rig.by + (rig.sides === 4 ? -0.33 + 0.12 * bump : -0.19 - 0.06 * bump) * w
        }
      } else if (kind === 'cairn') {
        hop += delta * (Math.PI / 0.8) * w
        if (!action && h < 0.02) capHop(rig, (hop % Math.PI) / Math.PI, w * (1 - h))
      } else if (kind === 'moss') {
        rig.legs.forEach(l => { l.scale.y = Math.min(l.scale.y, Math.max(0.01, 1 - w)) })
        jump.rotation.y = -Math.PI / 2 * w
        roll -= delta * speed * w / 0.4
        if (w < 0.5) roll += (Math.round(roll / TAU) * TAU - roll) * Math.min(1, delta * 8)
        const cy = rig.cy!, th = roll
        rig.act.rotation.z = th
        rig.act.position.set(cy * Math.sin(th), cy - cy * Math.cos(th) - 0.1 * w, 0)
      }
    } else if (kind === 'facet') rig.legs.forEach(l => { l.rotation.x = 0 })
    if (action) {
      action.t += delta
      const k = Math.min(1, action.t / action.def.dur)
      action.def.run(rig, k, t, real)
      if (k >= 1) { endAction(); rig.hide(h, t) }
    }
    jump.position.x = (hash3(Math.floor(real * 12), stageId[kind].length, 1) - 0.5) * 0.006
  }

  // Measure the sitting body: its eye line with the eyes open, and its top while hidden.
  const measure = (pose: Partial<ResidentPose>) => {
    Object.assign(s, { tuck: 1, shut: 0, peek: 0, shake: 0, walk: 0 }, pose)
    st.h = s.shut
    apply(0, 0, 1)
    object.updateMatrixWorld(true)
  }
  measure({})
  const eyeLine = Math.max(0, ...rig.eyes.map(eye => eye.g.getWorldPosition(new Vector3()).y))
  const eyeTop = Math.max(0, ...rig.eyes.map(eye => eye.g.getWorldPosition(new Vector3()).y + eye.r * look.size * 1.3))
  // The crown hides as mist, with its body gone, so its top is measured sitting: it sinks unseen below that.
  measure(glides ? {} : { shut: 1 })
  const bounds = new Box3()
  object.traverseVisible(child => { if (child instanceof Mesh) bounds.expandByObject(child, false) })
  const top = bounds.max.y
  measure({ tuck: 0 })
  object.traverse(child => { if (child instanceof Mesh) child.raycast = () => {} })

  return {
    object, rig, look, top, eyeLine, eyeTop, stalkPeek: false,
    play, action: () => action?.id ?? null,
    update(target, seconds, delta, gait) {
      const a = 1 - Math.exp(-delta * 5)
      s.tuck += (target.tuck - s.tuck) * a
      s.peek += (target.peek - s.peek) * a
      s.shake += (target.shake - s.shake) * a
      s.walk += (target.walk - s.walk) * a
      s.shut = target.shut
      // Startled: not everyone hides. The crown going into hiding is mist first.
      if (target.shake > 0.5 && lastShake <= 0.5) play(guide.startle)
      if (glides && target.shut > 0.5 && lastShut <= 0.5 && action?.id !== 'vapor') play('vapor')
      lastShake = target.shake; lastShut = target.shut
      apply(seconds, delta, gait)
    },
    dispose() {
      object.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() })
      rig.own.forEach(material => material.dispose())
      object.removeFromParent()
    },
  }
}
