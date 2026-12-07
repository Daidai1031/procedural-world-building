import {
  BufferGeometry, CanvasTexture, ConeGeometry, Curve, CylinderGeometry, Group, IcosahedronGeometry, Material, Mesh,
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { SurfaceKind } from '../../content/surfaces'
import type { ClayFinish } from './clayResidents'
import { finish, mesh, mulberry, pebble } from './clayResidents'
import type { ResidentKit } from './residents'
import { tuning } from '../../config/tuning'

// D-114: the five material stations of docs/boards/stations-trains.html, ported as they are drawn there. Built in the page's
// units (drawn at `stationScale` world units each: the page's 0.2, made smaller at the author's request), with the rail along +x at z = 0, the passengers' platform toward +z
// (z 0.98 to 3.2) with its ramp down to the ground, the robots' narrow cargo platform toward -z, and the deck at
// `DECK` above the ground under the middle. Each post reaches down to the real ground, which the view supplies as
// `groundY(x, z)` (page units, relative to the ground under the middle), so on a small round planet the ends stand on
// longer posts, as the page says they should.

export const stationScale = tuning.depot.stationScale
const DECK = 0.5
const PIER0 = -3.9, PIER1 = 3.9
const TM = { frame: '#3b3a37' }
const PIER_POSTS: [number, number][] = []
for (const x of [-3.5, -1.75, 0, 1.75, 3.5]) PIER_POSTS.push([x, 2.1], [x, -1.45])
const RAIL_POSTS: [number, number][] = [-3.5, -1.75, 0, 1.75, 3.5].map(x => [x, 0])

/** What each station is called on its sign, and the company's line under it (the page's, in English). */
export const stationNames: Record<SurfaceKind, { name: string; company: string }> = {
  rock: { name: 'Burrow Waiting Room', company: 'Empty. Awaiting development.' },
  metal: { name: 'Signal Tower', company: 'Premium alloy world. Ideal for luxury estates.' },
  plastic: { name: 'Cap Arch', company: 'Planet™. 100% recyclable*' },
  fur: { name: 'Felt Nook · no whistle', company: 'Wool futures: shear the planet every quarter.' },
  ice: { name: 'Penitente Shade', company: 'Natural premium drinking water resource.' },
}

export interface StationModel {
  object: Group
  dispose(): void
}

type GroundY = (x: number, z: number) => number
type Make = (geo: BufferGeometry, color: string, parent: Group, kind?: ClayFinish, lumps?: number) => Mesh

const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.002))
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`
}

class Helix extends Curve<Vector3> {
  constructor(private turns: number, private radius: number, private length: number, private along: 'x' | 'y') { super() }
  getPoint(t: number, target = new Vector3()) {
    const a = t * this.turns * Math.PI * 2
    return this.along === 'x' ? target.set(t * this.length, Math.cos(a) * this.radius, Math.sin(a) * this.radius)
      : target.set(Math.cos(a) * this.radius, t * this.length, Math.sin(a) * this.radius)
  }
}

export function createStationModel(kit: ResidentKit, surface: SurfaceKind, groundY: GroundY, planet: string): StationModel {
  const own: Material[] = []
  const object = new Group()
  object.name = `station-${surface}`
  const W = new Group(); W.scale.setScalar(stationScale); object.add(W)
  const M: Make = (geo, color, parent, kind = 'body', lumps = 0.004) => mesh(finish(geo, { lumps }), kit.clay(color, kind), parent)
  const T: Make = (geo, color, parent, kind = 'metal') => M(geo, color, parent, kind, 0.0012)

  function slabs({ x0, x1, z0, z1, nx, nz, color, kind = 'body', gap = 0.04, r = 0.05, jitter = 0.02, seed = 1, tint = 0.06 }:
    { x0: number; x1: number; z0: number; z1: number; nx: number; nz: number; color: string; kind?: ClayFinish; gap?: number; r?: number; jitter?: number; seed?: number; tint?: number }) {
    const rnd = mulberry(seed), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const h = 0.16 + (rnd() - 0.5) * jitter
      M(rb(dx - gap, h, dz - gap, r).translate(x0 + dx * (i + 0.5), DECK - h / 2, z0 + dz * (j + 0.5)), shade(color, 1 - tint + rnd() * tint * 2), W, kind, 0.006)
    }
  }
  function sign(title: string, sub: string, { x = 1.9, z = -1.55, bg = '#fbfaf6', fg = '#353632', post = TM.frame } = {}) {
    const g = new Group(); g.position.set(x, DECK, z); W.add(g)
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256
      const k = canvas.getContext('2d')
      if (k) {
        k.fillStyle = bg; k.fillRect(0, 0, 512, 256)
        k.fillStyle = fg; k.font = '64px Audiowide, sans-serif'; k.textAlign = 'center'; k.fillText('SPACEPORT', 256, 112)
        k.font = '500 25px Outfit, sans-serif'; k.fillText(title, 256, 168)
        k.font = 'italic 21px Outfit, sans-serif'; k.globalAlpha = 0.75; k.fillText(sub, 256, 208)
      }
      const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4
      const material = new MeshStandardMaterial({ map: texture, roughness: 0.9 }); own.push(material)
      const board = new Mesh(new PlaneGeometry(1.5, 0.75), material); board.position.y = 2.75; g.add(board)
    }
    T(rb(1.58, 0.83, 0.05, 0.02).translate(0, 2.75, -0.03), post, g)
    for (const s of [-1, 1]) T(new CylinderGeometry(0.035, 0.04, 2.4, 10).translate(s * 0.6, 1.2, -0.06), post, g)
    return g
  }
  const columns = (make: (x: number, z: number, y0: number, y1: number) => void) => {
    for (const [x, z] of [...PIER_POSTS, ...RAIL_POSTS]) make(x, z, groundY(x, z) - 0.05, DECK - 0.16)
  }
  function ramp(color: string, kind: ClayFinish = 'body') {
    const z0 = 3.2, z1 = 5.3, y0 = DECK - 0.05, y1 = groundY(0, z1) + 0.02, len = Math.hypot(z1 - z0, y0 - y1)
    const g = new Group(); g.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); g.rotation.x = Math.atan2(y0 - y1, z1 - z0); W.add(g)
    M(rb(1.1, 0.1, len, 0.04), color, g, kind, 0.006)
  }
  function lampAt(parent: Group, x: number, z: number, color: string, y: number | null = null) {
    // Lit low: the page brightens it as a train comes; here it glows a little all the time.
    const material = new MeshStandardMaterial({ color: shade(color, 0.6), emissive: color, emissiveIntensity: 0.35, roughness: 0.4 }); own.push(material)
    const bulb = new Mesh(new SphereGeometry(0.1, 16, 10), material)
    if (y === null) { T(new CylinderGeometry(0.03, 0.035, 1.1, 8).translate(x, DECK + 0.55, z), TM.frame, parent); bulb.position.set(x, DECK + 1.15, z) }
    else bulb.position.set(x, y, z)
    parent.add(bulb)
  }
  const title = `${planet} · ${stationNames[surface].name}`, company = stationNames[surface].company

  const build: Record<SurfaceKind, () => void> = {
    rock() {
      slabs({ x0: PIER0, x1: PIER1, z0: 0.98, z1: 3.2, nx: 8, nz: 3, color: '#bdbab3', seed: 3, jitter: 0.05, r: 0.07 })
      slabs({ x0: PIER0, x1: PIER1, z0: -1.9, z1: -0.98, nx: 8, nz: 1, color: '#a8a49c', seed: 4, jitter: 0.05, r: 0.07 })
      const stone = (x: number, z: number, y0: number, y1: number) => {
        const rnd = mulberry(x * 13 + z * 7 + 50); let y = y0
        while (y < y1) { const h = Math.min(0.38, y1 - y + 0.06); M(pebble(0.22, 1.2, h / 0.42, 1, Math.floor(rnd() * 99)).translate(x, y + h / 2, z), ['#9c9993', '#8f8a80', '#a8a49c'][Math.floor(rnd() * 3)], W); y += h * 0.82 }
      }
      columns(stone)
      M(rb(8.5, 0.2, 0.28, 0.05).translate(0, 0.08, 0), '#77746f', W)
      ramp('#a8a49c')
      // The waiting room: one boulder with three burrow-sized holes facing the platform, a Canopy Tree on top.
      const room = new Group(); room.position.set(-3.15, DECK - 0.1, 2.15); W.add(room)
      M(pebble(1.05, 1.05, 0.95, 1.1, 21).translate(0, 0.62, 0), '#b2aea6', room)
      for (const [a, y] of [[0.35, 0.45], [-0.55, 0.42], [-0.1, 0.95]]) {
        const n = new Vector3(Math.cos(a), 0, -Math.sin(a)).normalize()
        const hole = M(new SphereGeometry(0.26, 20, 14).scale(0.25, 0.85, 1), '#3b3a37', room); hole.position.set(n.x * 1.04, y, -n.z * 1.1); hole.rotation.y = -a; hole.castShadow = false
      }
      const tree = new Group(); tree.position.set(-0.15, 1.45, -0.25); tree.scale.setScalar(2.2); room.add(tree)
      M(new CylinderGeometry(0.03, 0.045, 0.42, 10).translate(0, 0.21, 0), '#56624b', tree)
      ;([[0, 0.5, 0, 0.16], [-0.11, 0.42, 0.05, 0.11], [0.11, 0.44, -0.04, 0.12], [0.02, 0.6, 0.02, 0.1]] as const).forEach(([x, y, z, r], i) => M(new IcosahedronGeometry(r, 2).translate(x, y, z), ['#63a455', '#86b85f', '#4f814e', '#3f9a58'][i], tree))
      sign(title, company)
      // Gifts left by earlier travellers at the foot of the company's sign.
      for (let i = 0; i < 3; i++) M(new IcosahedronGeometry(0.08, 0).translate(-0.95 + i * 0.15, DECK + 0.05, 1.12 + (i % 2) * 0.1), '#e0b070', W, 'glossy', 0)
      lampAt(W, 2.62, 2.55, '#e0b070')
    },
    metal() {
      slabs({ x0: PIER0, x1: PIER1, z0: 0.98, z1: 3.2, nx: 6, nz: 2, color: '#c9ccd0', kind: 'metal', seed: 5, jitter: 0, r: 0.02, gap: 0.03, tint: 0.03 })
      slabs({ x0: PIER0, x1: PIER1, z0: -1.9, z1: -0.98, nx: 6, nz: 1, color: '#b9bdc2', kind: 'metal', seed: 6, jitter: 0, r: 0.02, gap: 0.03 })
      const rivets: BufferGeometry[] = []
      for (let i = 0; i <= 6; i++) for (let z = 1.06; z < 3.17; z += 0.21) rivets.push(new SphereGeometry(0.025, 8, 6).translate(PIER0 + i * 1.3 + (i === 6 ? -0.06 : i === 0 ? 0.06 : 0), DECK, z))
      M(mergeGeometries(rivets), '#868b92', W, 'metal', 0)
      const beam = (x: number, z: number, y0: number, y1: number) => {
        M(rb(0.1, y1 - y0, 0.36, 0.01).translate(x, (y0 + y1) / 2, z), '#868b92', W, 'metal', 0.002)
        for (const s of [-1, 1]) M(rb(0.3, 0.05, 0.36, 0.01).translate(x, s > 0 ? y1 - 0.03 : y0 + 0.03, z), '#62666d', W, 'metal', 0.002)
      }
      columns(beam)
      M(rb(8.5, 0.2, 0.26, 0.02).translate(0, 0.08, 0), '#62666d', W, 'metal')
      ramp('#b9bdc2', 'metal')
      // The beat: a yellow dashed line along the edge, and a ring that says "wait here".
      for (let i = 0; i < 16; i++) M(rb(0.3, 0.012, 0.07, 0.005).translate(PIER0 + 0.25 + i * 0.49, DECK + 0.006, 1.15), '#e0b23a', W, 'glossy', 0)
      M(new TorusGeometry(0.42, 0.03, 6, 40).rotateX(Math.PI / 2).translate(1.6, DECK + 0.01, 1.95), '#e0b23a', W, 'glossy', 0)
      // Antenna tower at the tail.
      const tower = new Group(); tower.position.set(-3.35, DECK, 2.7); W.add(tower)
      for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [0, 0.2]]) M(new CylinderGeometry(0.025, 0.03, 3.4, 8).translate(0, 1.7, 0).rotateX(-z * 0.06).rotateZ(x * 0.06).translate(x, 0, z), '#868b92', tower, 'metal', 0)
      for (let i = 1; i < 6; i++) M(new TorusGeometry(0.2 - i * 0.012, 0.012, 4, 3).rotateX(Math.PI / 2).translate(0, i * 0.6, 0), '#62666d', tower, 'metal', 0)
      for (const y of [2.6, 3.0]) M(rb(0.9 - (y - 2.6), 0.03, 0.03, 0.01).translate(0, y, 0), '#62666d', tower, 'metal', 0)
      lampAt(tower, 0, 0, '#ff6a4a', 3.45)
      // Coil Grass as the buffer stops: the noisiest planet needs the softest stop.
      for (const s of [-1, 1]) { const g = new Group(); g.position.set(s * 3.55, DECK + 0.32, 0); g.scale.x = s; W.add(g); M(new TubeGeometry(new Helix(7, 0.12, 0.5, 'x'), 160, 0.022, 6), '#b87745', g, 'metal', 0) }
      // Lamps along the rail (the page lights them one by one ahead of the locomotive).
      const railLamp = new MeshStandardMaterial({ color: '#8a6a2a', emissive: '#ffcf6a', emissiveIntensity: 0.2, roughness: 0.4 }); own.push(railLamp)
      for (let i = 0; i < 9; i++) { const o = new Mesh(new SphereGeometry(0.06, 12, 8), railLamp); o.position.set(PIER0 + 0.3 + i * 0.9, DECK + 0.05, 1.03); W.add(o) }
      sign(title, company)
    },
    plastic() {
      const bands = ['#c4200e', '#e29400', '#008a74', '#1a48bd']
      for (let i = 0; i < 8; i++) {
        const x = PIER0 + 0.4875 + i * 0.975, color = bands[i % 4]
        M(rb(0.95, 0.16, 2.2, 0.04).translate(x, DECK - 0.08, 2.09), color, W, 'glossy', 0.002)
        M(rb(0.95, 0.16, 0.9, 0.04).translate(x, DECK - 0.08, -1.44), bands[(i + 2) % 4], W, 'glossy', 0.002)
        const studs: BufferGeometry[] = []
        for (let a = 0; a < 2; a++) for (let b = 0; b < 5; b++) studs.push(new CylinderGeometry(0.09, 0.09, 0.06, 16).translate(x - 0.22 + a * 0.44, DECK + 0.03, 1.25 + b * 0.43))
        M(mergeGeometries(studs), color, W, 'glossy', 0)
      }
      const brick = (x: number, z: number, y0: number, y1: number) => {
        const n = Math.max(1, Math.round((y1 - y0) / 0.3))
        for (let k = 0; k < n; k++) M(rb(0.32, (y1 - y0) / n - 0.02, 0.32, 0.05).translate(x, y0 + (k + 0.5) * (y1 - y0) / n, z), bands[(k + Math.round(x)) & 3], W, 'glossy', 0.002)
      }
      columns(brick)
      M(rb(8.5, 0.2, 0.26, 0.05).translate(0, 0.08, 0), '#fff8e8', W, 'glossy')
      ramp('#008a74', 'glossy')
      // The cap arch the Cairns stacked over their waiting spot.
      const caps = ['#c4200e', '#e29400', '#008a74', '#1a48bd', '#d9468f', '#fff8e8']
      for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, x = -2.3 + Math.cos(a) * 1.05, y = DECK + Math.sin(a) * 1.7; M(new CylinderGeometry(0.17, 0.17, 0.12, 20).rotateZ(a - Math.PI / 2).translate(x, y, 2.95), caps[i % 6], W, 'glossy', 0.002) }
      const board = sign(title, company)
      for (let i = 0; i < 5; i++) M(new CylinderGeometry(0.09, 0.09, 0.06, 16).rotateX(Math.PI / 2).translate(-0.6 + i * 0.3, 3.18 - (i % 2) * 0.05, 0.02), caps[i], board, 'glossy', 0)
      lampAt(W, 2.62, 2.55, '#e29400')
      // Cap Blooms along the edge.
      for (const [x, z] of [[-3.6, 3.0], [-0.95, 3.0], [1.1, 3.05]]) {
        const p = new Group(); p.position.set(x, DECK, z); p.scale.setScalar(1.3); W.add(p)
        M(new CylinderGeometry(0.014, 0.014, 0.32, 6).translate(0, 0.16, 0), '#63a455', p, 'glossy', 0)
        ;['#c4200e', '#e29400', '#008a74', '#1a48bd', '#c4200e', '#e29400'].forEach((color, i) => M(new CylinderGeometry(0.06, 0.06, 0.03, 14).rotateX(0.45).translate(0, 0.01, 0.075).rotateY(i / 6 * Math.PI * 2).translate(0, 0.32, 0), color, p, 'glossy', 0))
      }
    },
    fur() {
      const rnd = mulberry(12)
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) M(new SphereGeometry(1, 22, 12).scale(0.45, 0.11, 0.38).translate(PIER0 + 0.433 + i * 0.867, DECK - 0.07, 1.36 + j * 0.74), ['#ecd3b3', '#e6c2ad', '#f2dcc0'][(i + j) % 3], W, 'body', 0.01)
      for (let i = 0; i < 9; i++) M(new SphereGeometry(1, 22, 12).scale(0.45, 0.11, 0.48).translate(PIER0 + 0.433 + i * 0.867, DECK - 0.07, -1.44), '#d7b48f', W, 'body', 0.01)
      M(rb(7.8, 0.12, 2.2, 0.05).translate(0, DECK - 0.15, 2.09), '#b98f69', W)
      M(rb(7.8, 0.12, 0.9, 0.05).translate(0, DECK - 0.15, -1.44), '#b98f69', W)
      const yarnPost = (x: number, z: number, y0: number, y1: number, color = '#9a7355') => {
        M(new CylinderGeometry(0.1, 0.11, y1 - y0, 14).translate(x, (y0 + y1) / 2, z), '#b98f69', W)
        for (let y = y0 + 0.1; y < y1 - 0.05; y += 0.09) M(new TorusGeometry(0.11, 0.025, 6, 18).rotateX(Math.PI / 2).translate(x, y, z), color, W, 'body', 0.002)
      }
      columns((x, z, a, b) => yarnPost(x, z, a, b))
      M(rb(8.5, 0.2, 0.28, 0.08).translate(0, 0.08, 0), '#9a7355', W)
      ramp('#d7b48f')
      // A felt umbrella over a yarn basket: the Fluff sleeps here until the doors have been open a while.
      yarnPost(-2.95, 2.6, DECK, DECK + 1.75, '#e9a9b2')
      M(new SphereGeometry(1.15, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6).scale(1, 0.45, 1).translate(-2.7, DECK + 1.55, 2.35), '#e6c2ad', W, 'body', 0.012)
      M(new SphereGeometry(0.08, 12, 8).translate(-2.7, DECK + 2.08, 2.35), '#e9a9b2', W)
      M(new TorusGeometry(0.5, 0.11, 12, 32).rotateX(Math.PI / 2).translate(-2.45, DECK + 0.12, 2.15), '#b98f69', W, 'body', 0.01)
      M(new CylinderGeometry(0.5, 0.45, 0.1, 28).translate(-2.45, DECK + 0.05, 2.15), '#9a7355', W)
      // Pompom buffer stops.
      for (const s of [-1, 1]) {
        const g = new Group(); g.position.set(s * 3.88, DECK + 0.42, 0); W.add(g)
        for (let i = 0; i < 22; i++) { const n = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); M(new SphereGeometry(0.14, 12, 8).translate(n.x * 0.22, n.y * 0.22, n.z * 0.22), ['#fbf4e6', '#f2dcc0', '#f7d9da'][i % 3], g, 'body', 0.01) }
      }
      // No whistle here: a warm lantern (the page brightens it as a train comes).
      yarnPost(1.95, 2.85, DECK, DECK + 1.3, '#c9d6b8')
      const lantern = new MeshStandardMaterial({ color: '#ffe8c0', emissive: '#ffb75a', emissiveIntensity: 0.3, roughness: 0.6 }); own.push(lantern)
      const lamp = new Mesh(new SphereGeometry(0.17, 20, 14).scale(1, 1.2, 1), lantern); lamp.position.set(1.95, DECK + 1.48, 2.85); W.add(lamp)
      const board = sign(title, company, { post: '#9a7355' })
      for (const s of [-1, 1]) for (let y = 0.15; y < 1.15; y += 0.08) M(new TorusGeometry(0.05, 0.02, 6, 14).rotateX(Math.PI / 2).translate(s * 0.6, y, -0.06), ['#e9a9b2', '#c9d6b8', '#d9cde6'][Math.floor(y * 10) % 3], board, 'body', 0.002)
    },
    ice() {
      slabs({ x0: PIER0, x1: PIER1, z0: 0.98, z1: 3.2, nx: 7, nz: 2, color: '#cfeaf5', kind: 'ice', seed: 8, jitter: 0.03, r: 0.04, gap: 0.05 })
      slabs({ x0: PIER0, x1: PIER1, z0: -1.9, z1: -0.98, nx: 7, nz: 1, color: '#bfe3f2', kind: 'ice', seed: 9, jitter: 0.03, r: 0.04, gap: 0.05 })
      const pillar = (x: number, z: number, y0: number, y1: number) => M(new CylinderGeometry(0.15, 0.2, y1 - y0, 6).translate(x, (y0 + y1) / 2, z), '#a9d7e8', W, 'ice', 0.004)
      columns(pillar)
      M(rb(8.5, 0.2, 0.26, 0.04).translate(0, 0.08, 0), '#6fb1cf', W, 'ice')
      ramp('#bfe3f2', 'ice')
      for (let i = 0; i < 24; i++) { const x = PIER0 + 0.15 + i * 0.33, h = 0.12 + ((i * 7) % 5) * 0.05; M(new ConeGeometry(0.035, h, 6).rotateX(Math.PI).translate(x, DECK - 0.16 - h / 2, 3.18), '#e7f6ff', W, 'ice', 0) }
      // Penitentes on the sunny side of the waiting spot, and an ice canopy: shade is the whole point.
      const rnd = mulberry(4)
      for (let i = 0; i < 9; i++) { const x = -3.85 + rnd() * 0.75, z = 1.6 + rnd() * 1.5, h = 1.1 + rnd() * 1.1; M(new ConeGeometry(0.16 + rnd() * 0.08, h, 6).translate(x, DECK + h / 2, z), ['#cfeaf5', '#e7f6ff', '#a9d7e8'][i % 3], W, 'ice', 0.006) }
      for (const [x, z] of [[-3.75, 1.4], [-2.0, 1.4]]) pillar(x, z, DECK, DECK + 1.9)
      M(rb(2.2, 0.08, 1.9, 0.04).translate(-2.85, DECK + 1.93, 2.15), '#e7f6ff', W, 'ice', 0.004)
      for (let i = 0; i < 10; i++) M(new ConeGeometry(0.03, 0.2 + (i % 3) * 0.07, 6).rotateX(Math.PI).translate(-3.85 + i * 0.22, DECK + 1.79, 1.22), '#e7f6ff', W, 'ice', 0)
      const board = sign(title, company, { bg: '#eef7fb' })
      for (let i = 0; i < 7; i++) M(new ConeGeometry(0.025, 0.1 + (i % 3) * 0.05, 6).rotateX(Math.PI).translate(-0.7 + i * 0.23, 2.3, 0), '#e7f6ff', board, 'ice', 0)
      lampAt(W, 2.62, 2.55, '#a9d7e8')
    },
  }
  build[surface]()

  return {
    object,
    dispose() {
      object.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() })
      own.forEach(material => material.dispose())
    },
  }
}

/** The deck's height above the ground under the station's middle, in world units (where a train's floor stands). */
export const stationDeck = DECK * stationScale
