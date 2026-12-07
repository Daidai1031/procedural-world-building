import {
  BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, CapsuleGeometry, ExtrudeGeometry, Group, Material, Mesh,
  MeshStandardMaterial, OctahedronGeometry, Path, PlaneGeometry, SRGBColorSpace, Shape, SphereGeometry, TorusGeometry, BoxGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { ClayFinish } from './clayResidents'
import { finish, makeEye, makeLegs, mesh, mulberry, pebble, type ClayEye } from './clayResidents'
import type { ResidentKit } from './residents'

// D-113/D-114: the Star Poacher (the "Ore Pilferer") and the prison cart (the "containment rover"), ported from
// docs/boards/stations-trains.html, the patrol page (option C). Built in the page's units; the views draw them at
// `pageScale` (one page unit is 0.2 world units, as the page says), so he stands about 0.15 tall and the rover is
// 0.62 long. Colours, shapes and actions are the page's.

export const pageScale = 0.2

type Paint = (color: string, kind?: ClayFinish) => Material
const PO = { body: '#5d5f6e', dark: '#3a3a44', mask: '#26252b', hat: '#e0b23a', sack: '#b08d5a', wood: '#8c6a45', steel: '#868b92', ore: '#e0b070' }
const TM = { frame: '#3b3a37', dark: '#2c2c2b', amber: '#c9892f' }
const MINE = { dark: '#2c2c2b', amber: '#e0a43a' }

const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t)
const win = (k: number, a = 0.15) => Math.min(ease(k / a), ease((1 - k) / a))
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`
}
const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.002))

function painter(kit: ResidentKit) {
  const paint: Paint = (color, kind) => kit.clay(color, kind)
  const M = (geo: BufferGeometry, color: string, parent: Group, kind: ClayFinish = 'body', lumps = 0.004) => mesh(finish(geo, { lumps }), paint(color, kind), parent)
  // Company parts: smooth, barely touched.
  const T = (geo: BufferGeometry, color: string, parent: Group, kind: ClayFinish = 'metal') => M(geo, color, parent, kind, 0.0012)
  return { paint, M, T }
}

// ---------------------------------------------------------------- the pilferer

export type PilfererAction = 'dig' | 'grab' | 'startle' | 'innocent'
export type PilfererGait = 'sneak' | 'walk' | 'run' | 'sulk' | null

export interface PilfererPose {
  /** How it walks, or null standing. */
  gait: PilfererGait
  /** 0..1: tucked in, eyes shut, "a rock" (the hat and its lamp still show). */
  hide: number
  /** Hugging an ore to its chest. */
  holding: boolean
  /**
   * D-118, docs/boards/warehouse.html's steal: `squeeze` 0..1 squashes him to 0.65 of his height (through the small
   * warehouse's flap); `reach` 0..1, when given, raises his right arm to the large one's lever and pulls it down;
   * `hop` lifts him (page units); `carry` is what he hugs: the ore, or a bale of the planet's material.
   */
  squeeze?: number
  reach?: number | null
  hop?: number
  carry?: 'ore' | 'bale'
}

export interface PilfererModel {
  /** His hard hat: where his head is, as drawn. */
  head: Group
  object: Group
  /** Plays an action once; 'dig' and 'innocent' can be held with `hold`. */
  play(action: PilfererAction, hold?: boolean): void
  action(): PilfererAction | null
  update(pose: PilfererPose, seconds: number, delta: number): void
  /** D-118: the colour and finish of the bale he hugs when he steals material (the planet's, docs/boards/warehouse.html). */
  setBale(color: string, kind: ClayFinish): void
  dispose(): void
}

const actionLength: Record<PilfererAction, number> = { dig: 3, grab: 0.9, startle: 0.7, innocent: 3.4 }

export function createPilfererModel(kit: ResidentKit): PilfererModel {
  const { paint, M } = painter(kit)
  const object = new Group()
  object.name = 'star-poacher'
  const sized = new Group(); sized.scale.setScalar(pageScale * 0.9); object.add(sized)
  const jump = new Group(); sized.add(jump)
  const act = new Group(); jump.add(act)

  const body = new Group(); body.position.y = 0.06; act.add(body)
  M(pebble(0.34, 1, 1, 0.95, 41).translate(0, 0.34, 0), PO.body, body)
  // A black band around the face, like a bandit's mask; the eyes sit on it.
  M(new TorusGeometry(0.315, 0.06, 10, 44).rotateX(Math.PI / 2).translate(0, 0.45, 0.01), PO.mask, body)
  const eyes: ClayEye[] = [makeEye(paint, body, 0.1, -0.13, 0.46, 0.31, '#c98a2b'), makeEye(paint, body, 0.1, 0.13, 0.46, 0.31, '#c98a2b')]
  // A hard hat the company threw out: dented, a little crooked, its lamp still works.
  const hat = new Group(); hat.position.set(0.02, 0.6, -0.02); hat.rotation.z = -0.16; body.add(hat)
  M(new SphereGeometry(0.29, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 1.05), PO.hat, hat, 'glossy')
  M(new CylinderGeometry(0.37, 0.37, 0.03, 30).translate(0, 0.01, 0.04), PO.hat, hat, 'glossy')
  M(new SphereGeometry(0.05, 10, 8).translate(-0.12, 0.2, 0.12), shade(PO.hat, 0.8), hat, 'glossy')
  const lampMat = new MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0.9, roughness: 0.3 })
  hat.add(new Mesh(new CylinderGeometry(0.055, 0.06, 0.06, 16).rotateX(Math.PI / 2).translate(0, 0.12, 0.29), lampMat))
  // The only resident with hands, because it has things to carry.
  const arms = [-1, 1].map(s => {
    const p = new Group(); p.position.set(s * 0.3, 0.38, 0.04); body.add(p)
    M(new CapsuleGeometry(0.05, 0.14, 3, 10).translate(0, -0.1, 0), PO.body, p)
    M(new SphereGeometry(0.065, 12, 8).translate(0, -0.2, 0), PO.dark, p)
    p.userData.s = s
    return p
  })
  const sack = new Group(); sack.position.set(0.04, 0.42, -0.32); body.add(sack)
  M(pebble(0.29, 1, 1.15, 0.9, 7), PO.sack, sack)
  M(new TorusGeometry(0.08, 0.025, 6, 16).rotateX(Math.PI / 2).translate(0, 0.32, 0), shade(PO.sack, 0.7), sack)
  for (const [x, z] of [[-0.06, 0.04], [0.07, -0.02]]) M(new OctahedronGeometry(0.06).translate(x, 0.36, z), PO.ore, sack, 'glossy', 0)
  const pick = new Group(); body.add(pick)
  M(new CylinderGeometry(0.02, 0.022, 0.5, 8).translate(0, 0.25, 0), PO.wood, pick)
  M(new TorusGeometry(0.15, 0.024, 6, 16, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.5, 0), PO.steel, pick, 'metal')
  const pickRest = { p: [0.22, 0.4, -0.3] as const, r: [-0.5, 0, -0.5] as const }
  const restPick = () => { pick.position.set(...pickRest.p); pick.rotation.set(...pickRest.r) }
  restPick()
  const oreMat = new MeshStandardMaterial({ color: PO.ore, emissive: '#c98a2b', emissiveIntensity: 0.5, roughness: 0.25 })
  const ore = new Mesh(new OctahedronGeometry(0.12).scale(1, 1.45, 1), oreMat); ore.position.set(0, 0.24, 0.38); ore.visible = false; body.add(ore)
  // D-118: a bale of material in his arms instead of the ore (docs/boards/warehouse.html's bale, at the ore's place).
  const bale = new Group(); bale.position.copy(ore.position); bale.visible = false; body.add(bale)
  let baleParts: Mesh[] = []
  const legs = makeLegs(paint, act, PO.dark, 0.15, 0.17)
  const own: Material[] = [lampMat, oreMat]

  const rnd = mulberry(77)
  let running: { id: PilfererAction; t: number; hold: boolean } | null = null
  let phase = 0, blink = 2 + rnd() * 2, blinkT = -1, hide = 0, hug = 0

  function endAction() {
    if (!running) return
    restPick(); body.rotation.set(0, 0, 0); act.position.set(0, 0, 0); hat.position.y = 0.6
    eyes.forEach(e => { e.g.scale.setScalar(1); e.pupil.position.set(e.pupil.position.x, 0, e.pupil.position.z) })
    running = null
  }
  function play(id: PilfererAction, hold = false) {
    if (running?.id === id) { running.hold = hold; return }
    endAction()
    running = { id, t: 0, hold }
    if (id === 'grab') { ore.visible = true; ore.scale.setScalar(0.01) }
  }

  function runAction(id: PilfererAction, k: number) {
    if (id === 'dig') {
      const sw = Math.abs(Math.sin(k * Math.PI * 3))
      pick.position.set(0.12, 0.45, 0.12); pick.rotation.set(-0.7 + 2.6 * (1 - sw), 0, 0)
      arms.forEach(a => { a.rotation.x = -2.2 + 2.0 * (1 - sw) })
      body.rotation.x = 0.18 * (1 - sw)
    } else if (id === 'grab') {
      ore.visible = true; ore.scale.setScalar(Math.max(0.01, ease(k)))
      act.position.y = Math.sin(k * Math.PI) * 0.06
      eyes.forEach(e => e.g.scale.setScalar(1 + 0.25 * Math.sin(k * Math.PI)))
    } else if (id === 'startle') {
      const b = Math.sin(k * Math.PI)
      act.position.y = b * 0.22
      eyes.forEach(e => e.g.scale.setScalar(1 + 0.45 * b))
      hat.position.y = 0.6 + b * 0.12
    } else {
      // Innocent: a little sway, eyes wide and looking up, a slow double blink.
      const w = win(k, 0.15)
      body.rotation.z = Math.sin(k * Math.PI * 4) * 0.09 * w
      act.position.y = k < 0.12 ? Math.sin(k / 0.12 * Math.PI) * 0.05 : 0
      eyes.forEach(e => { e.pupil.position.y = e.r * 0.34 * w; e.pupil.position.x = 0; e.g.scale.setScalar(1 + 0.18 * w) })
      if ((k > 0.45 && k < 0.53) || (k > 0.8 && k < 0.86)) eyes.forEach(e => { e.lid.scale.y = 0.15 })
    }
  }

  function update(pose: PilfererPose, seconds: number, delta: number) {
    // Clay moves on twelves, like stop motion.
    const t = Math.floor(seconds * 12) / 12
    hide += (pose.hide - hide) * Math.min(1, delta * (pose.hide > hide ? 3.2 : 1.1))
    body.position.y = 0.06 - 0.14 * hide
    eyes.forEach(e => { e.lid.scale.y = Math.max(0.05, 1 - hide) })
    // The gait: sneaking lifts each step high and bends over; running swings the arms; sulking drags.
    const moving = !!pose.gait && !running
    const f = pose.gait === 'run' ? 22 : pose.gait === 'sneak' ? 7 : pose.gait === 'sulk' ? 6 : 13
    phase += moving ? delta * f : 0
    const sw = moving ? Math.sin(phase) : 0
    legs.forEach((l, i) => { l.scale.y = Math.max(0.01, 1 - hide); l.rotation.x = sw * (i ? -1 : 1) * (pose.gait === 'sneak' ? 0.9 : 0.7) })
    jump.position.y = moving ? Math.abs(Math.sin(phase)) * (pose.gait === 'sneak' ? 0.09 : pose.gait === 'run' ? 0.07 : 0.03) : 0
    if (!running) body.rotation.x = moving && pose.gait === 'sneak' ? 0.25 : moving && pose.gait === 'run' ? 0.15 : 0
    // Arms by its sides, or hugging the ore; running swings them.
    hug += ((pose.holding ? 1 : 0) - hug) * Math.min(1, delta * 8)
    const hugged = pose.holding || running?.id === 'grab'
    ore.visible = hugged && pose.carry !== 'bale'
    bale.visible = hugged && pose.carry === 'bale'
    if (bale.visible && running?.id === 'grab') bale.scale.setScalar(ore.scale.x)
    else bale.scale.setScalar(1)
    // D-118: squeezed through the flap; a hop of glee.
    const squeeze = pose.squeeze ?? 0
    body.scale.set(1, 1 - 0.35 * squeeze, 1)
    if (!running) act.position.y = pose.hop ?? 0
    if (!running || running.id === 'innocent' || running.id === 'startle') arms.forEach(a => {
      const s = a.userData.s as number
      const swing = moving && pose.gait === 'run' && !pose.holding ? Math.sin(phase + (s > 0 ? Math.PI : 0)) * 1.2 : 0
      a.rotation.x = -1.15 * hug + swing
      a.rotation.z = (hug > 0.5 ? -0.45 : 0.22) * s
    })
    // D-118: the page's lever pull with one arm (its arms[0]).
    if (pose.reach !== undefined && pose.reach !== null) { arms[0].rotation.x = -2.0 + 0.9 * pose.reach; arms[0].rotation.z = 0.3 }
    if (running) {
      running.t += delta
      const length = actionLength[running.id]
      if (running.t >= length) {
        if (running.hold) running.t -= length
        else endAction()
      }
      if (running) runAction(running.id, running.t / length)
    }
    // Blink now and then, unless an action or hiding has the eyes.
    if (!running && hide < 0.05) {
      if (blinkT < 0) { blink -= delta; if (blink < 0) blinkT = 0 }
      else { blinkT += delta; if (blinkT > 0.22) { blinkT = -1; blink = 2.5 + rnd() * 3 } }
      const shut = blinkT >= 0 ? Math.sin(Math.min(1, blinkT / 0.22) * Math.PI) : 0
      eyes.forEach(e => { e.lid.scale.y = Math.max(0.08, 1 - 0.92 * shut) })
    }
    // The lamp on the hat stays lit, even playing a rock.
    lampMat.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.05
  }

  return {
    object, head: hat, play, action: () => running?.id ?? null, update,
    setBale(color, kind) {
      baleParts.forEach(m => { bale.remove(m); m.geometry.dispose() })
      // The page's bale (docs/boards/warehouse.html: rounded, a graphite strap round it), at half its size: the ore's in his arms.
      const w = 0.22, h = 0.16, d = 0.22
      baleParts = [
        M(new RoundedBoxGeometry(w, h, d, 3, 0.05).translate(0, 0, 0), color, bale, kind, 0.01),
        M(new RoundedBoxGeometry(0.03, h + 0.01, d + 0.01, 3, 0.01), '#3b3a37', bale, 'metal', 0.0012),
      ]
    },
    dispose() {
      object.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() })
      own.forEach(material => material.dispose())
    },
  }
}

// ---------------------------------------------------------------- the containment rover

export interface RoverModel {
  object: Group
  /** Where he steps on, at the foot of the folded-down hatch, and where he sits inside, in the rover's own frame. */
  hinge: [number, number, number]
  seat: [number, number, number]
  pod: Group
  /** open: 0 shut to 1 a ramp. lights: the beacon flashes. rolled: how far it has driven, for the wheels. */
  update(state: { open: number; lights: boolean; rolled: number }, seconds: number): void
  dispose(): void
}

function panel(w: number, h: number, holes: (['circle', number, number, number] | ['arch', number, number, number])[], depth = 0.08) {
  // A flat wall with cut-outs, centred on x, standing from y = 0 to h.
  const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0)
  for (const hole of holes) {
    const p = new Path()
    if (hole[0] === 'circle') p.absarc(hole[1], hole[2], hole[3], 0, Math.PI * 2, true)
    else { const [, x0, x1, y1] = hole, r = (x1 - x0) / 2; p.moveTo(x0, 0.001); p.lineTo(x0, y1 - r); p.absarc((x0 + x1) / 2, y1 - r, r, Math.PI, 0, true); p.lineTo(x1, 0.001); p.lineTo(x0, 0.001) }
    s.holes.push(p)
  }
  return new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 36 }).translate(0, 0, -depth / 2)
}

export function createRoverModel(kit: ResidentKit): RoverModel {
  const { M, T } = painter(kit)
  const object = new Group()
  object.name = 'prison-cart'
  // The page builds it along +x; the views face things along +z.
  const g = new Group(); g.rotation.y = -Math.PI / 2; g.scale.setScalar(pageScale); object.add(g)
  const C = { shell: '#dcdad3', light: '#ecebe6', inner: '#8f8d86' }
  const own: Material[] = []
  const hazard = (parent: Group, w: number, x: number, y: number, z: number, h = 0.12, rotY = 0) => {
    const n = Math.round(w / 0.16), a: BufferGeometry[] = [], b: BufferGeometry[] = []
    for (let i = 0; i < n; i++) (i % 2 ? a : b).push(new BoxGeometry(0.16, h, 0.02).translate(-w / 2 + 0.08 + i * 0.16, 0, 0))
    for (const [list, color] of [[a, MINE.amber], [b, MINE.dark]] as const) {
      if (!list.length) continue
      const m = M(mergeGeometries(list), color, parent, 'glossy', 0); m.position.set(x, y, z); m.rotation.y = rotY
    }
  }
  const wheels: Group[] = []
  for (const x of [-1.05, 0, 1.05]) for (const s of [-1, 1]) {
    const w = new Group(); w.position.set(x, 0.3, s * 0.8); g.add(w); wheels.push(w)
    T(new CylinderGeometry(0.3, 0.3, 0.24, 26).rotateX(Math.PI / 2), TM.frame, w, 'body')
    T(new CylinderGeometry(0.15, 0.15, 0.26, 18).rotateX(Math.PI / 2), C.light, w)
    T(rb(0.22, 0.05, 0.27, 0.01), TM.dark, w)
    T(rb(0.12, 0.34, 0.1, 0.03).translate(x, 0.5, s * 0.66), TM.frame, g)
  }
  T(rb(3.0, 0.26, 1.36, 0.08).translate(0, 0.62, 0), C.shell, g)
  // The containment pod: hollow, with a hatch on the near side that folds down into a ramp.
  const L = 1.9, Wd = 1.3, H = 1.0, px = -0.45, fy = 0.75
  const pod = new Group(); pod.position.set(px, fy, 0); g.add(pod)
  T(rb(L - 0.1, 0.04, Wd - 0.1, 0.02), C.inner, pod, 'body')
  T(panel(L, H, []).translate(0, 0, -Wd / 2 + 0.04), C.light, pod)
  T(panel(L, H, [['arch', -0.42, 0.42, 0.95]]).translate(0, 0, Wd / 2 - 0.04), C.light, pod)
  for (const s of [-1, 1]) T(new SphereGeometry(1, 30, 18, 0, Math.PI).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2).scale(0.3, H / 2 + 0.18, Wd / 2).translate(s * (L / 2 - 0.02), H / 2, 0), C.light, pod)
  T(new CylinderGeometry(Wd / 2 + 0.03, Wd / 2 + 0.03, L, 40, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.4, 1).translate(0, H, 0), C.light, pod)
  T(rb(0.9, 0.08, 0.35, 0.03).translate(0, 0.13, -0.42), C.inner, pod, 'body')
  // A plate on the pod: the company calls a pilferer an "asset recovery".
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
  if (canvas) {
    canvas.width = 512; canvas.height = 96
    const k = canvas.getContext('2d')
    if (k) { k.fillStyle = '#ecebe6'; k.fillRect(0, 0, 512, 96); k.fillStyle = '#3b3a37'; k.font = '44px Audiowide, sans-serif'; k.textAlign = 'center'; k.fillText('ASSET RECOVERY', 256, 62) }
    const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace
    const plateMat = new MeshStandardMaterial({ map: texture, roughness: 0.9 }); own.push(plateMat)
    const plate = new Mesh(new PlaneGeometry(0.62, 0.12), plateMat); plate.position.set(-0.67, 0.72, Wd / 2 + 0.03); pod.add(plate)
  }
  const hatch = new Group(); hatch.position.set(0, 0, Wd / 2 + 0.035); pod.add(hatch)
  T(rb(0.82, 0.94, 0.05, 0.03).translate(0, 0.47, 0), C.shell, hatch)
  T(new TorusGeometry(0.17, 0.03, 8, 30).translate(0, 0.56, 0.03), TM.frame, hatch)
  const glass = new MeshStandardMaterial({ color: '#cfe6ee', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false }); own.push(glass)
  hatch.add(new Mesh(new CircleGeometry(0.16, 30).translate(0, 0.56, 0.03), glass))
  for (const y of [0.05, 0.9]) hazard(hatch, 0.78, 0, y, 0.035, 0.05)
  // Head with the company's single eye.
  T(rb(0.85, 0.72, 1.16, 0.26).translate(0.98, 1.08, 0), C.shell, g)
  T(new TorusGeometry(0.2, 0.04, 10, 30).rotateY(Math.PI / 2).translate(1.41, 1.12, 0), TM.frame, g)
  const lensMat = new MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0.4, roughness: 0.2 }); own.push(lensMat)
  g.add(new Mesh(new SphereGeometry(0.19, 24, 14).scale(0.35, 1, 1).translate(1.39, 1.12, 0), lensMat))
  hazard(g, 1.3, 1.53, 0.55, 0, 0.16, Math.PI / 2)
  T(new CylinderGeometry(0.015, 0.015, 0.6, 6).translate(1.15, 1.7, -0.4), TM.frame, g)
  T(new SphereGeometry(0.04, 8, 6).translate(1.15, 2.0, -0.4), TM.amber, g)
  T(new CylinderGeometry(0.15, 0.15, 0.05, 20).translate(px, fy + H + 0.27, 0), TM.frame, g)
  const beaconMat = new MeshStandardMaterial({ color: '#f0c860', emissive: '#ffb020', emissiveIntensity: 0.2, roughness: 0.3, transparent: true, opacity: 0.92 }); own.push(beaconMat)
  g.add(new Mesh(new CylinderGeometry(0.1, 0.12, 0.18, 20).translate(px, fy + H + 0.38, 0), beaconMat))

  // In the object's frame (forward +z): the rover's +x is the object's +z, its +z the object's -x.
  const toObject = (x: number, y: number, z: number): [number, number, number] => [-z * pageScale, y * pageScale, x * pageScale]
  return {
    object, pod,
    hinge: toObject(px, 0.05, Wd / 2 + 0.6),
    seat: toObject(px - 0.45, fy + 0.05, 0.05),
    update({ open, lights, rolled }, seconds) {
      hatch.rotation.x = ease(open) * 2.3
      beaconMat.emissiveIntensity = lights ? (Math.sin(seconds * 11) > 0 ? 2.4 : 0.2) : 0.2
      lensMat.emissiveIntensity = lights ? 1.2 : 0.4
      wheels.forEach(w => { w.rotation.z = -rolled / (0.3 * pageScale) })
    },
    dispose() {
      object.traverse(child => { if (child instanceof Mesh) child.geometry.dispose() })
      own.forEach(material => material.dispose())
    },
  }
}
