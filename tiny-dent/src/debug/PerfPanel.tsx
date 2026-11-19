import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DirectionalLight, Light, Points, SpotLight, PointLight } from 'three'
import { create } from 'zustand'
import { qualityDpr, useQuality } from '../state/quality'

// Debug only (?debug=1&perf=1): measures where the frame time goes. Each switch removes one cost so the change in
// FPS shows how much that cost was. Nothing here ships to players.
export const perfEnabled = () => new URLSearchParams(window.location.search).get('perf') === '1'

// A frame that took longer than this is logged as a hitch, with how much of it was spent submitting the render.
const hitchMs = 50
type Hitch = { at: number; frameMs: number; renderMs: number }
type Sample = { fps: number; frameMs: number; worstMs: number; renderMs: number; calls: number; triangles: number; geometries: number; textures: number; pixels: string }
type Switches = { scale: number | null; shadows: boolean; particles: boolean }

const usePerf = create<{
  sample: Sample | null; hitches: Hitch[]; switches: Switches
  setSample: (sample: Sample) => void; addHitch: (hitch: Hitch) => void; clearHitches: () => void; set: (patch: Partial<Switches>) => void
}>(set => ({
  sample: null,
  hitches: [],
  switches: { scale: null, shadows: true, particles: true },
  setSample: sample => set({ sample }),
  addHitch: hitch => set(state => ({ hitches: [hitch, ...state.hitches].slice(0, 8) })),
  clearHitches: () => set({ hitches: [] }),
  set: patch => set(state => ({ switches: { ...state.switches, ...patch } })),
}))

const shadowCasters = new WeakMap<Light, boolean>()

// Lives inside the Canvas: samples once a second and applies the switches.
export function PerfProbe() {
  const { gl, scene, setDpr } = useThree()
  const switches = usePerf(state => state.switches)
  const level = useQuality(state => state.level)
  const window_ = useRef({ frames: 0, elapsed: 0, worst: 0, render: 0, lastRender: 0 })

  // Time how long the CPU spends submitting each render. A large share here means JS or draw-call bound; a small share
  // with a low FPS means the GPU is the limit.
  useEffect(() => {
    const original = gl.render.bind(gl)
    gl.render = (...args: Parameters<typeof original>) => {
      const start = performance.now()
      original(...args)
      const spent = performance.now() - start
      window_.current.render += spent
      window_.current.lastRender = spent
    }
    return () => { gl.render = original }
  }, [gl])

  // Auto follows the performance level (state/quality.ts); a number from the panel overrides it.
  useEffect(() => {
    setDpr(switches.scale ?? qualityDpr[level][0])
  }, [switches.scale, level, setDpr])

  useEffect(() => {
    scene.traverse(child => {
      if (!(child instanceof DirectionalLight || child instanceof SpotLight || child instanceof PointLight)) return
      if (!shadowCasters.has(child)) shadowCasters.set(child, child.castShadow)
      child.castShadow = switches.shadows && (shadowCasters.get(child) ?? false)
    })
    scene.traverse(child => { if (child instanceof Points) child.visible = switches.particles })
  }, [scene, switches.shadows, switches.particles])

  useFrame((_, delta) => {
    const sample = window_.current
    sample.frames += 1; sample.elapsed += delta; sample.worst = Math.max(sample.worst, delta)
    // delta is the previous frame's length and lastRender is that same frame's render cost, so they pair up.
    if (delta * 1000 > hitchMs) usePerf.getState().addHitch({ at: Math.round(performance.now() / 1000), frameMs: delta * 1000, renderMs: sample.lastRender })
    if (sample.elapsed < 1) return
    const info = gl.info
    usePerf.getState().setSample({
      fps: Math.round(sample.frames / sample.elapsed),
      frameMs: sample.elapsed / sample.frames * 1000,
      worstMs: sample.worst * 1000,
      renderMs: sample.render / sample.frames,
      calls: info.render.calls, triangles: info.render.triangles,
      geometries: info.memory.geometries, textures: info.memory.textures,
      pixels: `${gl.domElement.width}×${gl.domElement.height}`,
    })
    window_.current = { frames: 0, elapsed: 0, worst: 0, render: 0, lastRender: window_.current.lastRender }
    // Objects appear and disappear; keep the switches true for new ones.
    const current = usePerf.getState().switches
    if (!current.particles) scene.traverse(child => { if (child instanceof Points) child.visible = false })
    if (!current.shadows) scene.traverse(child => { if (child instanceof Light && child.castShadow) { shadowCasters.set(child, true); child.castShadow = false } })
  })
  return null
}

