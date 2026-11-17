import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, LineBasicMaterial, LineSegments, Points, PointsMaterial,
  Quaternion, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import { tuning } from '../config/tuning'

// D-109: a broadcast is a fine dashed line with a short train of pixels running up it. Only 1px lines and square
// pixels in one pale tint; brightness is carried by vertex colour under additive blending.
const TINT = '#dcefff'
const LIFT = 0.45 // from the antenna's base to its lamp
const REACH = 4.4
const TRAIN = 5
const z = new Vector3(0, 0, 1)
const from = new Vector3()
const to = new Vector3()

// One vertex buffer for every line and one for every pixel on screen.
class Batch {
  private pos: Float32Array
  private col: Float32Array
  private n = 0
  readonly geometry = new BufferGeometry()
  constructor(private cap: number) {
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3)
    this.geometry.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(35048))
    this.geometry.setAttribute('color', new BufferAttribute(this.col, 3).setUsage(35048))
  }
  add(p: Vector3, brightness: number) {
    if (this.n >= this.cap) return
    const i = this.n++ * 3
    this.pos[i] = p.x; this.pos[i + 1] = p.y; this.pos[i + 2] = p.z
    this.col[i] = this.col[i + 1] = this.col[i + 2] = brightness
  }
  flush() {
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.color.needsUpdate = true
    this.geometry.setDrawRange(0, this.n)
    this.n = 0
  }
}

interface Antenna { position: Vector3; normal: Vector3; across: Vector3 }
interface Pulse { start: number; antennas: Antenna[] }
interface Sheet { lines: Batch; pixels: Batch }

const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
const outCubic = (t: number) => 1 - (1 - t) ** 3

const at = (out: Vector3, a: Antenna, along: number, side = 0) =>
  out.copy(a.position).addScaledVector(a.normal, LIFT + along).addScaledVector(a.across, side)
const pixel = (s: Sheet, a: Antenna, along: number, side: number, brightness: number) => { s.pixels.add(at(from, a, along, side), brightness) }
const dash = (s: Sheet, a: Antenna, start: number, end: number, brightness: number) => {
  s.lines.add(at(from, a, start), brightness); s.lines.add(at(to, a, end), brightness)
}

// Each broadcast: four pixels open around the lamp, a dashed guide grows up the normal, a five-pixel train runs
// at its head and a node of three pixels lights wherever the train has passed.
function draw(s: Sheet, a: Antenna, age: number) {
  const t = clamp01(age / 0.75)
  if (t >= 1) return
  const head = outCubic(t) * REACH
  const fade = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25
  const period = 0.14, tail = 2.2, low = Math.max(0, head - tail)
  for (let d = Math.floor(low / period) * period; d < head; d += period) {
    const start = Math.max(d, low), end = Math.min(d + 0.09, head)
    if (end > start) dash(s, a, start, end, 0.45 * fade * clamp01(1 - (head - (start + end) / 2) / tail))
  }
  for (let i = 0; i < TRAIN; i++) pixel(s, a, Math.max(0, head - i * 0.07), 0, 0.95 * (1 - i * 0.17) * fade)
  for (let node = 1; node <= 4; node++) {
    if (head < node) break
    const glow = 1 - clamp01((head - node) / REACH * 3)
    pixel(s, a, node, 0, 0.8 * fade * glow)
    pixel(s, a, node, 0.045, 0.5 * fade * glow)
    pixel(s, a, node, -0.045, 0.5 * fade * glow)
  }
  const open = clamp01(age / 0.35)
  if (open < 1) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const spread = 0.04 + open * 0.3
    s.pixels.add(at(from, a, 0, 0).addScaledVector(a.across, x * spread).addScaledVector(new Vector3().crossVectors(a.normal, a.across), y * spread), 0.85 * (1 - open))
  }
}

export function SignalView({ store }: { store: ReturnType<typeof createRunStore> }) {
  const group = useRef<Group>(null)
  const pulses = useRef<Pulse[]>([])
  const seen = useRef(store.getState().signal.broadcastCount)
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const sheet = useMemo(() => {
    const lines = new Batch(1200), pixels = new Batch(400)
    const lineObject = new LineSegments(lines.geometry, new LineBasicMaterial({ color: TINT, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }))
    const pixelObject = new Points(pixels.geometry, new PointsMaterial({ color: TINT, vertexColors: true, size: 3, sizeAttenuation: false, transparent: true, depthWrite: false, blending: AdditiveBlending }))
    lineObject.frustumCulled = pixelObject.frustumCulled = false
    lineObject.raycast = pixelObject.raycast = () => null
    return { lines, pixels, lineObject, pixelObject }
  }, [])

  useEffect(() => {
    const root = group.current!
    root.add(sheet.lineObject, sheet.pixelObject)
    return () => {
      root.remove(sheet.lineObject, sheet.pixelObject)
      sheet.lines.geometry.dispose(); sheet.pixels.geometry.dispose()
      ;(sheet.lineObject.material as LineBasicMaterial).dispose(); (sheet.pixelObject.material as PointsMaterial).dispose()
    }
  }, [sheet])

  useFrame(({ clock }) => {
    const now = clock.elapsedTime, state = store.getState()
    if (state.signal.broadcastCount !== seen.current) {
      seen.current = state.signal.broadcastCount
      pulses.current.push({ start: now, antennas: state.structures.filter(s => s.kind === 'antenna').map(s => {
        const normal = new Vector3(...s.normal).normalize()
        return { position: new Vector3(...s.position), normal, across: new Vector3(1, 0, 0).applyQuaternion(new Quaternion().setFromUnitVectors(z, normal)) }
      }) })
    }
    const duration = still ? 1 : tuning.signal.pulseSeconds
    pulses.current = pulses.current.filter(p => now - p.start < duration)
    for (const pulse of pulses.current) for (const antenna of pulse.antennas) draw(sheet, antenna, (now - pulse.start) / duration)
    sheet.lines.flush(); sheet.pixels.flush()
  })

  return <group ref={group} raycast={() => null} />
}
