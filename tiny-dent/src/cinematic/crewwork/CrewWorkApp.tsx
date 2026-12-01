import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { create } from 'zustand'
import { Color, Group, Quaternion, SphereGeometry, CylinderGeometry, CircleGeometry, DoubleSide, Vector3, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineLoop } from 'three'
import { tuning } from '../../config/tuning'
import { palette } from '../../config/palette'
import { planetConfig } from '../../world/planet'
import { VOXEL_WORLD_SIZE } from '../../world/voxels/voxelMath.js'
import { groundPoint } from '../../systems/structures'
import { unit, type Vec3 } from '../../systems/geometry'
import type { SurveyTrace } from '../../systems/surveyTrace'
import { PlanetView } from '../../views/PlanetView'
import { MinerView } from '../../views/MinerView'
import { BuilderView } from '../../views/BuilderView'
import { PlacerView } from '../../views/PlacerView'
import { StructuresView } from '../../views/StructuresView'
import { SpaceportView } from '../../views/SpaceportView'
import { WarehouseView } from '../../views/WarehouseView'
import { ResidentsView } from '../../views/ResidentsView'
import { RemeshScheduler } from '../../views/RemeshScheduler'
import { SkySync } from '../../views/SkySync'
import { Starfield } from '../../ui/Starfield'
import { SvgFilters } from '../../ui/kit/SvgFilters'
import { crewNames } from '../../content/crew'
import { Deposit, Shell, fadeGround, haloTexture } from '../planetgen/xray'
import { excerpt, type Excerpt } from '../planetgen/snippets'
import { CrewSim, SEED, areaRadius, robotIds, roles, type Role } from './crewSim'
import { buildTimeline, frameAt, introSeconds, residentBeats, residentFrameAt, residentSeconds, type Frame, type ResidentFrame, type Timeline } from './timeline'
import { ResidentMarks, ResidentOverlay, beforeOf, outroFade, residentCamera, residentLabel, seenAt, subjectOf } from './residentParts'
import { duration as planetSeconds, spinRate, view as planetView } from '../planetgen/timeline'

/**
 * D-122: the B02 sequence, the four robots in turn, at /game/cinematic/?view=crew; D-125: B03, the resident's response,
 * at ?view=residents, on the same run and clock, from where B02 ends (add &clean for the bare 16:9 frame).
 */
export const useCrew = create<{ t: number; playing: boolean }>(() => ({ t: 0, playing: false }))
const noop = () => {}
const noClusters: never[] = []
const names: Record<Role, string> = { miner: crewNames.miner, leveler: crewNames.builder, gardener: crewNames.gardener, rigger: crewNames.rigger }

type Part = 'crew' | 'residents'
/** The stretch of the shared clock each part plays. */
const rangeOf = (part: Part, timeline: Timeline | null): [number, number] => !timeline ? [0, 1]
  : part === 'crew' ? [0, timeline.duration] : [timeline.duration, timeline.duration + residentSeconds]

/** The run, played once ahead, a few milliseconds a frame, so each robot's turn and decisions are known. */
export function useCrewRun() {
  const [before, setBefore] = useState<ReturnType<typeof beforeOf>>(null)
  const sim = useMemo(() => new CrewSim(), [])
  const [timeline, setTimeline] = useState<Timeline | null>(null)
  const [baked, setBaked] = useState(0)
  if (import.meta.env.DEV) Object.assign(window, { __crew: useCrew, __crewSim: sim })
  useEffect(() => {
    let cancelled = false
    const next = () => {
      if (cancelled) return
      const plan = sim.bake(24)
      setBaked(sim.tick)
      if (plan) {
        const timeline = buildTimeline(plan)
        setBefore(beforeOf(sim, plan))
        sim.seek(0)
        setTimeline(timeline)
      } else window.setTimeout(next, 0)
    }
    next()
    return () => { cancelled = true }
  }, [sim])
  return { sim, timeline, before, baked }
}

/**
 * The picture of B02 and B03 together, for a frame to hold (D-128: the technical breakdown holds it among others). It
 * follows useCrew's clock, which runs from B02's start through B03's end; `active` stops the canvas drawing while it is
 * not on show.
 */
export function CrewStage({ sim, timeline, before, baked, active = true }: ReturnType<typeof useCrewRun> & { active?: boolean }) {
  // No opening fade: the sequence opens on B01's last frame (the same planet, camera and turn) and moves on from it.
  const tagRef = useRef<HTMLDivElement>(null)
  return <>
    <div className="pg-canvas"><Canvas frameloop={active ? 'always' : 'never'} dpr={Math.min(2, window.devicePixelRatio)} camera={{ position: planetView.position, fov: planetView.fov, near: 0.03, far: 60 }}
      gl={{ preserveDrawingBuffer: true }}>
      {timeline && <Scene sim={sim} timeline={timeline} tagRef={tagRef} />}
    </Canvas></div>
    {timeline ? <Overlay sim={sim} timeline={timeline} tagRef={tagRef} before={before} /> : <p className="pg-loading">Running the crew… tick {baked}</p>}
  </>
}

