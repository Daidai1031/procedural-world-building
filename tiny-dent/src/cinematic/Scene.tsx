import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync, useFrame, useThree } from '@react-three/fiber'
import { AmbientLight, CameraHelper, DirectionalLight, PerspectiveCamera, Quaternion, Vector3, type Group } from 'three'
import { tuning } from '../config/tuning'
import { palette } from '../config/palette'
import { createDrifter, drifterPose } from '../render/models/drifter'
import { groundPoint } from '../systems/structures'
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
import { RemeshScheduler } from '../views/RemeshScheduler'
import { SkySync } from '../views/SkySync'
import { EpisodeSim, SnapshotBank, bake } from './sim/episodeSim'
import { drifterTurn, type Episode, type Shot, type Vec3 } from './model'
import type { Rig } from './timeline'
import { ShotPlayer } from './timeline'
import { useCinematic } from './state'

// One simulator and one snapshot bank per episode for the whole session, so returning to a planet costs nothing.
const sims = new Map<string, { sim: EpisodeSim; bank: SnapshotBank; baker?: EpisodeSim }>()
export function simFor(episode: Episode) {
  let entry = sims.get(episode.id)
  const same = entry && JSON.stringify([entry.sim.episode.seed, entry.sim.episode.length, entry.sim.episode.actions]) === JSON.stringify([episode.seed, episode.length, episode.actions])
  if (!entry || !same) {
    const bank = new SnapshotBank()
    entry = { sim: new EpisodeSim(episode, bank), bank }
    sims.set(episode.id, entry)
  }
  return entry
}

/** Fills the episode's snapshot bank a few milliseconds per frame, so long jumps restore instead of replaying. */
export function bakeStep(episode: Episode, budgetMs: number) {
  const entry = simFor(episode)
  if (entry.bank.bakedTo + 1800 > episode.length) return episode.length
  entry.baker = bake(episode, entry.bank, budgetMs, entry.baker).sim
  return entry.bank.bakedTo
}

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
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const UP = new Vector3(0, 1, 0)

/**
 * D-119: the game's real views on one episode's run, plus the cinematic actors. Runs first in every frame (priority -1):
 * it evaluates the shot at the shared time, moves the simulation to the tick the rig asks for, and places camera,
 * lights and the Drifter before the game's views read the run state.
 */
