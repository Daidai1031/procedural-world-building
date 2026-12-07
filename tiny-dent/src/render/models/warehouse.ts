import {
  BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Material, Mesh, MeshStandardMaterial,
  OctahedronGeometry, PlaneGeometry, SRGBColorSpace, Shape, SphereGeometry, TorusGeometry, type BufferGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { SurfaceKind } from '../../content/surfaces'
import type { ClayFinish } from './clayResidents'
import { ease, finish, lerp, mesh, mulberry, shade } from './clayResidents'
import type { ResidentKit } from './residents'
import { tuning } from '../../config/tuning'
import type { WarehouseSize } from '../../systems/depot'

// D-114, D-118: the two warehouses of docs/boards/warehouse.html, ported as they are drawn there: the small one (buildShed,
// "B", the quonset the Rigger builds first) and the large one (buildSilo, "A", what the small one is expanded into).
// Built in the page's model units, drawn at `warehouseScale` world units each (the page's U = 0.12 times its K = 1.25).
// +z faces the station (the shutter, the chute and the belt are on that side), x runs along the rail, y is up; the
// origin is the ground under the middle. The company's parts are smooth (the page's T_); the materials are the
// game's clay (kit.clay), as in render/models/station.ts.

export const warehouseScale = tuning.depot.warehouseScale
export type { WarehouseSize }

// The company's colours: the same as train A and the containment rover (cream, graphite, an amber waistline).
const C = { body: '#e4e1d8', light: '#ecebe6', frame: '#3b3a37', dark: '#2c2c2b', amber: '#c9892f', inner: '#8f8d86', ore: '#cfa726', hz: '#e0a43a' }
/**
 * The planet's material bale (the page's PLANETS[...].bale / kind): the only part that changes from planet to planet.
 * `ground` is the page's ground colour, which the expansion's dust takes.
 */
export const warehouseBale: Record<SurfaceKind, { bale: string; kind: ClayFinish; ground: string }> = {
  rock: { bale: '#a59aac', kind: 'body', ground: '#bdbab3' },
  metal: { bale: '#9aa0a8', kind: 'metal', ground: '#d3d6d9' },
  plastic: { bale: '#1a48bd', kind: 'glossy', ground: '#e29400' },
  fur: { bale: '#e6c2ad', kind: 'body', ground: '#ecd3b3' },
  ice: { bale: '#cfeaf5', kind: 'ice', ground: '#a9d7e8' },
}

/**
 * D-118: the expansion of docs/boards/warehouse.html (SEQ.expand, its 6-second middle part), around the small one while it
 * folds down and the large one rises: eight graphite scaffold posts and three amber rings that rise (0 to 15%) and are
 * taken down (90 to 100%), and dust the colour of the ground. Built in the page's scene units (U = 0.12 world units),
 * as the page builds it there, not in the warehouses' K-scaled ones.
 */
export interface WarehouseExpansion {
  object: Group
  /** `k`, 0 to 1, how far the expansion is; `dt` the seconds since the last frame (for the dust). */
  update(k: number, dt: number): void
  dispose(): void
}
export const expansionPhases = (k: number) => {
  const seg = (a: number, b: number) => Math.max(0, Math.min(1, (k - a) / (b - a)))
  return { up: ease(seg(0, 0.15)), sink: ease(seg(0.12, 0.45)), rise: ease(seg(0.4, 0.92)), down: ease(seg(0.9, 1)) }
}

export function createWarehouseExpansion(kit: ResidentKit, surface: SurfaceKind): WarehouseExpansion {
  const U = 0.12, K = 1.25
  const object = new Group(); object.scale.setScalar(U)
  const scaffold = new Group(); object.add(scaffold)
  const T: Make = (geo, color, parent, kind = 'metal') => mesh(finish(geo, { lumps: 0.0012 }), kit.clay(color, kind), parent)
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const m = T(rb(0.07, 1, 0.07, 0.02).translate(0, 0.5, 0), C.frame, scaffold); m.position.set(Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75) }
  for (const y of [0.33, 0.66, 1]) { const r = T(new TorusGeometry(1.75, 0.025, 6, 48).rotateX(Math.PI / 2), C.amber, scaffold, 'glossy'); r.position.y = y }
  scaffold.scale.y = 0.001
  const dustGeo = new SphereGeometry(1, 8, 6)
  const ground = warehouseBale[surface].ground
  let dust: { m: Mesh; v: [number, number, number]; life: number }[] = []
  const free: Mesh[] = []
  return {
    object,
    update(k, dt) {
      const { up, down } = expansionPhases(k)
      scaffold.scale.y = Math.max(0.001, 3.6 * K * up * (1 - down))
      // The page adds a puff on half its frames (at 60 a second) until 92%; each lives a second.
      if (k > 0 && k < 0.92 && Math.random() < 30 * dt) {
        const a = Math.random() * 6.28, r = 0.12 + Math.random() * 0.1
        const m = free.pop() ?? new Mesh(dustGeo, new MeshStandardMaterial({ color: ground, transparent: true, opacity: 0.8 }))
        m.position.set(Math.cos(a) * 1.6, 0.1, Math.sin(a) * 1.6); m.userData.r = r; m.scale.setScalar(r); m.visible = true; object.add(m)
        dust.push({ m, v: [Math.cos(a) * 0.6, 0.8 + Math.random() * 0.6, Math.sin(a) * 0.6], life: 1 })
      }
      dust = dust.filter(d => {
        d.life -= dt; d.m.position.x += d.v[0] * dt; d.m.position.y += d.v[1] * dt; d.m.position.z += d.v[2] * dt
        d.m.scale.setScalar(d.m.userData.r * (1 + (1 - d.life) * 1.5)); (d.m.material as MeshStandardMaterial).opacity = 0.8 * d.life
        if (d.life <= 0) { d.m.visible = false; free.push(d.m); return false }
        return true
      })
    },
    dispose() {
      scaffold.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() })
      for (const m of [...free, ...dust.map(d => d.m)]) (m.material as Material).dispose()
      dustGeo.dispose()
    },
  }
}
const SIGNS: Record<WarehouseSize, [string, string]> = {
  small: ['SECURE STORAGE', 'Nothing leaves without a receipt.'],
  large: ['ORE BANK', 'Deposits welcome.'],
}
const ORE_MAX = 6, MAT_MAX = 3