export function CrewWorkApp() {
  const clean = useMemo(() => new URLSearchParams(location.search).has('clean'), [])
  const part: Part = useMemo(() => new URLSearchParams(location.search).get('view') === 'residents' ? 'residents' : 'crew', [])
  const run = useCrewRun()
  const { timeline, baked } = run
  useEffect(() => { if (timeline) useCrew.setState({ t: rangeOf(part, timeline)[0], playing: false }) }, [timeline, part])

  const [from, duration] = rangeOf(part, timeline)
  if (import.meta.env.DEV) Object.assign(window, { __crewFrom: from })
  useEffect(() => {
    let frame = 0, last = performance.now()
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const { t, playing } = useCrew.getState()
      const delta = Math.min(0.1, (now - last) / 1000)
      last = now
      if (playing) useCrew.setState(t + delta >= duration ? { t: duration, playing: false } : { t: t + delta })
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [duration])
  const restart = () => useCrew.setState({ t: from, playing: true })
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Space') { event.preventDefault(); useCrew.setState(s => ({ playing: !s.playing, t: s.t >= duration ? from : s.t })) }
      if (event.code === 'Home') useCrew.setState({ t: from, playing: true })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [from, duration])

  return <>
    <Starfield view="orbit" />
    <SvgFilters />
    <div className="pg" data-clean={clean || undefined}>
      {!clean && <Controls timeline={timeline} baked={baked} part={part} restart={restart} />}
      <div className="pg-stage"><div className="pg-frame">
        <CrewStage {...run} />
      </div></div>
    </div>
  </>
}

function Controls({ timeline, baked, part, restart }: { timeline: Timeline | null; baked: number; part: Part; restart: () => void }) {
  const { t, playing } = useCrew()
  const ready = !!timeline
  const [from, duration] = rangeOf(part, timeline)
  // The resident part's beats, as jump buttons like the robots'.
  let at = from
  const residentSegs = Object.entries(residentBeats).map(([name, seconds]) => { const start = at; at += seconds; return { name, start } })
  return <div className="pg-controls" role="toolbar" aria-label="Playback">
    <strong>{part === 'crew' ? 'B02 · Robots at work' : 'B03 · Residents respond'}</strong>
    <button type="button" disabled={!ready} onClick={() => useCrew.setState(s => ({ playing: !s.playing, t: s.t >= duration ? from : s.t }))}>{playing ? 'Pause' : 'Play'}</button>
    <button type="button" disabled={!ready} onClick={restart}>Replay</button>
    <input type="range" min={from} max={duration} step={1 / 30} value={Math.max(from, t)} disabled={!ready} aria-label="Time"
      onChange={e => useCrew.setState({ t: Number(e.target.value), playing: false })} />
    <span className="pg-time">{Math.max(0, t - from).toFixed(1)} / {(duration - from).toFixed(1)} s</span>
    {part === 'crew' && timeline?.turns.map(turn => <button key={turn.role} type="button" className="pg-seg" onClick={() => useCrew.setState({ t: turn.start, playing: false })}>{names[turn.role]}</button>)}
    {part === 'residents' && ready && residentSegs.map(seg => <button key={seg.name} type="button" className="pg-seg" onClick={() => useCrew.setState({ t: seg.start, playing: false })}>{seg.name}</button>)}
    {!ready && <span>running tick {baked}</span>}
    <span className="pg-hint">Space play · Home replay · ?clean for the bare frame</span>
  </div>
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k) }
const smoother = (x: number) => { const k = clamp01(x); return k * k * k * (k * (k * 6 - 15) + 10) }

/** Where the camera sits for each part: how high above the ground plane (radians), how far, and from which side. */
/** `toward`: how far the camera's centre moves from the work area toward the warehouse, so a trip there stays in view. */
interface Pose { elev: number; dist: number; yaw: number; toward: number }
const deg = Math.PI / 180
const poses: Record<'intro' | Role | 'outro', Pose> = {
  intro: { elev: 64 * deg, dist: 7.4, yaw: 0.2, toward: 0.35 },
  miner: { elev: 56 * deg, dist: 5.0, yaw: 0.4, toward: 0.4 },
  leveler: { elev: 46 * deg, dist: 4.2, yaw: 0.7, toward: 0.4 },
  gardener: { elev: 46 * deg, dist: 3.0, yaw: 1.05, toward: 0 },
  rigger: { elev: 24 * deg, dist: 3.6, yaw: 1.35, toward: 0 },
  outro: { elev: 48 * deg, dist: 6.2, yaw: 1.6, toward: 0.3 },
}
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({ elev: a.elev + (b.elev - a.elev) * k, dist: a.dist + (b.dist - a.dist) * k, yaw: a.yaw + (b.yaw - a.yaw) * k, toward: a.toward + (b.toward - a.toward) * k })