export function CinematicScene({ shot, episode, exportMode, handle }: { shot: Shot; episode: Episode; exportMode: boolean; handle: SceneHandle }) {
  const { sim } = simFor(episode)
  const { store, world } = sim
  const seed = episode.seed
  const player = useMemo(() => new ShotPlayer(shot), [shot])
  useEffect(() => () => player.dispose(), [player])

  const drifter = useMemo(() => createDrifter(), [])
  useEffect(() => () => drifter.dispose(), [drifter])
  const drifterRoot = useRef<Group>(null)
  const lastFeet = useRef<Vector3 | null>(null)

  const key = useRef<DirectionalLight>(null)
  const ambient = useRef<AmbientLight>(null)
  const { gl, set, size } = useThree()
  const shotCamera = handle.shotCamera
  const editCamera = handle.editCamera
  const helper = useMemo(() => new CameraHelper(shotCamera), [shotCamera])
  const editOrbit = useRef({ yaw: 0.6, pitch: 0.4, distance: 9 })
  const view = useCinematic(state => state.view)
  // A new shot starts the edit camera a little behind its own first view, so its frustum is in sight.
  useEffect(() => {
    const { position, lookAt } = shot.script.camera.from
    const offset = new Vector3(...position).sub(new Vector3(...lookAt))
    const length = Math.max(0.05, offset.length())
    editOrbit.current = { yaw: Math.atan2(offset.x, offset.z), pitch: Math.asin(Math.max(-1, Math.min(1, offset.y / length))), distance: length * 1.6 }
  }, [shot.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const robotIds = store(state => [...state.robots.map(r => `m:${r.id}`), ...state.gardeners.map(r => `g:${r.id}`), ...state.riggers.map(r => `r:${r.id}`), ...state.builders.map(r => `b:${r.id}`)].join(','))
  const clusters = store(state => state.resourceClusters)
  const collectedIds = store(state => state.collectedIds)
  // PlanetView draws the chunk meshes it is rendered with, so a rebuild has to re-render this component.
  const [, setRevision] = useState(0)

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
    // Theatre's playhead and the toolbar scrubber are two handles on the same clock.
    const scrubbed = exportMode ? null : player.scrubbedInTheatre()
    if (scrubbed !== null) useCinematic.setState({ t: scrubbed, playing: false })
    const { t } = useCinematic.getState()
    const rig = player.evaluate(t)
    handle.rig = rig
    handle.player = player
    // The run follows the rig's tick. In preview a frame gives it a time budget; an exported frame waits for it.
    const wanted = Math.min(episode.length, Math.max(0, Math.round(rig.tick)))
    sim.seek(wanted, exportMode ? Infinity : useCinematic.getState().playing ? 12 : 30)
    const progress = useCinematic.getState().sim
    if (progress.shown !== sim.tick || progress.wanted !== wanted || progress.length !== episode.length) useCinematic.setState({ sim: { ...progress, shown: sim.tick, wanted, length: episode.length } })

    // Drifter: in space it floats between two points and turns as scripted; its pose is read off the shot time, so a
    // scrubbed frame and an exported one match. On the ground it walks its path, upright on the local surface.
    const root = drifterRoot.current
    const script = shot.script.drifter
    if (root) {
      root.visible = rig.drifter.visible
      if (rig.drifter.visible && script.place === 'space') {
        const u = rig.drifter.along
        const at = script.from.map((c, i) => c + (script.to[i] - c) * u) as Vec3
        root.position.set(...at)
        const yawTo = (p: Vec3) => Math.atan2(p[0] - at[0], p[2] - at[2])
        const faceYaw = yawTo(script.face ?? (shot.script.camera.from.position))
        let bodyYaw = faceYaw, chestYaw = 0, headYaw = 0
        if (script.turn) {
          const turn = wrapAngle(yawTo(script.turn.toward) - faceYaw)
          const share = drifterTurn(t - script.turn.at, script.turn.seconds)
          bodyYaw += turn * share.body
          chestYaw = Math.max(-0.6, Math.min(0.6, turn * (share.chest - share.body)))
          headYaw = Math.max(-1, Math.min(1, turn * (share.head - share.chest)))
        }
        root.quaternion.setFromAxisAngle(UP, bodyYaw)
        drifter.object.scale.setScalar(tuning.drifter.height / drifter.height)
        const pose = drifterPose(rig.drifter.clip, (script.clipStart ?? 0) + t)
        // The clip's own slow turning is damped, so the scripted turn reads as the one deliberate movement.
        pose.joints.hips[1] *= 0.25
        pose.joints.neck[1] = pose.joints.neck[1] * 0.25 + headYaw
        pose.joints.spine[1] += chestYaw
        pose.gaze[0] = pose.gaze[0] * 0.25 + 0.04 * Math.sign(headYaw) * Math.min(1, Math.abs(headYaw) * 3)
        drifter.apply(pose)
        drifter.flutter(delta)
        lastFeet.current = null
      } else if (rig.drifter.visible) {
        const { from, to } = shot.script.drifter
        const direction = slerp(from, to, rig.drifter.along)
        const feet = new Vector3(...groundPoint(world, direction))
        const up = feet.clone().normalize()
        const ahead = new Vector3(...groundPoint(world, slerp(from, to, Math.min(1, rig.drifter.along + 0.01)))).sub(feet)
        if (rig.drifter.along >= 0.99) ahead.copy(feet).sub(new Vector3(...groundPoint(world, slerp(from, to, 0.98))))
        const forward = ahead.sub(up.clone().multiplyScalar(ahead.dot(up)))
        root.position.copy(feet)
        root.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), up)
        if (forward.lengthSq() > 1e-10) {
          const local = forward.normalize().applyQuaternion(root.quaternion.clone().invert())
          root.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(local.x, local.z)))
        }
        const scale = tuning.drifter.height / drifter.height
        drifter.object.scale.setScalar(scale)
        const moved = lastFeet.current ? lastFeet.current.distanceTo(feet) : 0
        lastFeet.current = feet
        if (drifter.clip !== rig.drifter.clip) drifter.play(rig.drifter.clip)
        drifter.update(delta, { speed: delta > 0 ? moved / delta / scale : 0 })
      }
    }

    // Final camera: position, look-at (or a followed subject), roll and lens.
    shotCamera.position.set(...rig.position)
    const target: Vec3 = (shot.script.follow ? followPoint(shot.script.follow, sim, root) : null) ?? rig.lookAt
    shotCamera.up.set(0, 1, 0)
    shotCamera.lookAt(...target)
    if (rig.roll) shotCamera.rotateZ(rig.roll * Math.PI / 180)
    shotCamera.fov = rig.fov
    shotCamera.updateProjectionMatrix()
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
    // An exported frame shows the ground exactly as the run left it.
    if (exportMode && world.remeshDirty(Infinity)) flushSync(() => setRevision(r => r + 1))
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
    {ids.map(entry => {
      const [kind, id] = entry.split(':')
      if (kind === 'm') return <MinerView key={entry} robotId={id} world={world} store={store} active selected={false} />
      if (kind === 'g') return <PlacerView key={entry} role="gardener" robotId={id} store={store} active selected={false} />
      if (kind === 'r') return <PlacerView key={entry} role="rigger" robotId={id} store={store} active selected={false} />
      return <BuilderView key={entry} robotId={id} store={store} active selected={false} />
    })}
    <StructuresView store={store} world={world} />
    <PatchesView store={store} />
    <RoadsView world={world} store={store} />
    <SpaceportView world={world} store={store} />
    <WarehouseView world={world} store={store} />
    <ResidentsView audioActive={false} world={world} store={store} />
    <PoacherView store={store} />
    <SignalView store={store} />
    <group ref={drifterRoot} visible={false}><primitive object={drifter.object} /></group>
    <RemeshScheduler world={world} onRemesh={() => setRevision(r => r + 1)} />
  </>
}