/** Ground height (model units, relative to the ground under the middle) at model point (x, z). */
type GroundY = (x: number, z: number) => number
type Make = (geo: BufferGeometry, color: string, parent: Group, kind?: ClayFinish, lumps?: number) => Mesh

export interface WarehouseModel {
  object: Group
  size: WarehouseSize
  /** `ore01`: how full of ore, 0 to 1; `materialSlots`: 0 to 3 bales shown. */
  setStock(ore01: number, materialSlots: number): void
  /**
   * A Miner unloading, on the page's intake curve: 0 to 0.4 while it flies in, 0.4 to 1 while it unloads, 1 to 2 while
   * it leaves (the small one's hatch opens and shuts; the large one's landing lamps light one by one and blink).
   * `seconds` drives the blinking.
   */
  intake(k: number, seconds?: number): void
  /** The three ore lumps falling from the Miner into the hatch or intake: `f` 0 to 1 (the page's unload, 25% to 75%). */
  drops(f: number): void
  /**
   * The Star Poacher's steal, `k` 0 to 1 (the page's steal.run): the small one's loose flap lifts and drops back; the
   * large one's lever is pulled, its gate opens, and an ore (or, stealing material, a bale) rolls out to him.
   */
  steal(k: number, what?: 'ore' | 'material'): void
  /**
   * The company's freight taking `ore` (of `capacity`) away, `k` 0 to 1 of the page's 4.5 seconds: the small one's
   * shutter rolls up and its crates slide out toward the station one by one; the large one's gate opens and the ore
   * runs down the belt while its heap sinks to nothing. `materialSlots` stay as they are.
   */
  freight(k: number, ore: number, capacity: number, materialSlots: number): void
  dispose(): void
}

const seg01 = (k: number, a: number, b: number) => Math.max(0, Math.min(1, (k - a) / (b - a)))
const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.002))