/** The camera's pose at time t: each part's pose, eased in over the first 1.4 s of that part. */
function poseAt(timeline: Timeline, t: number): Pose {
  const keys: [number, Pose][] = [[0, poses.miner], [0, poses.miner], ...timeline.turns.slice(1).map(turn => [turn.start - 0.6, poses[turn.role]] as [number, Pose]), [timeline.turns[timeline.turns.length - 1].end, poses.outro]]
  let pose = keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [at, next] = keys[i]
    const span = i === 1 ? 0 : i === keys.length - 1 ? 2.4 : 1.6
    if (t < at) break
    pose = span === 0 ? next : mixPose(pose, next, smoother((t - at) / span))
  }
  return pose
}

/**
 * The join with B01. B01 ends with its fixed camera on the planet still turning at `spinRate`. Here the planet starts at
 * that turn and speed and eases to rest over `settle` s, while the camera flies from B01's view to the work area in one
 * move, starting and ending at rest.
 */
const settle = 2.2
const joinSeconds = introSeconds + 1.2
const spinAt = (t: number) => planetSeconds * spinRate + spinRate * (Math.min(t, settle) - Math.min(t, settle) ** 2 / (2 * settle))

function frameOf(center: Vec3) {
  const up = new Vector3(...unit(center))
  const east = new Vector3().crossVectors(up, Math.abs(up.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize()
  const north = new Vector3().crossVectors(east, up).normalize()
  return { up, east, north }
}

function Scene({ sim, timeline, tagRef }: { sim: CrewSim; timeline: Timeline; tagRef: React.RefObject<HTMLDivElement | null> }) {
  const { camera } = useThree()
  const { store, world } = sim
  const center = timeline.plan.center
  const local = useMemo(() => frameOf(center), [center])
  const [revision, setRevision] = useState(0)
  const [frame, setFrame] = useState<Frame>(() => frameAt(timeline, 0))
  const [res, setRes] = useState<ResidentFrame | null>(null)
  const planet = useRef<Group>(null)
  const turn = useRef<Group>(null)
  const halo = useMemo(haloTexture, [])
  useEffect(() => () => halo.dispose(), [halo])
  const clusters = store(state => state.resourceClusters)
  const collectedIds = store(state => state.collectedIds)
  const minerals = useMemo(() => clusters.filter(c => c.category === 'mineral' && !collectedIds.includes(c.id)), [clusters, collectedIds])

  useFrame(() => {
    const { t, playing } = useCrew.getState()
    const next = frameAt(timeline, t)
    // D-125: past B02's end, B03's clock drives the run.
    const r = t > timeline.duration ? residentFrameAt(timeline.plan, t - timeline.duration) : null
    sim.seek(r ? r.tick : next.tick, playing ? 14 : 60)
    if (next.tick !== frame.tick || next.stage !== frame.stage || next.role !== frame.role || Math.abs(next.t - frame.t) > 1 / 40) setFrame(next)
    if (r?.tick !== res?.tick || r?.stage !== res?.stage || Math.abs((r?.local ?? 0) - (res?.local ?? 0)) > 1 / 40) setRes(r)
    // Camera: around the work area's centre, in its own ground frame, drifting slowly (held where B02 ends).
    const crewT = Math.min(t, timeline.duration)
    const pose = poseAt(timeline, crewT)
    const yaw = pose.yaw + crewT * 0.012
    const across = local.east.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(local.north, Math.sin(yaw))
    const warehouse = store.getState().depot?.warehouse
    const focus = new Vector3(...center)
    if (warehouse) focus.lerp(new Vector3(...warehouse), pose.toward)
    const position = focus.clone().addScaledVector(across, Math.cos(pose.elev) * pose.dist).addScaledVector(local.up, Math.sin(pose.elev) * pose.dist)
    const target = focus.addScaledVector(local.up, 0.12)
    let upOnPlanet = local.up
    if (r) {
      // B03: from where B02 ends to the resident, in one move (direction and distance from the centre blended apart).
      const on = residentCamera(sim, center, r)
      const k = smoother(r.local / (residentBeats.approach - 0.3))
      const length = position.length() + (on.position.length() - position.length()) * k
      position.normalize().lerp(on.position.clone().normalize(), k).normalize().multiplyScalar(length)
      target.lerp(on.target, k)
      upOnPlanet = local.up.clone().lerp(on.up, k).normalize()
      // D-127: the last 1.6 s pull back to the whole planet, centred and about as big as B04 opens on it, from the side
      // the resident is on, so B04 can take it up. The camera's direction and distance are blended apart, as above.
      const out = smoother((r.local - (residentSeconds - 1.6)) / 1.6)
      if (out > 0) {
        const home = new Vector3(...(seenAt(subjectOf(sim)) ?? center)).normalize()
        const length = position.length() + (7.4 - position.length()) * out
        position.normalize().lerp(home, out).normalize().multiplyScalar(length)
        target.multiplyScalar(1 - out)
        upOnPlanet = upOnPlanet.clone().lerp(new Vector3(0, 1, 0), out).normalize()
      }
    }
    // Everything turns with the planet; the camera is worked out on the planet, then carried by the same turn, and
    // blended from B01's fixed view: direction and distance from the centre separately, so the path never cuts the planet.
    const spin = spinAt(t)
    if (turn.current) { turn.current.rotation.y = spin; turn.current.updateMatrixWorld() }
    const axis = new Vector3(0, 1, 0)
    position.applyAxisAngle(axis, spin); target.applyAxisAngle(axis, spin)
    const up = upOnPlanet.clone().applyAxisAngle(axis, spin)
    const k = smoother(t / joinSeconds)
    const from = new Vector3(...planetView.position)
    const direction = from.clone().normalize().lerp(position.clone().normalize(), k).normalize()
    camera.position.copy(direction.multiplyScalar(from.length() + (position.length() - from.length()) * k))
    camera.up.copy(new Vector3(0, 1, 0).lerp(up, k).normalize())
    camera.lookAt(new Vector3(...planetView.lookAt).lerp(target, k))
    if (planet.current) fadeGround(planet.current, 1 - xrayOf(timeline, t))
    // The chosen point's label follows it on screen.
    const tag = tagRef.current
    const chosen = next.decision?.trace.chosen
    // B03: the label names the resident followed and stays over it, so it can be told from its neighbours.
    const subject = r ? subjectOf(sim) : undefined
    if (tag && r && subject) {
      tag.style.opacity = String((r.stage === 'approach' ? smooth((r.beat - 0.5) / 0.4) : 1) * outroFade(r))
      tag.textContent = residentLabel(sim, r)
      const above = new Vector3(...subject.position)
      above.addScaledVector(above.clone().normalize(), 0.16).applyAxisAngle(new Vector3(0, 1, 0), spinAt(t)).project(camera)
      tag.style.left = `${(above.x * 0.5 + 0.5) * 100}%`
      tag.style.top = `${(-above.y * 0.5 + 0.5) * 100}%`
    } else if (tag) {
      const on = !r && !!chosen && (next.decision!.first ? next.decision!.reveal >= 0.85 : true)
      tag.style.opacity = on ? String(next.decision!.strength) : '0'
      if (on) {
        const p = new Vector3(...chosen!).applyAxisAngle(new Vector3(0, 1, 0), spinAt(t)).project(camera)
        tag.style.left = `${(p.x * 0.5 + 0.5) * 100}%`
        tag.style.top = `${(-p.y * 0.5 + 0.5) * 100}%`
      }
    }
  })

  const xray = xrayOf(timeline, frame.t)
  // In B03 the robots step back as the camera leaves them; the Gardener comes back to plant.
  const visible = (role: Role) => res ? (role === 'gardener' && res.stage === 'planting') || (res.stage === 'approach' && res.beat < 0.2)
    : frame.stage === 'outro' ? true : frame.role === role
  return <>
    <SkySync />
    <ambientLight intensity={0.55} />
    <hemisphereLight args={[palette.light.sky, palette.light.ground, 1.8]} />
    <directionalLight position={tuning.visual.sun} intensity={2} />
    <directionalLight position={[-3, -5, 2]} intensity={1.3} color={palette.light.sky} />
    <directionalLight position={[2, 1, -5]} intensity={0.6} />
    <group ref={turn}>
    <group ref={planet}>
      {/* No ground glow, as at the end of B01: the Miner's ore shows through the wire instead (Deposit). */}
      <PlanetView world={world} baseRadius={planetConfig(SEED).radius * VOXEL_WORLD_SIZE} clusters={noClusters} collectedIds={collectedIds}
        radius={0.3} detectorRadius={0} activeTool="explore" selectedMode="dig" flattenOrientation="radial" onTarget={noop} onLandHover={noop} />
    </group>
    <Shell world={world} opacity={xray} revision={revision} />
    {xray > 0.02 && minerals.map(c => <Deposit key={c.id} cluster={c} amount={xray} halo={halo} t={frame.t} />)}
    <MinerView world={world} store={store} robotId={robotIds.miner} active={visible('miner')} selected={false} />
    <BuilderView store={store} robotId={robotIds.leveler} active={visible('leveler')} selected={false} />
    <PlacerView store={store} role="gardener" robotId={robotIds.gardener} active={visible('gardener')} selected={false} />
    <PlacerView store={store} role="rigger" robotId={robotIds.rigger} active={visible('rigger')} selected={false} />
    <StructuresView store={store} world={world} />
    {/* B01 shows none of these, so they come in once the camera is on its way. */}
    <group visible={frame.t > 1.1}>
      <SpaceportView world={world} store={store} />
      <WarehouseView world={world} store={store} />
      <ResidentsView audioActive={false} world={world} store={store} />
    </group>
    {!res && <AreaRing sim={sim} frame={frame} center={center} />}
    {res && <ResidentMarks sim={sim} world={world} frame={res} />}
    {frame.decision && frame.role && <Decision key={`${frame.role}:${frame.decision.first}`} trace={frame.decision.trace} reveal={frame.decision.reveal}
      strength={frame.decision.strength} first={frame.decision.first} robot={robotPosition(sim, frame.role)} />}
    </group>
    {/* B01 never refines its meshes, so the detail stays as generated until the camera is on its way; after that it is
        chosen from the camera's place on the turned planet. */}
    <RemeshScheduler world={world} onRemesh={() => setRevision(r => r + 1)} freezeLod={frame.t < 1.2}
      lodFrom={() => camera.position.clone().applyAxisAngle(new Vector3(0, 1, 0), -spinAt(useCrew.getState().t))} />
  </>
}

/** How far the ground is turned to wire: through the Miner's turn, so its scan, its targets and its tunnels show. */
function xrayOf(timeline: Timeline, t: number) {
  const turn = timeline.turns.find(x => x.role === 'miner')!
  return smooth((t - turn.start + 0.2) / 0.8) * (1 - smooth((t - turn.end + 0.9) / 0.9))
}

function robotPosition(sim: CrewSim, role: Role): Vec3 {
  const s = sim.store.getState()
  const robot = role === 'miner' ? s.robots[0] : role === 'leveler' ? s.builders[0] : role === 'gardener' ? s.gardeners[0] : s.riggers[0]
  return robot.position
}

const gold = new Color('#f0b93a'), ink = new Color('#353632'), grey = new Color('#9a978d')
const roleColor: Record<Role, string> = { miner: palette.robot.band.miner, leveler: palette.robot.band.builder, gardener: palette.robot.band.gardener, rigger: palette.robot.band.rigger }

/** The active robot's work area, drawn round on the ground as it is set (the player's input), and kept while it works. */
function AreaRing({ sim, frame, center }: { sim: CrewSim; frame: Frame; center: Vec3 }) {
  const role: Role | null = frame.role ?? (frame.stage === 'intro' ? 'miner' : null)
  const radius = role ? areaRadius[role] : 0
  const line = useMemo(() => {
    const geometry = new BufferGeometry()
    const material = new LineBasicMaterial({ color: '#f0b93a', transparent: true, depthTest: false })
    const loop = new LineLoop(geometry, material)
    loop.renderOrder = 6
    loop.frustumCulled = false
    return loop
  }, [])
  useEffect(() => () => { line.geometry.dispose(); (line.material as LineBasicMaterial).dispose() }, [line])
  useMemo(() => {
    if (!role) return
    const { east, north } = frameOf(center)
    const points: number[] = []
    for (let i = 0; i < 128; i++) {
      const a = i / 128 * Math.PI * 2
      const p = new Vector3(...center).addScaledVector(east, Math.cos(a) * radius).addScaledVector(north, Math.sin(a) * radius)
      // The disc's edge on the ground, by the same rule the robots use to test "in the area" (distance to the centre).
      let lo = 0, hi = 1
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) / 2
        const g = groundPoint(sim.world, unit(new Vector3(...center).lerp(p, mid * 1.6).toArray() as Vec3))
        if (Math.hypot(g[0] - center[0], g[1] - center[1], g[2] - center[2]) < radius) lo = mid; else hi = mid
      }
      const g = new Vector3(...groundPoint(sim.world, unit(new Vector3(...center).lerp(p, lo * 1.6).toArray() as Vec3)))
      points.push(...g.addScaledVector(g.clone().normalize(), 0.025).toArray())
    }
    line.geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  }, [role, radius, center, sim, line])
  const appear = frame.stage === 'intro' ? smooth((frame.t - 0.9) / 1.0) : frame.stage === 'outro' ? 1 - smooth(frame.beat * 2) : frame.stage === 'arrive' ? smooth(frame.beat) : 1
  const material = line.material as LineBasicMaterial
  material.opacity = 0.9 * appear
  line.visible = !!role && appear > 0.01
  return <primitive object={line} />
}

