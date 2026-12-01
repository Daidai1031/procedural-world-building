import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync, useFrame, useThree } from '@react-three/fiber'
import { AmbientLight, CameraHelper, DirectionalLight, PerspectiveCamera, Quaternion, Vector3, type Group } from 'three'
import { tuning } from '../config/tuning'
import { palette } from '../config/palette'
import { createDrifter, drifterClipInfo, drifterPose, walkStride } from '../render/models/drifter'
import { smoothGroundPoint } from './ground'
import { frameDrifter } from './framing'
import { wanderMotion, wanderPose } from './wander'
import { createDrifterFade } from './drifterFade'
import { CinematicTitle } from './Title'
import { StationVisitView } from './StationVisitView'
import { CinematicSystemOverview } from './SystemOverview'
import { systemViewFrame } from '../state/systemView'
import { planetConfig, surfaceOf } from '../world/planet'
import { brushScale } from '../content/surfaces'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { PlanetView } from '../views/PlanetView'
import { AtmosphereView } from '../views/AtmosphereView'
import { MinerView } from '../views/MinerView'
import { PlacerView } from '../views/PlacerView'
import { BuilderView } from '../views/BuilderView'
import { StructuresView } from '../views/StructuresView'
import { PatchesView } from '../views/PatchesView'
import { RoadsView } from '../views/RoadsView'
import { SpaceportView } from '../views/SpaceportView'
import { WarehouseView } from '../views/WarehouseView'
import { ResidentsView } from '../views/ResidentsView'
import { PoacherView } from '../views/PoacherView'
import { SignalView } from '../views/SignalView'
import { SkySync } from '../views/SkySync'
import { EpisodeSim } from './sim/episodeSim'
import { simFor } from './sim/cache'
import { presentPreview } from './sim/preview'
export { simFor, bakeStep } from './sim/cache'
import { createRobot } from '../render/models/robots'
import { actorAction, actorLanding, actorPosition, drifterAt as drifterAtTime, drifterOpacity, easeOf, flightDrift, groundState, mixPose, smoothstep, drifterYaws, gestureWeight, rightArm, residentReveal, type ActorScript, type Episode, type Shot, type Vec3 } from './model'
import type { Rig } from './timeline'
import { ShotPlayer } from './timeline'
import { selectedShot, useCinematic } from './state'

const noop = () => {}
const slerp = (a: Vec3, b: Vec3, t: number): Vec3 => {
  const la = Math.hypot(...a), lb = Math.hypot(...b)
  const u = a.map(c => c / la), v = b.map(c => c / lb)
  const dot = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))
  const angle = Math.acos(dot)
  if (angle < 1e-5) return u as Vec3
  const s = Math.sin(angle)
  return u.map((c, i) => (Math.sin((1 - t) * angle) * c + Math.sin(t * angle) * v[i]) / s) as Vec3
}

/**
 * The shot's own robots (`script.actors`), outside the simulation. Position, facing and animation are read off the shot
 * time, so a scrubbed frame and an exported one match.
 */
