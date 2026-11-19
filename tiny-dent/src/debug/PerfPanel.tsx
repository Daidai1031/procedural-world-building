import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DirectionalLight, Light, Points, SpotLight, PointLight } from 'three'
import { qualityDpr, useQuality } from '../state/quality'
import { hitchMs, usePerf } from './perfStore'
import { mean, runSuite, runViewTest, suiteReport, suiteRowsTsv, summariseByMaterial, useSuite } from './perfSuite'

// Debug only (?debug=1&perf=1): measures where the frame time goes. Each switch removes one cost so the change in
// FPS shows how much that cost was. Nothing here ships to players.
export const perfEnabled = () => new URLSearchParams(window.location.search).get('perf') === '1'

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
  const { sample, hitches, switches, open, setOpen, set, clearHitches } = usePerf()
  const running = useSuite(state => state.running)
  // Closed, it is a chip that takes almost no room and sits in the middle of the bottom edge, away from the game's panels.
  if (!open) return <button type="button" className="perf-chip" onClick={() => setOpen(true)} aria-label="Open the performance panel">PERF{sample ? ` ${sample.fps} fps` : ''}{running ? ' · testing' : ''}</button>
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
      <div className="perf-head"><strong>PERF</strong><button type="button" onClick={() => setOpen(false)} aria-label="Hide the performance panel">Hide</button></div>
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
        {hitches.length === 0 ? <em>none yet</em> : hitches.slice(0, 6).map(h => <div key={`${h.at}-${h.frameMs}`}>{h.frameMs.toFixed(0)} ms · render {h.renderMs.toFixed(0)} ms · {h.at}s</div>)}
      </div>
      <MaterialTest />
      <ViewTest />
      <button className="perf-copy" onClick={report}>Copy report</button>
      <button className="perf-copy" onClick={clearHitches}>Clear hitches</button>
    </aside>
  )
}

const copy = (text: string) => { void navigator.clipboard.writeText(text) }

function Progress() {
  const status = useSuite(state => state.status)
  return status ? <p className="perf-note" role="status">{status}</p> : null
}

// Travels to one planet of each material and compares them, with the full crew on Autopilot. See perfSuite.ts.
function MaterialTest() {
  const { running, rows, viewRows, set } = useSuite()
  const switches = usePerf(state => state.switches)
  const summary = summariseByMaterial(rows)
  return (
    <div className="perf-suite">
      <span>Material test</span>
      <p className="perf-note">Leaves this planet (use a throwaway seed such as ?seed=perf), visits five materials twice with 4 robots of every kind on Autopilot, about 5 minutes. Keep this window in front.</p>
      <button className="perf-copy" disabled={running} onClick={() => void runSuite()}>Test all materials</button>
      {running && <button className="perf-copy" onClick={() => set({ stop: true })}>Stop</button>}
      <Progress />
      {summary.length > 0 && <table className="perf-table">
        <thead><tr><th>material</th><th>enter worst</th><th>hitches</th><th>idle fps</th><th>idle ms</th><th>robots fps</th><th>robots ms</th></tr></thead>
        <tbody>{summary.map(m => <tr key={m.material}>
          <td>{m.material}</td><td>{mean(m.entering, r => r.worstMs).toFixed(0)}</td><td>{mean(m.entering, r => r.hitches).toFixed(1)}</td>
          <td>{mean(m.steady, r => r.fps).toFixed(0)}</td><td>{mean(m.steady, r => r.frameMs).toFixed(1)}</td>
          <td>{mean(m.robots, r => r.fps).toFixed(0)}</td><td>{mean(m.robots, r => r.frameMs).toFixed(1)}</td>
        </tr>)}</tbody>
      </table>}
      {rows.length > 0 && <>
        <button className="perf-copy" onClick={() => copy(suiteReport(rows, viewRows))}>Copy test report</button>
        <button className="perf-copy" onClick={() => copy(suiteRowsTsv(rows, switches.scale === null ? 'auto' : String(switches.scale), switches.shadows, switches.particles))}>Copy rows for Excel</button>
      </>}
    </div>
  )
}

// Stays on this planet and goes through the views: orbit, system, standing on the ground, and every switch between them.
function ViewTest() {
  const { running, rows, viewRows, set } = useSuite()
  const switches = usePerf(state => state.switches)
  return (
    <div className="perf-suite">
      <span>View test</span>
      <p className="perf-note">On this planet, with 4 robots of every kind on Autopilot: orbit, rotate, system view and back, land, walk with W A S D, return to orbit. About 1.5 minutes. Keep this window in front.</p>
      <button className="perf-copy" disabled={running} onClick={() => void runViewTest()}>Test views</button>
      {running && <button className="perf-copy" onClick={() => set({ stop: true })}>Stop</button>}
      {viewRows.length > 0 && <table className="perf-table">
        <thead><tr><th>step</th><th>fps</th><th>worst</th><th>hitches</th><th>render</th></tr></thead>
        <tbody>{viewRows.map(r => <tr key={r.phase}><td>{r.phase}</td><td>{r.fps.toFixed(0)}</td><td>{r.worstMs}</td><td>{r.hitches}</td><td>{r.renderMs.toFixed(1)}</td></tr>)}</tbody>
      </table>}
      {viewRows.length > 0 && <>
        <button className="perf-copy" onClick={() => copy(suiteReport(rows, viewRows))}>Copy test report</button>
        <button className="perf-copy" onClick={() => copy(suiteRowsTsv(viewRows, switches.scale === null ? 'auto' : String(switches.scale), switches.shadows, switches.particles))}>Copy rows for Excel</button>
      </>}
    </div>
  )
}