const sphere = new SphereGeometry(1, 14, 10)
const rod = new CylinderGeometry(1, 1, 1, 8, 1)
const disc = new CircleGeometry(1, 40)
const Y = new Vector3(0, 1, 0)


/** A rod from a to b. */
function Rod({ a, b, width, color, opacity }: { a: Vector3; b: Vector3; width: number; color: Color; opacity: number }) {
  const length = a.distanceTo(b)
  if (length < 1e-5) return null
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const q = new Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize())
  return <mesh geometry={rod} position={mid} quaternion={q} scale={[width, length, width]} renderOrder={6}>
    <meshBasicMaterial color={color} transparent opacity={opacity} depthTest={false} depthWrite={false} />
  </mesh>
}
function Dot({ at, r, color, opacity }: { at: Vector3; r: number; color: Color; opacity: number }) {
  return <mesh geometry={sphere} position={at} scale={r} renderOrder={7}>
    <meshBasicMaterial color={color} transparent opacity={opacity} depthTest={false} depthWrite={false} />
  </mesh>
}
/** A filled disc lying on the ground (facing out from the planet), drawn under the dots. */
function Disc({ at, r, color, opacity }: { at: Vector3; r: number; color: Color; opacity: number }) {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), at.clone().normalize())
  return <mesh geometry={disc} position={at} quaternion={q} scale={r} renderOrder={6}>
    <meshBasicMaterial color={color} transparent opacity={opacity} depthTest={false} depthWrite={false} side={DoubleSide} />
  </mesh>
}