function CinematicActors({ shots, live, camera }: { shots: Shot[]; live: { current: Shot }; camera: PerspectiveCamera }) {
  // Every actor of the episode's shots is built once, and its shaders compiled, so a cut into a shot with actors costs
  // nothing. An actor with the same role and id in two shots is the same model.
  const signature = shots.flatMap(s => (s.script.actors ?? []).map(a => `${a.role}:${a.id}`))
  const roster = [...new Set(signature)]
  const cast = useMemo(() => new Map(roster.map(key => [key, createRobot[key.split(':')[0] as ActorScript['role']]()])), [roster.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cast.forEach(model => model.dispose()), [cast])
  const { gl, scene } = useThree()
  useEffect(() => {
    if (!cast.size) return
    cast.forEach(model => { model.object.visible = true })
    gl.compile(scene, camera)
    cast.forEach(model => { model.object.visible = false })
  }, [cast, gl, scene, camera])
  const eases = useMemo(() => new Map<string, (x: number) => number>(), [])
  const lights = useMemo(() => new Map<object, string>(), [])
  useFrame(() => {
    const { t } = useCinematic.getState()
    const shot = live.current, actors = shot.script.actors ?? []
    // Where the shot's Drifter is at any shot time, for actors that fly with him: his scripted path in space.
    const path = shot.script.drifter
    const drifterEase = path.place === 'space' && shot.owners.drifter === 'script' ? easeOf(path.ease) : null
    const drifterAt = drifterEase ? (time: number) => drifterAtTime(shot, time, drifterEase) : undefined
    cast.forEach(model => { model.object.visible = false })
    for (const actor of actors) {
      const model = cast.get(`${actor.role}:${actor.id}`)
      if (!model) continue
      let ease = eases.get(actor.ease)
      if (!ease) { ease = easeOf(actor.ease); eases.set(actor.ease, ease) }
      const at = actorPosition(actor, t, ease, drifterAt)
      const action = actorAction(actor, t)
      model.object.visible = true
      model.object.position.set(at[0], at[1] + action.lift, at[2])
      // Its front turns from `face` toward `turn.toward`, by the shorter way; a lean tips it forward about its own side axis.
      let yaw = Math.atan2(actor.face[0] - at[0], actor.face[2] - at[2])
      if (actor.turn) {
        const target = Math.atan2(actor.turn.toward[0] - at[0], actor.turn.toward[2] - at[2])
        yaw += Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * action.turned
      }
      model.object.quaternion.setFromAxisAngle(UP, yaw).multiply(LEAN.setFromAxisAngle(SIDE, action.lean))
      if (actor.land) model.object.quaternion.slerp(new Quaternion().setFromUnitVectors(UP, new Vector3(...at).normalize()), actorLanding(actor, t))
      if (lights.get(model) !== action.light) { model.setState(action.light); lights.set(model, action.light) }
      model.update(t + (actor.clockStart ?? 0))
    }
  })
  return <>{[...cast].map(([key, model]) => <primitive key={key} object={model.object} visible={false} />)}</>
}

/** Where a follow id is now: the Drifter, any robot, or a resident. */
function followPoint(id: string, sim: EpisodeSim, drifter: Group | null): Vec3 | null {
  if (id === 'drifter') return drifter?.visible ? [drifter.position.x, drifter.position.y + 0.12, drifter.position.z] : null
  const s = sim.store.getState()
  const all: { id: string; position: Vec3 }[] = [...s.robots, ...s.gardeners, ...s.riggers, ...s.builders, ...s.residents]
  return all.find(item => item.id === id)?.position ?? null
}

export interface SceneHandle {
  rig: Rig | null; player?: ShotPlayer; shotCamera: PerspectiveCamera; editCamera: PerspectiveCamera
  /** The point the edit camera turns around: what the shot camera is looking at. */
  editPivot?: Vec3
  prepare?: { episode: string; run: () => Promise<void> }
}

const UP = new Vector3(0, 1, 0)
const SIDE = new Vector3(1, 0, 0)
const LEAN = new Quaternion()

/**
 * D-119: the game's real views on one episode's run, plus the cinematic actors. Runs first in every frame (priority -1):
 * it evaluates the shot at the shared time, moves the simulation to the tick the rig asks for, and places camera,
 * lights and the Drifter before the game's views read the run state.
 */
export function CinematicScene({ shot: shown, episode, exportMode, handle }: { shot: Shot; episode: Episode; exportMode: boolean; handle: SceneHandle }) {
  const { sim } = simFor(episode)
  const { store, world } = sim
  const seed = episode.seed
  // One player per shot, made before it is needed. At a cut in a sequence the frame loop selects the next shot and
  // renders at once, before React re-renders this component; so each frame reads the selected shot from the store
  // (`live`) instead of the prop, and finds its player ready. Otherwise the cut's first frame showed the old shot.
  const players = useMemo(() => new Map<string, ShotPlayer>(), [])
  const playerFor = (s: Shot) => {
    let p = players.get(s.id)
    if (!p || p.shot !== s) { p?.dispose(); p = new ShotPlayer(s); players.set(s.id, p) }
    return p
  }
  useEffect(() => () => { players.forEach(p => p.dispose()); players.clear() }, [players])
  const allShots = useCinematic(state => state.data?.shots)
  const episodeShots = useMemo(() => allShots?.filter(s => s.episode === episode.id), [allShots, episode.id])
  const episodeKey = episodeShots?.map(s => s.id).join(',')
  useEffect(() => { for (const s of episodeShots ?? []) playerFor(s) }, [episodeShots]) // eslint-disable-line react-hooks/exhaustive-deps
  const live = useRef<Shot>(shown)

  const drifter = useMemo(() => createDrifter(), [])
  const fadeDrifter = useMemo(() => createDrifterFade(drifter.object), [drifter])
  useEffect(() => () => drifter.dispose(), [drifter])
  const drifterRoot = useRef<Group>(null)
  const simulationCrew = useRef<Group>(null)

  const key = useRef<DirectionalLight>(null)
  const ambient = useRef<AmbientLight>(null)
  const { gl, set, size, scene } = useThree()
  const shotCamera = handle.shotCamera
  const editCamera = handle.editCamera
  const helper = useMemo(() => new CameraHelper(shotCamera), [shotCamera])
  const editOrbit = useRef({ yaw: 0.6, pitch: 0.4, distance: 9 })
  const view = useCinematic(state => state.view)
  const showSystem = useCinematic(state => !!selectedShot(state)?.script.systemOverview)
  // A new shot starts the edit camera a little behind its own first view, so its frustum is in sight.
  useEffect(() => {
    const { position, lookAt } = shown.script.camera.from
    const offset = new Vector3(...position).sub(new Vector3(...lookAt))
    const length = Math.max(0.05, offset.length())
    editOrbit.current = { yaw: Math.atan2(offset.x, offset.z), pitch: Math.asin(Math.max(-1, Math.min(1, offset.y / length))), distance: length * 1.6 }
  }, [shown.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const robotIds = store(state => [...state.robots.map(r => `m:${r.id}`), ...state.gardeners.map(r => `g:${r.id}`), ...state.riggers.map(r => `r:${r.id}`), ...state.builders.map(r => `b:${r.id}`)].join(','))
  const clusters = store(state => state.resourceClusters)
  const collectedIds = store(state => state.collectedIds)
  // PlanetView draws the chunk meshes it is rendered with, so a rebuild has to re-render this component.
  const [, setRevision] = useState(0)
  useEffect(() => {
    const preparation = { episode: episode.id, run: async () => {
      await document.fonts.ready
      world.remeshDirty(Infinity)
      world.useFullDetail()
      flushSync(() => setRevision(r => r + 1))
      await gl.compileAsync(scene, shotCamera)
    } }
    handle.prepare = preparation
    return () => { if (handle.prepare === preparation) handle.prepare = undefined }
  }, [episode.id, world, gl, scene, shotCamera, handle])

  useEffect(() => { set({ camera: view === 'edit' && !exportMode ? editCamera : shotCamera }) }, [view, exportMode, editCamera, shotCamera, set])
  useEffect(() => {
    for (const camera of [shotCamera, editCamera]) { camera.aspect = 16 / 9; camera.updateProjectionMatrix() }
  }, [size, shotCamera, editCamera])

  // Edit view: drag to turn around the planet, wheel to zoom. The shot camera is drawn as a frustum.
  useEffect(() => {
    if (view !== 'edit') return
    const canvas = gl.domElement
    let dragging = false
    const down = (event: PointerEvent) => { dragging = true; canvas.setPointerCapture(event.pointerId) }
    const up = () => { dragging = false }
    const move = (event: PointerEvent) => {
      if (!dragging) return
      editOrbit.current.yaw -= event.movementX * 0.006
      editOrbit.current.pitch = Math.max(-1.5, Math.min(1.5, editOrbit.current.pitch + event.movementY * 0.006))
    }
    const wheel = (event: WheelEvent) => { event.preventDefault(); editOrbit.current.distance = Math.max(0.05, Math.min(40, editOrbit.current.distance * Math.exp(event.deltaY * 0.001))) }
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointermove', move)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('wheel', wheel)
    }
  }, [view, gl])

  useFrame((_, delta) => {
    const selected = selectedShot(useCinematic.getState())
    const shot = selected && selected.episode === episode.id ? selected : shown
    live.current = shot
    if (simulationCrew.current) simulationCrew.current.visible = !shot.script.actors?.length
    const player = playerFor(shot)
    // Theatre's playhead and the toolbar scrubber are two handles on the same clock.
    const scrubbed = exportMode ? null : player.scrubbedInTheatre()
    if (scrubbed !== null) useCinematic.setState({ t: scrubbed, playing: false })
    const { t } = useCinematic.getState()
    const rig = player.evaluate(t)
    const overview = shot.script.systemOverview
    systemViewFrame.pull = overview ? smoothstep((t - overview.at) / overview.seconds) : 0
    handle.rig = rig
    handle.player = player
    // The run follows the rig's tick. In preview a frame gives it a time budget; an exported frame waits for it.
    const wanted = Math.min(episode.length, Math.max(0, Math.round(rig.tick)))
    const meshBefore = world.meshVersion
    const state = useCinematic.getState()
    const prepared = !exportMode && !state.preparing && presentPreview(sim, wanted)
    if (!prepared) sim.seek(wanted)
    const progress = useCinematic.getState().sim
    if (progress.shown !== sim.tick || progress.wanted !== wanted || progress.length !== episode.length) useCinematic.setState({ sim: { ...progress, shown: sim.tick, wanted, length: episode.length } })

    // Drifter: in space it floats between two points and turns as scripted; its pose is read off the shot time, so a
    // scrubbed frame and an exported one match. On the ground it walks its path, upright on the local surface.
    const root = drifterRoot.current
    const script = shot.script.drifter
    if (root) {
      const opacity = drifterOpacity(script, t)
      root.visible = rig.drifter.visible && opacity > 0
      fadeDrifter(opacity)
      if (rig.drifter.visible && script.place === 'space') {
        const u = rig.drifter.along
        const at = shot.owners.drifter === 'script' ? drifterAtTime(shot, t, easeOf(script.ease))
          : script.from.map((c, i) => c + (script.to[i] - c) * u) as Vec3
        root.position.set(...at)
        const yawTo = (p: Vec3) => Math.atan2(p[0] - at[0], p[2] - at[2])
        const drift = flightDrift(script, t)
        const intendedYaw = yawTo(script.face ?? shot.script.camera.from.position)
        const cameraYaw = yawTo(shot.script.camera.from.position)
        const faceYaw = script.flight?.approach ? cameraYaw + Math.atan2(Math.sin(intendedYaw - cameraYaw), Math.cos(intendedYaw - cameraYaw)) * drift.facing : intendedYaw
        const yaws = drifterYaws(faceYaw, [...(script.turn ? [script.turn] : []), ...(script.turns ?? [])], t, yawTo)
        const bodyYaw = yaws.body, chestYaw = yaws.chest, headYaw = yaws.head
        root.quaternion.setFromAxisAngle(UP, bodyYaw)
        root.rotateX(drift.pitch)
        root.rotateZ(drift.bank)
        drifter.object.scale.setScalar(tuning.drifter.height / drifter.height)
        const pose = drifterPose(rig.drifter.clip, (script.clipStart ?? 0) + t)
        pose.joints.hips[0] *= 1 - 0.75 * drift.upright
        pose.joints.spine[0] *= 1 - 0.75 * drift.upright
        // The clip's own slow turning is damped, so the scripted turn reads as the one deliberate movement.
        pose.joints.hips[1] *= 0.25
        pose.joints.neck[1] = pose.joints.neck[1] * 0.25 + headYaw
        pose.joints.spine[1] += chestYaw
        pose.gaze[0] = pose.gaze[0] * 0.25 + 0.04 * Math.sign(headYaw) * Math.min(1, Math.abs(headYaw) * 3)
        // Gestures (a wave while floating) blend another clip onto some joints, read off the shot time like the rest.
        for (const gesture of script.gestures ?? []) {
          const weight = gestureWeight(gesture, t)
          if (weight <= 0) continue
          const other = drifterPose(gesture.clip, t - gesture.at)
          for (const joint of gesture.joints ?? rightArm) pose.joints[joint] = pose.joints[joint].map((c, i) => c + (other.joints[joint][i] - c) * weight) as typeof pose.joints[typeof joint]
        }
        if (script.frame?.wander) {
          const wander = script.frame.wander
          wanderPose(pose, t, wanderMotion(t, wander.at, wander.seconds).weight)
        }
        drifter.apply(pose)
        drifter.flutter(delta)
      } else if (rig.drifter.visible) {
        // On the ground, read off the shot time like the floating Drifter: where he is along his path, a hop or a
        // landing, his heading and turns, and a pose mixed from standing and walking by how fast he goes.
        const { from, to } = script
        const ease = easeOf(script.ease)
        const state = groundState(script, shot.duration, t, ease)
        const groundAt = (u: number) => new Vector3(...smoothGroundPoint(world, slerp(from, to, u)))
        let feet = groundAt(state.u)
        if (state.hop !== null && script.hop) {
          // Over a gap the feet follow the straight line between the two banks, not the ground below.
          const start = groundState(script, shot.duration, script.hop.at, ease).u, end = groundState(script, shot.duration, script.hop.at + script.hop.seconds, ease).u
          const k = end > start ? (state.u - start) / (end - start) : state.hop
          feet = groundAt(start).lerp(groundAt(end), Math.max(0, Math.min(1, k)))
        }
        const up = feet.clone().normalize()
        if (state.drop !== null && script.drop) feet.addScaledVector(up, script.drop.height * (1 - smoothstep(state.drop)))
        // Heading: along the whole path, in the ground's plane; turns are yaws about his own up.
        const along = groundAt(1).sub(groundAt(0))
        const north = new Vector3(0, 0, 1).sub(up.clone().multiplyScalar(up.z)).normalize()
        const east = new Vector3().crossVectors(up, north).negate()
        const tangentYaw = (v: Vector3) => Math.atan2(v.dot(east), v.dot(north))
        const yawTo = (p: Vec3) => tangentYaw(new Vector3(...p).sub(feet))
        const headingYaw = along.lengthSq() > 1e-10 ? tangentYaw(along) : script.face ? yawTo(script.face) : 0
        const yaws = drifterYaws(script.face && along.lengthSq() <= 1e-10 ? yawTo(script.face) : headingYaw, [...(script.turn ? [script.turn] : []), ...(script.turns ?? [])], t, yawTo)
        const forward = north.clone().multiplyScalar(Math.cos(yaws.body)).addScaledVector(east, Math.sin(yaws.body))
        root.position.copy(feet)
        root.quaternion.setFromUnitVectors(UP, up)
        const local = forward.applyQuaternion(root.quaternion.clone().invert())
        root.quaternion.multiply(new Quaternion().setFromAxisAngle(UP, Math.atan2(local.x, local.z)))
        const scale = tuning.drifter.height / drifter.height
        drifter.object.scale.setScalar(scale)
        // The walk cycle follows the ground covered, so the feet do not slide; standing he plays his own clip.
        const pathLength = groundAt(0).distanceTo(groundAt(1))
        const walkPose = drifterPose('walk', (state.u * pathLength / scale) / walkStride(1))
        const stillPose = drifterPose(rig.drifter.clip, (script.clipStart ?? 0) + t)
        const walking = Math.min(1, state.speed * pathLength / Math.max(1e-6, tuning.drifter.walkSpeed))
        let pose = mixPose(stillPose, walkPose, walking)
        if (state.hop !== null) pose = drifterPose('jump', state.hop * drifterClipInfo.jump.duration)
        else if (state.drop !== null) pose = drifterPose('jump', (0.5 + 0.5 * state.drop) * drifterClipInfo.jump.duration)
        pose.joints.neck[1] += yaws.head
        pose.joints.spine[1] += yaws.chest
        for (const gesture of script.gestures ?? []) {
          const weight = gestureWeight(gesture, t)
          if (weight <= 0) continue
          const other = drifterPose(gesture.clip, t - gesture.at)
          for (const joint of gesture.joints ?? rightArm) pose.joints[joint] = pose.joints[joint].map((c, i) => c + (other.joints[joint][i] - c) * weight) as typeof pose.joints[typeof joint]
        }
        drifter.apply(pose)
        drifter.flutter(delta)
      }
    }

    // Final camera: position, look-at (or a followed subject), roll and lens.
    shotCamera.position.set(...rig.position)
    const target: Vec3 = (shot.script.follow ? followPoint(shot.script.follow, sim, root) : null) ?? rig.lookAt
    shotCamera.up.set(...(shot.script.camera.up ?? [0, 1, 0]))
    shotCamera.lookAt(...target)
    if (rig.roll) shotCamera.rotateZ(rig.roll * Math.PI / 180)
    shotCamera.fov = rig.fov
    shotCamera.updateProjectionMatrix()
    shotCamera.updateMatrixWorld(true)
    if (root && rig.drifter.visible && script.place === 'space') frameDrifter(shot, t, shotCamera, root)
    helper.update()
    helper.visible = view === 'edit' && !exportMode

    const o = editOrbit.current
    handle.editPivot = target
    editCamera.position.set(target[0] + Math.cos(o.pitch) * Math.sin(o.yaw) * o.distance, target[1] + Math.sin(o.pitch) * o.distance, target[2] + Math.cos(o.pitch) * Math.cos(o.yaw) * o.distance)
    editCamera.lookAt(...target)

    // Lighting: the key light turns around the vertical axis by `sun` degrees.
    if (key.current) {
      const a = rig.lighting.sun * Math.PI / 180
      const [x, y, z] = tuning.visual.sun
      key.current.position.set(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a))
      key.current.intensity = rig.lighting.key
    }
    if (ambient.current) ambient.current.intensity = rig.lighting.ambient
    gl.toneMappingExposure = rig.lighting.exposure
    // Commit the edited surface as one complete batch before any frame can be drawn.
    if (prepared) {
      if (world.meshVersion !== meshBefore) flushSync(() => setRevision(r => r + 1))
    } else {
      const remeshed = world.remeshDirty(Infinity)
      const detailChanged = world.useFullDetail()
      if (remeshed || detailChanged) flushSync(() => setRevision(r => r + 1))
    }
  }, -1)

  const ids = robotIds.split(',').filter(Boolean)
  return <>
    <SkySync />
    <ambientLight ref={ambient} intensity={0.55} />
    <hemisphereLight args={[palette.light.sky, palette.light.ground, 1.8]} />
    <directionalLight ref={key} position={tuning.visual.sun} intensity={2} />
    <directionalLight position={[-3, -5, 2]} intensity={1.3} color={palette.light.sky} />
    <directionalLight position={[2, 1, -5]} intensity={0.6} />
    <primitive object={helper} />
    <PlanetView world={world} baseRadius={planetConfig(seed).radius * VOXEL_WORLD_SIZE} clusters={clusters} collectedIds={collectedIds}
      radius={0.3 * brushScale(surfaceOf(seed))} detectorRadius={0} activeTool="explore" selectedMode="dig" flattenOrientation="radial"
      onTarget={noop} onLandHover={noop} />
    <AtmosphereView seed={seed} world={world} />
    <group ref={simulationCrew}>{ids.map(entry => {
      const [kind, id] = entry.split(':')
      if (kind === 'm') return <MinerView key={entry} robotId={id} world={world} store={store} active selected={false} />
      if (kind === 'g') return <PlacerView key={entry} role="gardener" robotId={id} store={store} active selected={false} />
      if (kind === 'r') return <PlacerView key={entry} role="rigger" robotId={id} store={store} active selected={false} />
      return <BuilderView key={entry} robotId={id} store={store} active selected={false} />
    })}</group>
    <StructuresView store={store} world={world} plantDensity={episode.id === 'home-arrival' ? 0.12 : 1} />
    <PatchesView store={store} />
    <RoadsView world={world} store={store} />
    <SpaceportView world={world} store={store} />
    <WarehouseView world={world} store={store} />
    <ResidentsView audioActive={false} world={world} store={store} presentation={() => {
      const shot = live.current, { t } = useCinematic.getState()
      return { time: shot.script.residentTime === undefined ? store.getState().simTick / 30 : shot.script.residentTime + t,
        resident: id => {
          const resident = store.getState().residents.find(resident => resident.id === id)
          return shot.script.residentReveal && resident && (resident.state === 'peeking' || resident.state === 'hiding')
            ? residentReveal(shot.script.residentReveal, id, t) : undefined
        } }
    }} />
    <PoacherView store={store} />
    <SignalView store={store} />
    <group ref={drifterRoot} visible={false}><primitive object={drifter.object} /></group>
    <CinematicActors key={episodeKey} shots={episodeShots ?? []} live={live} camera={shotCamera} />
    <CinematicTitle live={live} camera={shotCamera} />
    {episodeShots?.some(s => s.script.stationVisit) && <StationVisitView world={world} store={store} live={live} />}
    {showSystem && <CinematicSystemOverview store={store} live={live} exportMode={exportMode} />}
  </>
}
