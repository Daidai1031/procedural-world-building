import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { create } from 'zustand'
import type { Group } from 'three'
import { tuning } from '../../config/tuning'
import { palette } from '../../config/palette'
import { resourceColors } from '../../config/resourceColors'
import { PlanetWorld } from '../../world/planet'
import { generateResourceClusters, type ResourceCluster } from '../../world/resourceClusters'
import { VOXEL_WORLD_SIZE } from '../../world/voxels/voxelMath.js'
import { PlanetView } from '../../views/PlanetView'
import { SkySync } from '../../views/SkySync'
import { Starfield } from '../../ui/Starfield'
import { SvgFilters } from '../../ui/kit/SvgFilters'
import { SEED, base, configsNeeded, duration, frameAt, spinRate, view, materialSteps, segments, shapeSteps, variables, worldKey, type Frame, type Variable } from './timeline'
import { excerptsFor } from './snippets'
import { Deposit, Shell, fadeGround, haloTexture } from './xray'

/** D-121: the B01 planet-generation sequence, at /game/cinematic/?view=planet (add &clean for the bare 16:9 frame). */
export const usePlanetGen = create<{ t: number; playing: boolean }>(() => ({ t: 0, playing: false }))
if (import.meta.env.DEV) Object.assign(window, { __planetGen: usePlanetGen })
const noop = () => {}

/** Every planet the sequence shows is generated before it plays: a regeneration takes 0.3-0.5 s. */
export function usePlanetGenWorlds() {
  const worlds = useRef(new Map<string, PlanetWorld>())
  const [built, setBuilt] = useState({ done: 0, total: 0 })
  useEffect(() => {
    const list = configsNeeded()
    setBuilt({ done: 0, total: list.length })
    let i = 0, cancelled = false
    const next = () => {
      if (cancelled || i >= list.length) return
      const { seed, config } = list[i++]
      worlds.current.set(worldKey(seed, config), new PlanetWorld(seed, config))
      setBuilt({ done: i, total: list.length })
      window.setTimeout(next, 0)
    }
    next()
    return () => { cancelled = true }
  }, [])
  return { worlds, built, ready: built.total > 0 && built.done === built.total }
}

/**
 * The sequence's picture: the 3D canvas and its interface, for a frame to hold (D-128: the technical breakdown holds
 * four of these in one). It follows usePlanetGen's clock; `active` stops the canvas drawing while it is not on show.
 */
export function PlanetGenStage({ worlds, built, ready, active = true }: ReturnType<typeof usePlanetGenWorlds> & { active?: boolean }) {
  // The opening fade dims the whole 3D canvas, not the ground's material: a see-through planet would show its tunnels.
  const canvasRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const apply = (t: number) => { if (canvasRef.current) canvasRef.current.style.opacity = String(frameAt(t).appear.planet) }
    apply(usePlanetGen.getState().t)
    return usePlanetGen.subscribe(state => apply(state.t))
  }, [ready])
  return <>
    <div ref={canvasRef} className="pg-canvas"><Canvas frameloop={active ? 'always' : 'never'} dpr={Math.min(2, window.devicePixelRatio)} camera={{ position: view.position, fov: view.fov, near: 0.05, far: 60 }}
      gl={{ preserveDrawingBuffer: true }}>
      {ready && <Scene worlds={worlds.current} />}
    </Canvas></div>
    {ready ? <Overlay /> : <p className="pg-loading">Generating {built.done} / {built.total} planets…</p>}
  </>
}