/**
 * One decision, as the robot made it: every candidate it weighed, appearing in turn, the ineligible ones grey, and the
 * winner in gold. Each robot's measure is drawn the way it compares: the Miner's distances as lines from itself, the
 * Leveler's depths as rods from the neighbourhood level down to the ground, the Gardener's flatness as shade, and the
 * Rigger's heights as rods up from the lowest candidate.
 */
function Decision({ trace, reveal, strength, first, robot }: { trace: SurveyTrace; reveal: number; strength: number; first: boolean; robot: Vec3 }) {
  const n = trace.candidates.length
  const lift = (p: Vec3, by = 0.02) => { const v = new Vector3(...p); return v.addScaledVector(v.clone().normalize(), by) }
  const chosenOn = first ? smooth((reveal - 0.8) / 0.2) : 1
  const isChosen = (p: Vec3) => !!trace.chosen && p[0] === trace.chosen[0] && p[1] === trace.chosen[1] && p[2] === trace.chosen[2]
  // The Rigger's bars stand on each point, taller the higher it is: from the lowest eligible point to the highest.
  const open = trace.candidates.filter(c => c.score !== null).map(c => Math.hypot(...c.point))
  const low = Math.min(...open), high = Math.max(...open)
  const scores = trace.candidates.filter(c => c.score !== null).map(c => c.score!)
  const best = Math.max(...scores), worst = Math.min(...scores)
  const shade = new Color()
  const out: React.ReactNode[] = []
  trace.candidates.forEach((c, i) => {
    const seen = first ? smooth((reveal * 1.25 - i / Math.max(1, n) * 0.8) / 0.2) : 1
    if (seen <= 0.01) return
    const o = seen * strength
    const chosen = isChosen(c.point)
    const lit = chosen && chosenOn > 0.5
    const eligible = c.score !== null
    const color = lit ? gold : eligible ? ink : grey
    const at = lift(c.point)
    if (trace.job === 'ore') {
      out.push(<Rod key={`r${i}`} a={new Vector3(...robot)} b={new Vector3(...c.point)} width={lit ? 0.012 : 0.005} color={color} opacity={o * (eligible ? 0.9 : 0.45)} />)
      out.push(<Disc key={`o${i}`} at={new Vector3(...c.point)} r={lit ? 0.1 : 0.065} color={color} opacity={o * (lit ? 0.75 : 0.45)} />)
    } else if (trace.job === 'fill' || trace.job === 'flatten') {
      const level = c.level ?? Math.hypot(...c.point)
      const top = new Vector3(...unit(c.point)).multiplyScalar(level)
      out.push(<Dot key={`d${i}`} at={at} r={lit ? 0.045 : eligible ? 0.032 : 0.026} color={color} opacity={o} />)
      if (Math.abs(level - Math.hypot(...c.point)) > 0.004) out.push(<Rod key={`r${i}`} a={top} b={new Vector3(...c.point)} width={lit ? 0.016 : eligible ? 0.011 : 0.006} color={color} opacity={o * (eligible ? 1 : 0.7)} />)
      out.push(<Disc key={`l${i}`} at={top} r={lit ? 0.075 : eligible ? 0.05 : 0.03} color={color} opacity={o * (lit ? 0.65 : eligible ? 0.4 : 0.25)} />)
    } else if (trace.job === 'plant') {
      const k = eligible && best > worst ? (c.score! - worst) / (best - worst) : eligible ? 1 : 0
      shade.set('#c9d6a3').lerp(new Color('#3f7a3a'), k)
      out.push(<Dot key={`d${i}`} at={at} r={lit ? 0.04 : eligible ? 0.026 : 0.016} color={lit ? gold : eligible ? shade.clone() : grey} opacity={o} />)
      if (c.prepared) out.push(<Disc key={`p${i}`} at={at} r={0.055} color={ink} opacity={o * 0.22} />)
      if (lit) out.push(<Disc key={`c${i}`} at={at} r={0.085} color={gold} opacity={o * 0.55} />)
    } else {
      const tip = at.clone().addScaledVector(at.clone().normalize(), 0.03 + 0.22 * clamp01((Math.hypot(...c.point) - low) / Math.max(1e-6, high - low)))
      out.push(<Rod key={`r${i}`} a={at} b={tip} width={lit ? 0.016 : eligible ? 0.01 : 0.006} color={color} opacity={o * (eligible ? 1 : 0.55)} />)
      out.push(<Dot key={`d${i}`} at={tip} r={lit ? 0.04 : eligible ? 0.024 : 0.018} color={color} opacity={o} />)
    }
  })
  return <>{out}</>
}