const scales = [null, 1.5, 1, 0.75, 0.5] as const

export function PerfPanel() {
  const { sample, hitches, switches, set, clearHitches } = usePerf()
  const report = () => {
    if (!sample) return
    const text = [
      `FPS ${sample.fps} · frame ${sample.frameMs.toFixed(1)} ms · worst ${sample.worstMs.toFixed(0)} ms`,
      `CPU render submit ${sample.renderMs.toFixed(1)} ms · ${sample.calls} draw calls · ${sample.triangles} triangles`,
      `Canvas ${sample.pixels} · ${sample.geometries} geometries · ${sample.textures} textures`,
      `Hitches (> ${hitchMs} ms): ${hitches.length ? hitches.map(h => `${h.frameMs.toFixed(0)} ms (render ${h.renderMs.toFixed(0)}) at ${h.at}s`).join('; ') : 'none'}`,
      `Switches: resolution ${switches.scale ?? 'default'} · shadows ${switches.shadows ? 'on' : 'off'} · particles ${switches.particles ? 'on' : 'off'}`,
    ].join('\n')
    void navigator.clipboard.writeText(text)
  }
  return (
    <aside className="perf-panel" aria-label="Performance panel">
      <strong>PERF</strong>
      {sample ? <dl>
        <dt>FPS</dt><dd>{sample.fps}</dd>
        <dt>Frame</dt><dd>{sample.frameMs.toFixed(1)} ms (worst {sample.worstMs.toFixed(0)})</dd>
        <dt>CPU render</dt><dd>{sample.renderMs.toFixed(1)} ms</dd>
        <dt>Draw calls</dt><dd>{sample.calls}</dd>
        <dt>Triangles</dt><dd>{sample.triangles.toLocaleString()}</dd>
        <dt>Canvas</dt><dd>{sample.pixels}</dd>
        <dt>Memory</dt><dd>{sample.geometries} geo · {sample.textures} tex</dd>
      </dl> : <p>Sampling…</p>}
      <div className="perf-row"><span>Resolution</span>
        {scales.map(value => <button key={String(value)} className={switches.scale === value ? 'on' : ''} onClick={() => set({ scale: value })}>{value ?? 'auto'}</button>)}
      </div>
      <div className="perf-row"><span>Shadows</span>
        <button className={switches.shadows ? 'on' : ''} onClick={() => set({ shadows: true })}>on</button>
        <button className={!switches.shadows ? 'on' : ''} onClick={() => set({ shadows: false })}>off</button></div>
      <div className="perf-row"><span>Particles</span>
        <button className={switches.particles ? 'on' : ''} onClick={() => set({ particles: true })}>on</button>
        <button className={!switches.particles ? 'on' : ''} onClick={() => set({ particles: false })}>off</button></div>
      <div className="perf-hitches">
        <span>Hitches &gt; {hitchMs} ms</span>
        {hitches.length === 0 ? <em>none yet</em> : hitches.map(h => <div key={`${h.at}-${h.frameMs}`}>{h.frameMs.toFixed(0)} ms · render {h.renderMs.toFixed(0)} ms · {h.at}s</div>)}
      </div>
      <button className="perf-copy" onClick={report}>Copy report</button>
      <button className="perf-copy" onClick={clearHitches}>Clear hitches</button>
    </aside>
  )
}