export function PlanetGenApp() {
  const clean = useMemo(() => new URLSearchParams(location.search).has('clean'), [])
  const run = usePlanetGenWorlds()

  // One clock: it advances while playing and stops at the end.
  useEffect(() => {
    let frame = 0, last = performance.now()
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const { t, playing } = usePlanetGen.getState()
      const delta = Math.min(0.1, (now - last) / 1000)
      last = now
      if (playing) usePlanetGen.setState(t + delta >= duration ? { t: duration, playing: false } : { t: t + delta })
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Space') { event.preventDefault(); usePlanetGen.setState(s => ({ playing: !s.playing, t: s.t >= duration ? 0 : s.t })) }
      if (event.code === 'Home') usePlanetGen.setState({ t: 0, playing: true })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  return <>
    <Starfield view="orbit" />
    <SvgFilters />
    <div className="pg" data-clean={clean || undefined}>
      {!clean && <Controls ready={run.ready} built={run.built} />}
      <div className="pg-stage"><div className="pg-frame">
        <PlanetGenStage {...run} />
      </div></div>
    </div>
  </>
}

function Controls({ ready, built }: { ready: boolean; built: { done: number; total: number } }) {
  const { t, playing } = usePlanetGen()
  return <div className="pg-controls" role="toolbar" aria-label="Playback">
    <strong>B01 · Generating a planet</strong>
    <button type="button" disabled={!ready} onClick={() => usePlanetGen.setState(s => ({ playing: !s.playing, t: s.t >= duration ? 0 : s.t }))}>{playing ? 'Pause' : 'Play'}</button>
    <button type="button" disabled={!ready} onClick={() => usePlanetGen.setState({ t: 0, playing: true })}>Replay</button>
    <input type="range" min={0} max={duration} step={1 / 30} value={t} disabled={!ready} aria-label="Time"
      onChange={e => usePlanetGen.setState({ t: Number(e.target.value), playing: false })} />
    <span className="pg-time">{t.toFixed(1)} / {duration} s</span>
    {segments.map(s => <button key={s.id} type="button" disabled={!ready} className="pg-seg" onClick={() => usePlanetGen.setState({ t: s.start, playing: false })}>{s.id}</button>)}
    {!ready && <span>building {built.done}/{built.total}</span>}
    <span className="pg-hint">Space play · Home replay · ?clean for the bare frame</span>
  </div>
}

function Scene({ worlds }: { worlds: Map<string, PlanetWorld> }) {
  const t = usePlanetGen(state => state.t)
  const frame = frameAt(t)
  const world = worlds.get(worldKey(frame.seed, frame.config)) ?? worlds.get(worldKey(SEED, base))!
  const spin = useRef<Group>(null)
  const { camera } = useThree()
  // The planet sits between the two panels, a little left of centre.
  useEffect(() => { camera.lookAt(...view.lookAt) }, [camera])
  const resources = frame.active === 'resources' || frame.segment.id === 'outro'
  // The ground glow takes the deposits of the planet on screen; its shader is sized by their count, so while the count
  // changes (Resources) the ground shows none and the deposits are drawn on their own instead.
  const glowKey = `${worldKey(frame.seed, frame.config)}|${resources}`
  const glow = useMemo(() => resources ? [] : generateResourceClusters(frame.seed, { ...frame.config, minerals: base.minerals }), [glowKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const deposits = useMemo<ResourceCluster[]>(() => resources ? generateResourceClusters(frame.seed, frame.config) : [], [resources, frame.config.minerals, worldKey(frame.seed, frame.config)]) // eslint-disable-line react-hooks/exhaustive-deps
  const halo = useMemo(haloTexture, [])
  useEffect(() => () => halo.dispose(), [halo])
  useFrame(() => {
    if (spin.current) spin.current.rotation.y = t * spinRate
    // The solid ground fades as the wire comes in; fully clear it stops writing depth, so the deposits show through.
    if (spin.current) fadeGround(spin.current, 1 - frame.xray)
  })
  return <>
    <SkySync />
    <ambientLight intensity={0.55} />
    <hemisphereLight args={[palette.light.sky, palette.light.ground, 1.8]} />
    <directionalLight position={tuning.visual.sun} intensity={2} />
    <directionalLight position={[-3, -5, 2]} intensity={1.3} color={palette.light.sky} />
    <directionalLight position={[2, 1, -5]} intensity={0.6} />
    <group ref={spin}>
      <PlanetView world={world} baseRadius={frame.config.radius * VOXEL_WORLD_SIZE} clusters={glow} collectedIds={[]}
        radius={0.3} detectorRadius={0} activeTool="explore" selectedMode="dig" flattenOrientation="radial" onTarget={noop} onLandHover={noop} />
      <Shell world={world} opacity={frame.xray} />
      {deposits.map(d => <Deposit key={d.id} cluster={d} amount={frame.xray} halo={halo} t={t} />)}
    </group>
  </>
}

const names: Record<Variable, string> = { size: 'Size', relief: 'Relief', shape: 'Shape', material: 'Material', resources: 'Resources' }
const pretty = (s: string) => s[0].toUpperCase() + s.slice(1)

function Overlay() {
  const t = usePlanetGen(state => state.t)
  const frame = frameAt(t)
  const outro = frame.segment.id === 'outro'
  return <div className="pg-overlay" data-fade={outro && frame.progress > 0.5 ? '' : undefined}>
    {/* A row opens its own height as it comes in, so the column re-centres smoothly on the frame's middle line. */}
    <div className="pg-left" style={{ opacity: frame.appear.left, translate: `0 calc(-50% + ${(1 - frame.appear.left) * 0.8}cqw)` }}>
      <h1 className="pg-title"><span className="pg-banner">01</span>Generating a planet</h1>
      <p className="pg-seed" data-lead="">Seed <b>{frame.seed}</b> · initial state</p>
      <SeedRow frame={frame} />
      {variables.map(v => <Row key={v} variable={v} frame={frame} shown={frame.shown.includes(v)} />)}
    </div>
    {!outro && frame.appear.code > 0 && <Code frame={frame} />}
    {frame.xray > 0.05 && <p className="pg-cut"><span className="pg-banner">Wireframe shell</span> deposits at their real positions</p>}
  </div>
}

/** The opening card: the home planet's seed and the five values every variable starts from; it makes room as the first variable comes in. */
function SeedRow({ frame }: { frame: Frame }) {
  const { config, seed } = frame
  const deposits = config.minerals === 0 ? 0 : Math.max(1, Math.round(tuning.gen.cluster.mineral.count * config.minerals))
  const shown = frame.segment.id === 'intro'
  return <div className="pg-row-wrap" data-shown={shown || undefined} aria-hidden={!shown || undefined}><div className="pg-row-clip"><div className="pg-row-pad">
    <section className="pg-row" data-active="">
      <span className="pg-banner">Seed</span>
      <span className="pg-value">{seed} · initial state</span>
      <div className="pg-options">{[`r ${config.radius.toFixed(2)}`, `relief ${config.relief.toFixed(2)}`, pretty(config.shape), pretty(config.surface), `${deposits} deposits`].map(x => <span key={x} style={{ whiteSpace: 'nowrap' }}>{x}</span>)}</div>
    </section>
  </div></div></div>
}

function Slider({ at, from, to }: { at: number; from: string; to: string }) {
  return <div className="pg-slider"><span>{from}</span><div className="pg-track"><i style={{ left: `${Math.max(0, Math.min(1, at)) * 100}%` }} /></div><span>{to}</span></div>
}

function Row({ variable, frame, shown }: { variable: Variable; frame: Frame; shown: boolean }) {
  const { config, slider } = frame
  const active = frame.active === variable
  const { radius, relief, minerals } = tuning.planets
  let value = '', control = null
  if (variable === 'size') { value = `r = ${config.radius.toFixed(2)}`; control = <Slider at={slider.size} from={`${radius[0]}`} to={`${radius[1]}`} /> }
  if (variable === 'relief') { value = config.relief === 0 ? 'smooth' : config.relief.toFixed(2); control = <Slider at={slider.relief} from={`${relief[0]}`} to={`${relief[1]}`} /> }
  if (variable === 'shape') { value = pretty(config.shape); control = <div className="pg-options">{shapeSteps.map(s => <span key={s} data-on={s === config.shape || undefined}>{pretty(s)}</span>)}</div> }
  if (variable === 'material') { value = pretty(config.surface); control = <div className="pg-options">{materialSteps.map(s => <span key={s} data-on={s === config.surface || undefined}>{pretty(s)}</span>)}</div> }
  if (variable === 'resources') {
    const count = config.minerals === 0 ? 0 : Math.max(1, Math.round(tuning.gen.cluster.mineral.count * config.minerals))
    value = `${count} deposits`
    control = <Slider at={slider.resources} from={`${minerals[0]}`} to={`${minerals[1]}`} />
  }
  return <div className="pg-row-wrap" data-shown={shown || undefined} aria-hidden={!shown || undefined}><div className="pg-row-clip"><div className="pg-row-pad">
    <section className="pg-row" data-active={active || undefined}>
      <span className="pg-banner">{names[variable]}</span>
      <span className="pg-value">{value}</span>
      {control}
    </section>
  </div></div></div>
}

type Shown = { text: string; key: boolean } | 'gap'
/** The key lines, each with at most one line of context either side; any longer run of other lines becomes one gap. */
function trim(lines: { text: string; key: boolean }[]): Shown[] {
  const keep = lines.map((l, i) => l.key || !!lines[i - 1]?.key || !!lines[i + 1]?.key)
  if (!lines.some(l => l.key)) return lines
  const out: Shown[] = []
  lines.forEach((l, i) => { if (keep[i]) out.push(l); else if (out[out.length - 1] !== 'gap') out.push('gap') })
  return out
}

function Code({ frame }: { frame: Frame }) {
  const excerpts = excerptsFor(frame.segment.id, frame.config)
  return <aside className="pg-code" key={frame.segment.id} style={{ opacity: frame.appear.code }}>
    <span className="pg-banner">{frame.active ? names[frame.active] : 'Seed'} · code</span>
    {excerpts.map((e, i) => <figure key={i}>
      <figcaption>{e.file} · {e.line}</figcaption>
      <pre>{trim(e.lines).map((l, j) => l === 'gap'
        ? <code key={j} className="pg-gap">⋯</code>
        : <code key={j} data-key={l.key || undefined}>{l.text || ' '}</code>)}</pre>
    </figure>)}
  </aside>
}