/** The four robots' loops, in the words of the game's own rules. */
const steps: Record<Role, string[]> = {
  miner: ['Scan nearby', 'Nearest known ore', 'Dig & collect', 'Haul to warehouse'],
  leveler: ['Fetch soil', 'Level first, holes after', 'Level or fill'],
  gardener: ['Check the ground', 'Flattest open spot', 'Plant'],
  rigger: ['Check the ground', 'Highest open spot', 'Raise an antenna'],
}
const builds: Partial<Record<Role, string>> = {
  leveler: 'fetches the soil the Miner hauled to the warehouse',
  gardener: "tries the Leveler's repaired ground first",
  rigger: 'keeps clear of plants and the depot',
}
const tags: Record<SurveyTrace['job'], (trace: SurveyTrace) => string> = {
  ore: t => { const c = t.candidates.find(x => x.point === t.chosen); return `nearest · ${(-(c?.score ?? 0)).toFixed(2)}` },
  fill: t => { const c = t.candidates.find(x => x.point === t.chosen); return `deepest · ${(c?.score ?? 0).toFixed(2)}` },
  flatten: t => { const c = t.candidates.find(x => x.point === t.chosen); return `most uneven · ${(c?.score ?? 0).toFixed(2)}` },
  plant: t => { const c = t.candidates.find(x => x.point === t.chosen); return `flattest · slope ${(-(c?.score ?? 0)).toFixed(2)}` },
  antenna: t => { const c = t.candidates.find(x => x.point === t.chosen); return `highest · r ${(c?.score ?? 0).toFixed(2)}` },
}