export function createWarehouseModel(kit: ResidentKit, size: WarehouseSize, surface: SurfaceKind, groundY: GroundY = () => 0): WarehouseModel {
  const own: Material[] = []
  const object = new Group()
  object.name = `warehouse-${size}`
  const g = new Group(); g.scale.setScalar(warehouseScale); object.add(g)
  const pl = warehouseBale[surface]

  const M: Make = (geo, color, parent, kind = 'body', lumps = 0.004) => mesh(finish(geo, { lumps }), kit.clay(color, kind), parent)
  const T: Make = (geo, color, parent, kind = 'metal') => M(geo, color, parent, kind, 0.0012)
  const doubleSided = (m: Mesh) => { const material = (m.material as Material).clone(); material.side = DoubleSide; own.push(material); m.material = material; return m }
  const glassMat = () => { const m = new MeshStandardMaterial({ color: '#cfe6ee', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }); own.push(m); return m }
  const lampOn = (color: string) => { const m = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.3 }); own.push(m); return m }
  const oreMat = new MeshStandardMaterial({ color: C.ore, emissive: '#c98a2b', emissiveIntensity: 0.35, roughness: 0.25 }); own.push(oreMat)
  const gemGeo = new OctahedronGeometry(0.13).scale(1, 1.35, 1)
  const gem = (parent: Group, s = 1) => { const m = new Mesh(gemGeo, oreMat); m.scale.setScalar(s); m.castShadow = true; parent.add(m); return m }

  function hazard(parent: Group, w: number, x: number, y: number, z: number, h = 0.12, rotY = 0) {
    const n = Math.max(2, Math.round(w / 0.16)), geoA: BufferGeometry[] = [], geoB: BufferGeometry[] = [], sw = w / n
    for (let i = 0; i < n; i++) (i % 2 ? geoA : geoB).push(new BoxGeometry(sw, h, 0.02).translate(-w / 2 + sw / 2 + i * sw, 0, 0))
    for (const [list, col] of [[geoA, C.hz], [geoB, C.dark]] as const) { const m = M(mergeGeometries(list), col, parent, 'glossy', 0); m.position.set(x, y, z); m.rotation.y = rotY }
  }
  function plate(parent: Group, title: string, sub: string, w: number, h: number, { bg = '#fbfaf6', fg = '#353632' } = {}) {
    const material = new MeshStandardMaterial({ roughness: 0.85 }); own.push(material)
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w)
      const draw = () => {
        const k = cv.getContext('2d'); if (!k) return
        k.fillStyle = bg; k.fillRect(0, 0, cv.width, cv.height)
        k.fillStyle = C.amber; k.fillRect(0, cv.height - 14, cv.width, 14)
        k.fillStyle = fg; k.textAlign = 'center'
        k.font = `${Math.round(cv.height * 0.36)}px Audiowide, sans-serif`; k.fillText(title, 256, cv.height * (sub ? 0.5 : 0.62))
        // The page's Outfit; the game registers it as 'Outfit Variable'.
        if (sub) { k.font = `${Math.round(cv.height * 0.15)}px 'Outfit Variable', Outfit, sans-serif`; k.fillStyle = '#62635c'; k.fillText(sub, 256, cv.height * 0.76) }
      }
      draw()
      const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4
      material.map = tex
      // The page waits for its fonts before drawing; here the plate is drawn again once they have loaded.
      document.fonts?.load?.(`40px Audiowide`).then(() => document.fonts.load(`20px 'Outfit Variable'`)).then(() => { draw(); tex.needsUpdate = true }).catch(() => {})
    }
    const m = new Mesh(new PlaneGeometry(w, h), material)
    parent.add(m); return m
  }
  function oreCrate(parent: Group, w = 0.46, h = 0.34, d = 0.46) {
    // A company crate: cream, graphite bands, an amber lid square (seen from above) and an amber window with ore in it.
    const c = new Group(); parent.add(c)
    T(rb(w, h, d, 0.05).translate(0, h / 2, 0), C.body, c)
    for (const y of [0.05, h - 0.05]) T(rb(w + 0.02, 0.035, d + 0.02, 0.015).translate(0, y, 0), C.frame, c)
    T(rb(w * 0.62, 0.02, d * 0.62, 0.008).translate(0, h + 0.005, 0), C.amber, c, 'glossy')
    T(rb(w * 0.6, h * 0.5, 0.03, 0.012).translate(0, h / 2, d / 2 + 0.005), C.amber, c, 'glossy')
    const o = gem(c, 0.7 * Math.min(1, h / 0.34)); o.position.set(0, h / 2, d / 2 + 0.03); o.scale.z *= 0.5
    return c
  }
  function bale(parent: Group, col: string, kind: ClayFinish, w = 0.44, h = 0.32, d = 0.44) {
    const b = new Group(); parent.add(b)
    M(rb(w, h, d, 0.1).translate(0, h / 2, 0), col, b, kind, 0.01)
    T(rb(0.06, h + 0.02, d + 0.02, 0.02).translate(0, h / 2, 0), C.frame, b)
    return b
  }

  // ---------------------------------------------------------------- B · the small one (the page's buildShed)
  function buildShed() {
    const RR = 1.05, B = 0.14, Z0 = -1.2, Z1 = 1.0, L = Z1 - Z0, ZC = (Z0 + Z1) / 2, RG = 0.2
    T(rb(2.4, B, 2.6, 0.05).translate(0, B / 2, ZC), C.frame, g, 'body')
    const shell = (a0: number, len: number) => doubleSided(T(new CylinderGeometry(RR, RR, L, 48, 1, true, a0, len).rotateX(Math.PI / 2).translate(0, B, ZC), C.body, g))
    shell(Math.PI / 2, Math.PI / 2 - RG); shell(Math.PI + RG, Math.PI / 2 - RG)
    g.add(new Mesh(new CylinderGeometry(RR - 0.01, RR - 0.01, L, 8, 1, true, Math.PI - RG, RG * 2).rotateX(Math.PI / 2).translate(0, B, ZC), glassMat()))
    // Corrugation: fine ribs, and a few heavy graphite ones.
    const fine: BufferGeometry[] = []
    for (let z = Z0 + 0.05; z < Z1 - 0.02; z += 0.1) fine.push(new TorusGeometry(RR + 0.01, 0.012, 4, 40, Math.PI).translate(0, B, z))
    M(mergeGeometries(fine), shade(C.body, 0.93), g, 'metal', 0)
    for (const z of [Z0 + 0.02, -0.65, ZC + 0.45, Z1 - 0.02]) T(new TorusGeometry(RR + 0.03, 0.035, 8, 44, Math.PI).translate(0, B, z), C.frame, g)
    // Amber waistline along both sides.
    for (const s of [-1, 1]) T(rb(0.04, 0.1, L, 0.02).translate(s * (RR + 0.01), B + 0.28, ZC), C.amber, g, 'glossy')
    // Front wall with the shutter opening; the back wall with the loose panel.
    const DW = 0.56, DH = 0.84
    const front = new Shape(); front.moveTo(-RR, 0); front.lineTo(-DW, 0); front.lineTo(-DW, DH); front.lineTo(DW, DH); front.lineTo(DW, 0); front.lineTo(RR, 0); front.absarc(0, 0, RR, 0, Math.PI, false)
    T(new ExtrudeGeometry(front, { depth: 0.08, bevelEnabled: false, curveSegments: 40 }).translate(0, B, Z1 - 0.08), C.light, g)
    const PW0 = -0.62, PW1 = -0.24, PH = 0.42
    const back = new Shape(); back.moveTo(-RR, 0); back.lineTo(PW0, 0); back.lineTo(PW0, PH); back.lineTo(PW1, PH); back.lineTo(PW1, 0); back.lineTo(RR, 0); back.absarc(0, 0, RR, 0, Math.PI, false)
    T(new ExtrudeGeometry(back, { depth: 0.08, bevelEnabled: false, curveSegments: 40 }).translate(0, B, Z0), C.light, g)
    const flap = new Group(); flap.position.set((PW0 + PW1) / 2, B + PH, Z0 - 0.01); g.add(flap)
    const fl = M(rb(PW1 - PW0 + 0.04, PH + 0.02, 0.04, 0.01).translate(0, -PH / 2, 0), '#b9b2a2', flap, 'metal', 0.006)
    fl.rotation.z = 0.06
    hazard(flap, PW1 - PW0, 0, -PH + 0.05, -0.03, 0.04)
    T(new CylinderGeometry(0.02, 0.02, 0.02, 8).rotateX(Math.PI / 2).translate(0.13, -0.04, -0.02), C.frame, flap)
    // Shutter: slats hanging from a roll box.
    T(rb(DW * 2 + 0.16, 0.16, 0.18, 0.04).translate(0, B + DH + 0.05, Z1 + 0.04), C.frame, g)
    const shutter = new Group(); shutter.position.set(0, B + DH - 0.02, Z1 - 0.02); g.add(shutter)
    for (let i = 0; i < 8; i++) T(rb(DW * 2 - 0.02, 0.1, 0.035, 0.015).translate(0, -0.055 - i * 0.104, 0), i % 2 ? C.frame : shade(C.frame, 1.25), shutter)
    hazard(g, DW * 2, 0, B + 0.04, Z1 + 0.03, 0.06)
    // Gauges: ore lamps right of the door, material lamps left (their colour is the planet's).
    const oreLamps: MeshStandardMaterial[] = [], matLamps: MeshStandardMaterial[] = []
    for (let i = 0; i < ORE_MAX; i++) { const m = lampOn(C.amber); const l = new Mesh(new SphereGeometry(0.042, 14, 10), m); l.position.set(0.78, B + 0.1 + i * 0.105, Z1 + 0.02); g.add(l); oreLamps.push(m) }
    for (let i = 0; i < MAT_MAX; i++) { const m = lampOn(pl.bale); const l = new Mesh(new SphereGeometry(0.042, 14, 10), m); l.position.set(-0.78, B + 0.1 + i * 0.105, Z1 + 0.02); g.add(l); matLamps.push(m) }
    // Roof hatch where the Miner drops.
    const HZ = -0.55, HY = B + RR
    T(rb(0.62, 0.12, 0.62, 0.04).translate(0, HY + 0.01, HZ), C.frame, g)
    const lid = new Group(); lid.position.set(0, HY + 0.08, HZ - 0.31); g.add(lid)
    T(rb(0.6, 0.05, 0.6, 0.03).translate(0, 0, 0.3), C.amber, lid, 'glossy')
    hazard(lid, 0.5, 0, 0.035, 0.3, 0.02, 0); lid.children.slice(-2).forEach(m => { m.rotation.x = -Math.PI / 2; m.position.set(0, 0.03, 0.3) })
    // Inside: floor, ore crates on the left, bales on the right.
    M(rb(2.0, 0.03, L - 0.1, 0.01).translate(0, B + 0.015, ZC), C.inner, g)
    const oreSlots: Group[] = [], matSlots: Group[] = []
    for (const y of [0, 1]) for (const z of [-0.8, -0.3, 0.2]) { const c = oreCrate(g, 0.42, 0.32, 0.42); c.position.set(-0.48, B + 0.03 + y * 0.42, z); c.userData.z0 = z; oreSlots.push(c) }
    for (const z of [-0.8, -0.3, 0.2]) { const b = bale(g, pl.bale, pl.kind, 0.42, 0.32, 0.42); b.position.set(0.48, B + 0.03, z); matSlots.push(b) }
    // Sign on a post beside the door.
    for (const x of [-1.62, -0.9]) T(rb(0.05, 0.9, 0.05, 0.02).translate(x, 0.45 + B, Z1 + 0.5), C.frame, g)
    const sp = plate(g, ...SIGNS.small, 0.86, 0.3); sp.position.set(-1.26, B + 0.78, Z1 + 0.53)

    return {
      // The pad's corners, where the model meets the ground.
      corners: [[-1.2, ZC - 1.3], [1.2, ZC - 1.3], [-1.2, ZC + 1.3], [1.2, ZC + 1.3]] as [number, number][],
      hover: [0, HY + 1.6, HZ], drop: [0, HY - 0.1, HZ],
      steal(k: number) { flap.rotation.x = 1.25 * ease(seg01(k, 0.05, 0.2)) * (1 - ease(seg01(k, 0.82, 0.92))) },
      freight(k: number, ore: number, capacity: number, mat: number) {
        this.setStock(ore / capacity, mat)
        shutter.scale.y = 1 - 0.92 * ease(seg01(k, 0, 0.15)) * (1 - ease(seg01(k, 0.9, 1)))
        const n = Math.ceil(ORE_MAX * Math.min(1, ore / capacity) - 1e-9), t = seg01(k, 0.15, 0.88)
        oreSlots.forEach((c, i) => {
          if (i >= n) return
          const ord = n - 1 - i, kk = Math.max(0, Math.min(1, t * n - ord * 0.85))
          c.visible = kk < 1; c.position.z = (c.userData.z0 as number) + kk * 3.0; c.position.x = -0.48 + 0.48 * ease(kk * 2)
        })
      },
      setStock(ore01: number, mat: number) {
        const ore = Math.ceil(ORE_MAX * Math.max(0, Math.min(1, ore01)) - 1e-9)
        // Back in its place (the page puts the crates back where they were once its freight is over).
        oreSlots.forEach((c, i) => { c.visible = i < ore; c.position.z = c.userData.z0 as number; c.position.x = -0.48 })
        matSlots.forEach((b, i) => { b.visible = i < mat })
        oreLamps.forEach((m, i) => { m.emissiveIntensity = i < ore ? 1.1 : 0 })
        matLamps.forEach((m, i) => { m.emissiveIntensity = i < mat ? 0.7 : 0 })
      },
      intake(k: number) { lid.rotation.x = -1.9 * ease(k < 0.5 ? k * 3 : (1 - k) * 3 > 1 ? 1 : (1 - k) * 3) },
    }
  }

  // ---------------------------------------------------------------- A · the large one (the page's buildSilo)
  function buildSilo() {
    const Y0 = 1.2, Y1 = 2.9, RR = 0.95, GAP = 0.3
    T(new CylinderGeometry(1.15, 1.22, 0.14, 44).translate(0, 0.07, 0), C.frame, g, 'body')
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; T(rb(0.15, Y0 + 0.05, 0.15, 0.04).translate(Math.sin(a) * 0.86, (Y0 + 0.05) / 2 + 0.1, Math.cos(a) * 0.86), C.frame, g) }
    T(new CylinderGeometry(RR, 0.2, 0.6, 44).translate(0, Y0 - 0.3, 0), C.body, g)
    // The barrel, open at the front for its sight glass.
    doubleSided(T(new CylinderGeometry(RR, RR, Y1 - Y0, 56, 1, true, GAP, Math.PI * 2 - GAP * 2).translate(0, (Y0 + Y1) / 2, 0), C.body, g))
    g.add(new Mesh(new CylinderGeometry(RR - 0.005, RR - 0.005, Y1 - Y0, 12, 1, true, -GAP, GAP * 2).translate(0, (Y0 + Y1) / 2, 0), glassMat()))
    for (const s of [-1, 1]) T(rb(0.07, Y1 - Y0 + 0.04, 0.07, 0.02).translate(Math.sin(s * GAP) * (RR + 0.01), (Y0 + Y1) / 2, Math.cos(s * GAP) * (RR + 0.01)), C.frame, g)
    for (let i = 1; i <= 6; i++) { const y = Y0 + 0.05 + (Y1 - Y0 - 0.15) * i / 6, a = GAP + 0.06; const t = T(rb(0.12, 0.025, 0.03, 0.01), C.frame, g); t.position.set(Math.sin(a) * (RR + 0.02), y, Math.cos(a) * (RR + 0.02)); t.rotation.y = a }
    T(new CylinderGeometry(RR + 0.02, RR + 0.02, 0.14, 56, 1, true, GAP + 0.04, Math.PI * 2 - GAP * 2 - 0.08).translate(0, 2.05, 0), C.amber, g, 'glossy')
    for (const y of [Y0 + 0.02, Y1 - 0.02]) T(new TorusGeometry(RR + 0.01, 0.035, 8, 56).rotateX(Math.PI / 2).translate(0, y, 0), C.frame, g)
    // The ore inside: a column that rises with the stock, a lumpy heap on top.
    const fill = new Group(); fill.position.y = Y0; g.add(fill)
    const fillMat = new MeshStandardMaterial({ color: '#c08f1c', emissive: '#8a5a0c', emissiveIntensity: 0.45, roughness: 0.45 }); own.push(fillMat)
    const fillCol = new Mesh(new CylinderGeometry(RR - 0.06, RR - 0.06, 1, 40).translate(0, 0.5, 0), fillMat); fill.add(fillCol)
    const heap = new Group(); g.add(heap)
    const hrnd = mulberry(5)
    for (let i = 0; i < 16; i++) { const a = hrnd() * 6.28, r = Math.sqrt(hrnd()) * 0.75; const o = gem(heap, 0.8 + hrnd() * 0.6); o.position.set(Math.cos(a) * r, 0.05 + (0.75 - r) * 0.25, Math.sin(a) * r); o.rotation.set(hrnd(), hrnd() * 3, hrnd()) }
    // Roof and the intake funnel, with four landing lamps for the Miner.
    T(new CylinderGeometry(0.52, RR + 0.03, 0.34, 48).translate(0, Y1 + 0.17, 0), C.body, g)
    doubleSided(T(new CylinderGeometry(0.56, 0.4, 0.26, 40, 1, true).translate(0, Y1 + 0.46, 0), C.amber, g, 'glossy'))
    T(new TorusGeometry(0.56, 0.05, 10, 40).rotateX(Math.PI / 2).translate(0, Y1 + 0.59, 0), C.amber, g, 'glossy')
    M(new CircleGeometry(0.41, 32).rotateX(-Math.PI / 2).translate(0, Y1 + 0.35, 0), C.dark, g)
    const peek = new Group(); peek.position.y = Y1 + 0.38; g.add(peek)
    for (const [x, z, s] of [[0, 0, 1], [0.17, 0.08, 0.8], [-0.14, 0.12, 0.75], [0.05, -0.17, 0.7]]) { const o = gem(peek, s); o.position.set(x, 0.06, z) }
    const lamps: MeshStandardMaterial[] = []
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, m = lampOn(C.amber); const l = new Mesh(new SphereGeometry(0.06, 14, 10), m); l.position.set(Math.cos(a) * 0.66, Y1 + 0.58, Math.sin(a) * 0.66); g.add(l); lamps.push(m) }
    // Discharge chute toward the station, its gate and lever; a short belt to the cargo side.
    const chute = T(rb(0.34, 0.26, 0.62, 0.05), C.frame, g); chute.position.set(0, 0.55, 0.3); chute.rotation.x = 0.55
    const gate = new Group(); gate.position.set(0, 0.5, 0.6); g.add(gate)
    T(rb(0.38, 0.3, 0.05, 0.02).translate(0, -0.15, 0), C.amber, gate, 'glossy')
    hazard(gate, 0.36, 0, -0.27, 0.03, 0.05)
    const lever = new Group(); lever.position.set(0.24, 0.55, 0.52); g.add(lever)
    T(new CylinderGeometry(0.018, 0.018, 0.3, 8).translate(0, 0.15, 0), C.frame, lever)
    T(new SphereGeometry(0.05, 12, 8).translate(0, 0.3, 0), C.amber, lever, 'glossy')
    lever.rotation.x = -0.4
    T(rb(0.52, 0.08, 1.5, 0.03).translate(0, 0.3, 1.55), C.dark, g, 'body')
    for (let i = 0; i < 7; i++) T(new CylinderGeometry(0.03, 0.03, 0.52, 8).rotateZ(Math.PI / 2).translate(0, 0.35, 0.9 + i * 0.22), C.inner, g)
    for (const z of [1.0, 2.1]) for (const x of [-0.2, 0.2]) T(rb(0.06, 0.3, 0.06, 0.02).translate(x, 0.12, z), C.frame, g)
    // The material shelf, a lean-to on the right.
    const sh = new Group(); sh.position.set(1.62, 0, -0.05); g.add(sh)
    for (const x of [-0.42, 0.42]) for (const z of [-0.5, 0.5]) T(rb(0.07, 1.12, 0.07, 0.02).translate(x, 0.56, z), C.frame, sh)
    for (const y of [0.16, 0.62]) T(rb(0.92, 0.05, 1.08, 0.02).translate(0, y, 0), C.body, sh)
    const roof = T(rb(1.06, 0.05, 1.22, 0.02), C.frame, sh); roof.position.set(0, 1.12, 0); roof.rotation.z = -0.22
    hazard(sh, 0.9, 0, 0.1, 0.56, 0.06)
    const matSlots = ([[-0.2, 0.185, -0.24], [-0.2, 0.185, 0.24], [0.18, 0.645, 0]] as const).map(p => { const b = bale(sh, pl.bale, pl.kind, 0.42, 0.34, 0.42); b.position.set(p[0], p[1], p[2]); return b })
    // Sign: a flat plate on the barrel's front left.
    const sp = plate(g, ...SIGNS.large, 0.62, 0.3); const sa = -0.95; sp.position.set(Math.sin(sa) * (RR + 0.06), 2.45, Math.cos(sa) * (RR + 0.06)); sp.rotation.y = sa

    const d = Math.SQRT1_2 * 1.22
    // The page's flow(): eight ore lumps running from the chute down the belt toward the station.
    const flowGems = Array.from({ length: 8 }, () => { const m = gem(g, 0.8 / 1.25); m.visible = false; return m })
    // What rolls out of the chute to him: an ore, or a bale when he steals material.
    const drip = gem(g, 0.9); drip.visible = false
    const dripBale = bale(g, pl.bale, pl.kind, 0.22, 0.16, 0.22); dripBale.visible = false
    return {
      corners: [[-d, -d], [d, -d], [-d, d], [d, d]] as [number, number][],
      hover: [0, Y1 + 1.75, 0], drop: [0, Y1 + 0.4, 0],
      freight(k: number, ore: number, capacity: number, mat: number) {
        const open = ease(seg01(k, 0, 0.1)) * (1 - ease(seg01(k, 0.9, 1)))
        gate.rotation.x = 1.1 * open
        this.setStock(Math.round(ore * (1 - seg01(k, 0.1, 0.85))) / capacity, mat)
        const t = seg01(k, 0.1, 0.85)
        flowGems.forEach((m, i) => {
          const kk = (t * 6 + i / flowGems.length) % 1
          m.visible = t > 0 && t < 1
          m.position.set(0, lerp(0.38, 0.4, kk), lerp(0.75, 2.4, kk)); m.rotation.y = kk * 6 + i
        })
      },
      steal(k: number, what: 'ore' | 'material' = 'ore') {
        const pull = seg01(k, 0.1, 0.35), back = seg01(k, 0.75, 0.95)
        lever.rotation.x = -0.4 + 1.1 * ease(pull) - 1.1 * ease(back)
        gate.rotation.x = 1.1 * ease(seg01(k, 0.2, 0.4)) * (1 - ease(back))
        const f = seg01(k, 0.38, 0.62), item = what === 'material' ? dripBale : drip
        drip.visible = false; dripBale.visible = false
        item.visible = f > 0 && f < 1
        item.position.set(lerp(0, 0.36, f), lerp(0.42, 0.5, f) + Math.sin(f * Math.PI) * 0.3, lerp(0.7, 0.9, f))
      },
      setStock(ore01: number, mat: number) {
        const f = Math.max(0, Math.min(1, ore01)), h = 0.05 + (Y1 - Y0 - 0.15) * f
        fillCol.scale.y = h; fill.visible = f > 0
        heap.position.y = Y0 + h; heap.visible = f > 0
        // The page shows the peek one step short of full (CAP.silo - 1 of 12).
        peek.visible = f >= 11 / 12 - 1e-9; peek.position.y = Y1 + 0.38 + (f >= 1 ? 0.04 : -0.04)
        matSlots.forEach((b, i) => { b.visible = i < mat })
      },
      intake(k: number, seconds = 0) { lamps.forEach((m, i) => { m.emissiveIntensity = k > i * 0.12 ? 1.2 * (0.6 + 0.4 * Math.sin(seconds * 9)) : 0 }) },
    }
  }

  const built = size === 'small' ? buildShed() : buildSilo()
  // The page's unload: three lumps fall from below the Miner (0.6 of its scene units, so 0.6 / K here) into the opening.
  const K = 1.25
  const fall = [0, 1, 2].map(() => { const m = gem(g, 0.7 / K); m.visible = false; return m })
  // The page's pad is flat; on the planet it stands on the lowest of its corners, so it never hangs in the air.
  g.position.y = Math.min(...built.corners.map(([x, z]) => groundY(x, z))) * warehouseScale
  built.setStock(0, 0)

  return {
    object,
    size,
    setStock: built.setStock,
    intake: built.intake,
    steal: (k: number, what: 'ore' | 'material' = 'ore') => built.steal(k, what),
    freight: (k: number, ore: number, capacity: number, mat: number) => built.freight(k, ore, capacity, mat),
    drops(f: number) {
      const { hover, drop } = built
      fall.forEach((m, i) => {
        const ff = Math.max(0, Math.min(1, f * 1.3 - i * 0.15))
        m.visible = ff > 0 && ff < 1
        m.position.set(drop[0] + (i - 1) * 0.08 / K, lerp(hover[1] - 0.6 / K, drop[1], ff * ff), drop[2])
        m.rotation.y = ff * 5
      })
    },
    dispose() {
      object.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() })
      gemGeo.dispose()
      own.forEach(material => { (material as MeshStandardMaterial).map?.dispose(); material.dispose() })
    },
  }
}
