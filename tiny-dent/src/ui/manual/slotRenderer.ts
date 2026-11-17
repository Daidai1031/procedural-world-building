import {
  ACESFilmicToneMapping, CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from 'three'
import { residentGuide, type ClayKind } from '../../content/residentGuide'
import { createClayModel, type ClayLook, type ClayModel } from '../../render/models/clayModels'
import { ACTIONS } from '../../render/models/clayActions'
import { clayEnvironment } from '../../render/models/clayResidents'
import { createResidentKit, type ResidentKit } from '../../render/models/residents'
import { reach } from './reach'

// The resident manual draws many small stages (a portrait, an emotion cell, a crowd). One WebGL renderer serves them
// all: each frame it renders a stage into its own corner of a shared canvas and copies that into the stage's 2D canvas,
// so the manual never holds more than one extra WebGL context however many stages a page shows.

export interface SlotItem { look: ClayLook; x: number; z?: number; /** Plays this emotion again and again. */ loop?: string; /** Plays a random emotion every few seconds. */ wander?: boolean; delay?: number }

interface Live {
  ctx: CanvasRenderingContext2D; pw: number; ph: number; scene: Scene; cam: PerspectiveCamera; kind: ClayKind
  models: { model: ClayModel; item: SlotItem; next: number }[]; disposables: { dispose(): void }[]
}

const GW = 1400, GH = 700
const standing = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
const live = new Set<Live>()
let gl: WebGLRenderer | null = null, kit: ResidentKit | null = null, shadowTexture: CanvasTexture | null = null
let raf = 0, last = 0, clock = 0, awakeUntil = 0

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function ensure() {
  if (gl) return true
  try {
    const renderer = new WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true })
    renderer.setPixelRatio(1); renderer.setSize(GW, GH, false); renderer.setScissorTest(true); renderer.toneMapping = ACESFilmicToneMapping
    gl = renderer
    kit = createResidentKit(clayEnvironment(renderer))
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 2, 32, 32, 30)
    g.addColorStop(0, 'rgba(60,40,25,.38)'); g.addColorStop(1, 'rgba(60,40,25,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    shadowTexture = new CanvasTexture(c)
    return true
  } catch { gl = null; return false }
}

/** How far the items reach, in model units, over everything they can do on this stage. A stage is framed and sized to hold all of it. */
export function slotExtent(kind: ClayKind, items: readonly SlotItem[]) {
  let minX = Infinity, maxX = -Infinity, minY = 0, maxY = 0
  for (const item of items) {
    // Wanderers may play any emotion; the rest idle, and play their one loop (or the signature when clicked).
    const ids = item.wander ? Object.keys(reach[kind]) : ['idle', item.loop ?? residentGuide[kind].signature]
    for (const id of ids) {
      const [x0, x1, y0, y1] = reach[kind][id] ?? reach[kind].idle, s = item.look.size
      minX = Math.min(minX, item.x + x0 * s); maxX = Math.max(maxX, item.x + x1 * s); minY = Math.min(minY, y0 * s); maxY = Math.max(maxY, y1 * s)
    }
  }
  const bottom = Math.min(minY, 0) - 0.05, top = maxY + 0.1
  return { cx: (minX + maxX) / 2, halfW: (maxX - minX) / 2 + 0.1, cy: (top + bottom) / 2, halfH: (top - bottom) / 2 }
}

const actionIds = (kind: ClayKind) => residentGuide[kind].actions.map(a => a.id)

function tick(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now
  const asleep = reduced() && now > awakeUntil
  if (!asleep && gl) {
    clock += dt
    for (const s of live) {
      for (const m of s.models) {
        m.model.update(standing, clock, dt, 1)
        m.next -= dt
        if (m.next <= 0 && (m.item.loop || m.item.wander) && !reduced()) {
          const list = actionIds(s.kind), id = m.item.loop ?? list[Math.floor(Math.random() * list.length)]
          m.model.play(id)
          m.next = (ACTIONS[s.kind][id]?.dur ?? 2) + (m.item.loop ? 0.9 : 3 + Math.random() * 3)
        }
      }
      gl.setViewport(0, 0, s.pw, s.ph); gl.setScissor(0, 0, s.pw, s.ph); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(s.scene, s.cam)
      s.ctx.clearRect(0, 0, s.pw, s.ph); s.ctx.drawImage(gl.domElement, 0, GH - s.ph, s.pw, s.ph, 0, 0, s.pw, s.ph)
    }
  }
  raf = live.size ? requestAnimationFrame(tick) : 0
}

export interface MountedSlot { dispose(): void; poke(): void }

/** Draws `items` of one species into `canvas`, sized w by h CSS pixels. Returns null if WebGL is unavailable. */
export function mountSlot(canvas: HTMLCanvasElement, w: number, h: number, kind: ClayKind, items: SlotItem[]): MountedSlot | null {
  if (!w || !h || !ensure() || !kit) return null
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5), pw = Math.min(GW, Math.round(w * dpr)), ph = Math.min(GH, Math.round(h * dpr))
  canvas.width = pw; canvas.height = ph
  const ctx = canvas.getContext('2d')!
  const scene = new Scene()
  scene.add(new HemisphereLight('#ffffff', '#b8b5ae', 1.5))
  const key = new DirectionalLight('#fff4e6', 2.3); key.position.set(4, 7, 5); scene.add(key)
  const disposables: { dispose(): void }[] = []
  const models = items.map(item => {
    const model = createClayModel(kind, item.look.seed, kit!, item.look)
    model.object.position.set(item.x, 0, item.z ?? 0); scene.add(model.object)
    const geo = new PlaneGeometry(1.1, 1.1), mat = new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })
    const shadow = new Mesh(geo, mat); shadow.rotation.x = -Math.PI / 2; shadow.position.set(item.x, 0.004, item.z ?? 0); scene.add(shadow)
    disposables.push(geo, mat)
    return { model, item, next: 1.5 + (item.delay ?? 0) + Math.random() * 2 }
  })
  // Frame the whole reach of the motion, not just the resting pose, so nothing ever leaves the canvas.
  const fov = 28, aspect = pw / ph, tan = Math.tan(fov * Math.PI / 360), e = slotExtent(kind, items)
  const cam = new PerspectiveCamera(fov, aspect, 0.1, 50)
  cam.position.set(e.cx, e.cy + 0.4, Math.max(e.halfW / (tan * aspect), e.halfH / tan) + 0.6); cam.lookAt(e.cx, e.cy, 0)
  const entry: Live = { ctx, pw, ph, scene, cam, kind, models, disposables }
  live.add(entry)
  awakeUntil = performance.now() + 2500
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) }
  return {
    poke() {
      awakeUntil = performance.now() + 4500
      models.forEach((m, i) => setTimeout(() => m.model.play(m.item.loop ?? residentGuide[kind].signature), i * 130))
    },
    dispose() { live.delete(entry); models.forEach(m => m.model.dispose()); disposables.forEach(d => d.dispose()) },
  }
}