/** What the marks of each decision mean, under the frame while it is drawn. */
const legends: Record<SurveyTrace['job'], string> = {
  ore: 'a line to each ore it has found · the nearest in its area wins',
  fill: 'each point against its neighbourhood level · the deepest hole wins',
  flatten: 'each point against its neighbourhood level, above or below · the most uneven is levelled first',
  plant: 'shaded disc: ground the Leveler repaired, tried first · darker is flatter · the flattest wins',
  antenna: 'the taller the bar, the higher the ground · the highest wins',
}

function stepOf(sim: CrewSim, frame: Frame, role: Role) {
  if (frame.role !== role) return -1
  if (frame.stage === 'arrive' || frame.stage === 'scan') return 0
  if (frame.stage === 'decide') return frame.beat < 0.6 ? 0 : 1
  if (frame.stage === 'result') return 2
  if (frame.decision && frame.decision.strength > 0.35) return 1
  const s = sim.store.getState()
  const phase = role === 'miner' ? s.robots[0].phase : role === 'leveler' ? s.builders[0].phase : role === 'gardener' ? s.gardeners[0].phase : s.riggers[0].phase
  if (role === 'miner') return phase === 'scanning' ? 0 : phase === 'hauling' || phase === 'unloading' || phase === 'waiting' ? 3 : 2
  if (role === 'leveler') return phase === 'loading' ? 0 : phase === 'scanning' ? 1 : 2
  return phase === 'scanning' ? 0 : 2
}

function metric(sim: CrewSim, timeline: Timeline, frame: Frame, role: Role) {
  const s = sim.store.getState()
  if (role === 'miner') return `${s.robots[0].collectedMinerals} ore · ${s.inventory.soil} soil in the warehouse`
  if (role === 'leveler') {
    const done = timeline.plan.jobs.filter(j => j.tick <= frame.tick)
    return `${done.filter(j => j.kind === 'flatten').length} levelled · ${done.filter(j => j.kind === 'fill').length} filled · ${s.builders[0].load ?? 0} soil on board`
  }
  if (role === 'gardener') return `${s.structures.filter(x => x.kind === 'plant').length} planted`
  return `${s.structures.filter(x => x.kind === 'antenna').length} antenna`
}

function Overlay({ sim, timeline, tagRef, before }: { sim: CrewSim; timeline: Timeline; tagRef: React.RefObject<HTMLDivElement | null>; before: ReturnType<typeof beforeOf> }) {
  const t = useCrew(state => state.t)
  if (t > timeline.duration) return <ResidentsPart sim={sim} timeline={timeline} t={t} before={before} tagRef={tagRef} />
  return <CrewOverlay sim={sim} timeline={timeline} t={t} tagRef={tagRef} />
}

function ResidentsPart({ sim, timeline, t, before, tagRef }: { sim: CrewSim; timeline: Timeline; t: number; before: ReturnType<typeof beforeOf>; tagRef: React.RefObject<HTMLDivElement | null> }) {
  sim.store(state => state.simTick)
  return <>
    <ResidentOverlay sim={sim} frame={residentFrameAt(timeline.plan, t - timeline.duration)} before={before} />
    <div ref={tagRef} className="cw-tag" />
  </>
}

function CrewOverlay({ sim, timeline, t, tagRef }: { sim: CrewSim; timeline: Timeline; t: number; tagRef: React.RefObject<HTMLDivElement | null> }) {
  // The cards read the run as it is on screen, so they follow the tick the scene has reached, not only the clock.
  sim.store(state => state.simTick)
  const frame = frameAt(timeline, t)
  const left = smooth((t - 0.5) / 1.0), code = smooth((t - 0.9) / 1.0)
  const decision = frame.decision
  return <div className="pg-overlay">
    <div className="pg-left" style={{ opacity: left, translate: `0 calc(-50% + ${(1 - left) * 0.8}cqw)` }}>
      <h1 className="pg-title"><span className="pg-banner">02</span>Robots at work</h1>
      <p className="pg-seed" data-lead="">Seed <b>{SEED}</b> · one work area, each robot after the last</p>
      {roles.map(role => {
        const shown = frame.shown.includes(role)
        const active = frame.role === role || frame.stage === 'outro'
        const at = stepOf(sim, frame, role)
        return <div key={role} className="pg-row-wrap" data-shown={shown || undefined} aria-hidden={!shown || undefined}><div className="pg-row-clip"><div className="pg-row-pad">
          <section className="pg-row cw-card" data-active={active || undefined} style={{ '--band': roleColor[role] } as React.CSSProperties}>
            <span className="pg-banner">{names[role]}</span>
            <span className="pg-value">{metric(sim, timeline, frame, role)}</span>
            {builds[role] && <span className="cw-builds">↳ {builds[role]}</span>}
            <ol className="cw-steps" data-open={frame.role === role || undefined}>
              {steps[role].map((label, i) => <li key={label} data-on={i === at || undefined}>{label}</li>)}
              <li className="cw-loop" aria-label="repeat">↺</li>
            </ol>
          </section>
        </div></div></div>
      })}
    </div>
    {frame.role && code > 0 && <Code role={frame.role} opacity={code} />}
    <div ref={tagRef} className="cw-tag">{decision?.trace.chosen ? tags[decision.trace.job](decision.trace) : ''}</div>
    {frame.stage === 'intro' && t > 1.2 && <p className="pg-cut cw-note"><span className="pg-banner">Work area</span> set by the player: a centre and a radius</p>}
    {frame.stage === 'decide' && decision && <p className="pg-cut cw-note"><span className="pg-banner">{decision.trace.candidates.length} {decision.trace.job === 'ore' ? 'known ores' : 'points'}</span> {legends[decision.trace.job]}</p>}
    {frame.stage === 'work' && frame.speed > 1 && <p className="pg-cut cw-note"><span className="pg-banner">×{frame.speed}</span> sped up</p>}
    {frame.stage === 'outro' && <p className="pg-cut cw-note"><span className="pg-banner">Same world</span> different rules for each robot</p>}
  </div>
}

/** The code each robot runs: its candidates, the measure it ranks them by, and what it does to the world. */
function excerptsOf(role: Role): Excerpt[] {
  if (role === 'miner') return [
    excerpt('src/systems/miner.ts', 'if (detected || distance(cluster.position, robot.position) <= miner.scanRange)', 1),
    excerpt('src/systems/miner.ts', '// AUT-03: nearest first', 4, ['.sort((a, b) => a.away - b.away']),
    excerpt('src/systems/miner.ts', "const edit = world.edit('dig'", 1),
    excerpt('src/systems/miner.ts', 'const found = holding ? markExposedResources', 1),
    excerpt('src/systems/miner.ts', 'if (carrying && depot && warehouseReady(store.getState())) return haul()', 1),
  ]
  if (role === 'leveler') return [
    excerpt('src/systems/builder.ts', 'const take = Math.min(rules.fetch', 1),
    excerpt('src/systems/builder.ts', "const off = kind === 'fill'", 1),
    excerpt('src/systems/builder.ts', 'const levelled = kind', 2, ['const levelled', 'const eligible']),
    excerpt('src/systems/builder.ts', 'const cutOnly = soilOnHand', 1),
  ]
  if (role === 'gardener') return [
    excerpt('src/systems/placer.ts', 'for (const point of preparedSites) {', 3, ['for (const point of preparedSites)', 'inspect(point)']),
    excerpt('src/systems/placer.ts', "return { anchor, normal, score: spec.kind === 'plant'", 1, ['-slopeAt(normal, anchor)']),
    excerpt('src/systems/placer.ts', 'addStructure(store, robot.site.kind', 1),
  ]
  return [
    excerpt('src/systems/placer.ts', 'if (!isSowable(world, structures, spec.kind', 1),
    excerpt('src/systems/placer.ts', "if (spec.kind === 'antenna' && patches.some(", 1),
    excerpt('src/systems/placer.ts', "return { anchor, normal, score: spec.kind === 'plant'", 1, ['Math.hypot(...anchor)']),
    excerpt('src/systems/placer.ts', 'addStructure(store, robot.site.kind', 1),
  ]
}

type Shown = { text: string; key: boolean } | 'gap'
function trim(lines: { text: string; key: boolean }[]): Shown[] {
  const keep = lines.map((l, i) => l.key || !!lines[i - 1]?.key || !!lines[i + 1]?.key)
  if (!lines.some(l => l.key)) return lines
  const out: Shown[] = []
  lines.forEach((l, i) => { if (keep[i]) out.push(l); else if (out[out.length - 1] !== 'gap') out.push('gap') })
  return out
}

function Code({ role, opacity }: { role: Role; opacity: number }) {
  return <aside className="pg-code" key={role} style={{ opacity }}>
    <span className="pg-banner">{names[role]} · code</span>
    {excerptsOf(role).map((e, i) => <figure key={i}>
      <figcaption>{e.file} · {e.line}</figcaption>
      <pre>{trim(e.lines).map((l, j) => l === 'gap'
        ? <code key={j} className="pg-gap">⋯</code>
        : <code key={j} data-key={l.key || undefined}>{l.text || ' '}</code>)}</pre>
    </figure>)}
  </aside>
}

