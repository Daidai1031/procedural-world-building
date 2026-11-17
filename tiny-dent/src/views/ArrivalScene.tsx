import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DirectionalLight, Group, Light, Matrix4, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Quaternion, Raycaster, Vector3 } from 'three'
import type { Appearance } from '../content/contractor'
import { tuning } from '../config/tuning'
import { createDrifter, type DrifterClip } from '../render/models/drifter'
import { systemViewFrame } from '../state/systemView'
import { groundRadius, surfaceBasis } from '../systems/exploration'
import { ORBIT_DISTANCE } from '../systems/systemView'
import type { Vec3 } from '../systems/geometry'
import type { PlanetWorld } from '../world/planet'
import { qualityProfile, useQuality } from '../state/quality'
import { surfaceNormal } from '../systems/structures'

export type ArrivalPhase = 'customize' | 'landing' | 'welcome' | 'overview' | 'guide' | 'done'
export interface ArrivalPreview { appearance: Appearance; angle: number; dragging: boolean }
const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t) }
const gestures: { clip: DrifterClip; duration: number }[] = [
  { clip: 'wave', duration: 3.8 }, { clip: 'look', duration: 6.5 },
  { clip: 'sit', duration: 9 }, { clip: 'kneel', duration: 5 },
]
// Title lamps, a step cooler, where the hand-off finishes. Nothing is added.
const localLightLevels = [0, 0.95, 2.3, 1.5, 0.9]
const worldLightLevels = [0.55, 1.8, 2, 1.3, 0.6]
const worldUp = new Vector3(0, 1, 0)

// The preview and the arrival keep one model in one canvas, including its current gesture and rotation.
export function ArrivalScene({ world, phase, preview, visible, worldLights, onLand, onOverview }: {
  world: PlanetWorld; phase: ArrivalPhase; preview: ArrivalPreview; visible: boolean
  worldLights: RefObject<Group | null>
  onLand: () => void; onOverview: () => void
}) {
  const { camera, gl, size, scene, setSize } = useThree()
  const act = useRef({ clip: 'idle' as DrifterClip, elapsed: 0, remaining: 4.5, next: 0 })
  const angle = useRef(preview.angle * Math.PI / 180)
  const model = useMemo(() => {
    const next = createDrifter(preview.appearance)
    next.object.traverse(child => {
      if (child instanceof Mesh) { child.castShadow = true; child.receiveShadow = true }
    })
    next.play(act.current.clip, 0)
    next.update(act.current.elapsed)
    return next
  }, [preview.appearance])
  const site = useMemo(() => {
    const radial = new Vector3(0.15, 0.72, 0.68).normalize()
    const ground = radial.clone().multiplyScalar(groundRadius(world, radial.toArray() as Vec3))
    const normal = new Vector3(...surfaceNormal(world, ground.toArray() as Vec3)).normalize()
    const { north, east } = surfaceBasis(normal.toArray() as Vec3)
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(east.negate(), normal, north))
    return { normal, north, ground, rotation }
  }, [world])
  const scratch = useMemo(() => ({
    look: new Vector3(), position: new Vector3(), up: new Vector3(), rotation: new Quaternion(),
    overview: new Vector3(0.3, 0.78, 0.55).normalize().multiplyScalar(ORBIT_DISTANCE),
  }), [])
  const rig = useRef<Group>(null)
  const contact = useMemo(() => ({ ray: new Raycaster(), meshes: [] as Mesh[], key: '', origin: new Vector3(), sole: new Vector3() }), [])
  const lights = useRef<Group>(null)
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const timeline = useRef({ phase, elapsed: 0, reported: false, dx: 0, dy: 0, fov: 35 })
  const overviewViewport = useRef({ fov: 42, dx: 0, dy: 0 })
  useLayoutEffect(() => {
    if (phase !== 'overview') return
    const viewport = document.querySelector('.arrival-viewport')?.getBoundingClientRect()
    overviewViewport.current = viewport && viewport.height > 0 ? {
      fov: 2 * Math.atan(size.height / viewport.height * Math.tan(42 * Math.PI / 360)) * 180 / Math.PI,
      dx: size.width / 2 - viewport.left - viewport.width / 2,
      dy: size.height / 2 - viewport.top - viewport.height / 2,
    } : { fov: 42, dx: 0, dy: 0 }
  }, [phase, size.width, size.height])
  useLayoutEffect(() => {
    if (phase !== 'guide') return
    // The DOM has already switched to the inset canvas. ResizeObserver reports that change later;
    // resize the renderer before restoring the orbit projection so no frame uses the old aspect ratio.
    const viewport = gl.domElement.closest('.world-canvas')?.getBoundingClientRect()
    if (!viewport || viewport.width <= 0 || viewport.height <= 0) return
    setSize(viewport.width, viewport.height, viewport.top, viewport.left)
    if (camera instanceof PerspectiveCamera) {
      camera.clearViewOffset()
      camera.fov = 42
      camera.updateProjectionMatrix()
    }
  }, [phase, camera, gl, setSize])
  // Where the camera was before the outfit editor borrowed it, so closing the editor puts the planet back in frame.
  const home = useRef({ position: new Vector3(), quaternion: new Quaternion(), up: new Vector3() })
  const keepHome = () => { home.current.position.copy(camera.position); home.current.quaternion.copy(camera.quaternion); home.current.up.copy(camera.up) }
  const restoreHome = () => { camera.position.copy(home.current.position); camera.quaternion.copy(home.current.quaternion); camera.up.copy(home.current.up); camera.updateMatrixWorld() }
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { reduced.current = preference.matches }
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])
  useEffect(() => () => model.dispose(), [model])
  useEffect(() => {
    const saved = { tone: gl.toneMapping, exposure: gl.toneMappingExposure, shadows: gl.shadowMap.enabled, shadowType: gl.shadowMap.type, near: camera.near }
    gl.shadowMap.enabled = qualityProfile[useQuality.getState().level].shadows
    gl.shadowMap.type = PCFShadowMap
    gl.toneMapping = NeutralToneMapping
    gl.toneMappingExposure = 1
    camera.near = 0.015
    camera.updateProjectionMatrix()
    keepHome()
    return () => {
      if (timeline.current.phase === 'customize') restoreHome()
      gl.toneMapping = saved.tone
      gl.toneMappingExposure = saved.exposure
      gl.shadowMap.enabled = saved.shadows
      gl.shadowMap.type = saved.shadowType
      gl.setClearColor(0x000000, 0)
      camera.near = saved.near
      if (camera instanceof PerspectiveCamera) { camera.clearViewOffset(); camera.fov = 42 }
      camera.updateProjectionMatrix()
      // Closing the outfit editor from inside the game: the customize frames dimmed the world lights to nothing.
      worldLights.current?.children.forEach((light, index) => { if (light instanceof Light) light.intensity = worldLightLevels[index] })
    }
  }, [camera, gl, worldLights])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const time = timeline.current
    const changed = time.phase !== phase
    const previous = time.phase
    if (changed) {
      if (phase === 'customize') keepHome()
      if (phase === 'done' && previous === 'customize') restoreHome()
      time.phase = phase; time.elapsed = 0; time.reported = false
      if (phase === 'landing') { act.current.clip = 'idle'; act.current.elapsed = 0; model.play('idle', 0.5) }
      if (phase === 'welcome') { act.current.clip = 'wave'; act.current.elapsed = 0; model.play('wave', 0.4) }
      if (phase === 'overview') { act.current.clip = 'idle'; act.current.elapsed = 0; model.play('idle', 0.6) }
    }
    time.elapsed += delta
    if (!reduced.current) {
      if (phase === 'customize' && !preview.dragging) {
        const performance = act.current
        performance.remaining -= dt
        if (performance.remaining <= 0) {
          if (performance.clip === 'idle') {
            const gesture = gestures[performance.next++ % gestures.length]
            performance.clip = gesture.clip; performance.remaining = gesture.duration
          } else { performance.clip = 'idle'; performance.remaining = 4.5 + (performance.next % 3) * 1.25 }
          performance.elapsed = 0
          model.play(performance.clip, 0.9)
        }
      }
      if (visible && phase !== 'overview' && phase !== 'guide' && (!preview.dragging || phase !== 'customize')) { act.current.elapsed += dt; model.update(dt) }
    }
    if (phase === 'done' || phase === 'guide') {
      if (camera instanceof PerspectiveCamera && changed) {
        camera.clearViewOffset(); camera.fov = 42; camera.updateProjectionMatrix()
      }
      if (changed && phase === 'done') {
        // Back from the outfit editor: stand the figure where it landed and give the world its lights again.
        gl.setClearColor(0x000000, 0)
        if (lights.current) lights.current.visible = false
        worldLights.current?.children.forEach((light, index) => { if (light instanceof Light) light.intensity = worldLightLevels[index] })
        if (rig.current) {
          rig.current.position.copy(site.ground)
          rig.current.quaternion.copy(site.rotation)
          rig.current.scale.setScalar(tuning.drifter.height / model.height)
        }
      }
      return
    }
    const landing = phase === 'customize' ? 0 : phase === 'landing' ? reduced.current ? 1 : smooth(time.elapsed / 3.2) : 1
    const overview = phase === 'overview' ? reduced.current ? 1 : smooth(time.elapsed / 2.4) : 0
    const scale = tuning.drifter.height / model.height
    // LOD triangles can sit above or below the density surface. Fit the boot soles to the mesh actually on screen.
    if (visible && phase !== 'overview') {
      contact.meshes.length = 0
      scene.traverse(child => { if (child instanceof Mesh && child.userData.arrivalGround) contact.meshes.push(child) })
      const groundKey = contact.meshes.map(mesh => mesh.geometry.uuid).join()
      if (groundKey !== contact.key && contact.meshes.length > 0) {
        contact.key = groundKey
        scene.updateMatrixWorld(true)
        let support = -Infinity
        for (const x of [-0.55, -0.25, 0.25, 0.55]) for (const z of [-0.15, 0.3]) {
          contact.sole.set(x * scale, 0, z * scale).applyQuaternion(site.rotation).add(site.ground)
          contact.origin.copy(contact.sole).addScaledVector(site.normal, 0.5)
          contact.ray.set(contact.origin, site.normal.clone().negate())
          const hit = contact.ray.intersectObjects(contact.meshes, false)[0]
          if (hit) support = Math.max(support, hit.point.sub(contact.sole).dot(site.normal))
        }
        if (Number.isFinite(support)) site.ground.addScaledVector(site.normal, support + 0.001)
      }
    }
    const lift = 1.65 * (1 - landing)
    if (phase === 'customize') {
      angle.current += (preview.angle * Math.PI / 180 - angle.current) * (reduced.current ? 1 : 1 - Math.exp(-dt * 18))
      const stage = document.querySelector('.contractor-preview-stage')?.getBoundingClientRect()
      const viewport = gl.domElement.getBoundingClientRect()
      if (stage && stage.height > 0) {
        time.fov = 2 * Math.atan(size.height / stage.height * Math.tan(35 * Math.PI / 360)) * 180 / Math.PI
        time.dx = size.width / 2 - (stage.left + stage.width / 2 - viewport.left)
        time.dy = size.height / 2 - (stage.top + stage.height / 2 - viewport.top)
      }
    }
    if (rig.current) {
      rig.current.position.copy(site.ground).addScaledVector(site.normal, lift)
      scratch.rotation.setFromAxisAngle(worldUp, angle.current * (1 - landing))
      rig.current.quaternion.copy(site.rotation).multiply(scratch.rotation)
      rig.current.scale.setScalar(scale)
    }
    if (lights.current) {
      lights.current.visible = landing < 1
      lights.current.position.copy(site.ground).addScaledVector(site.normal, lift)
      lights.current.quaternion.copy(site.rotation)
      lights.current.scale.setScalar(scale)
      lights.current.children.forEach((light, index) => {
        if (light instanceof Light) light.intensity = localLightLevels[index] * (1 - landing)
        // A directional light aims at its target; keep the target on the Drifter so the title lighting direction holds.
        if (light instanceof DirectionalLight) { light.target.position.copy(lights.current!.position); light.target.updateMatrixWorld() }
      })
    }
    worldLights.current?.children.forEach((light, index) => {
      if (light instanceof Light) light.intensity = worldLightLevels[index] * landing
    })
    scratch.look.copy(site.ground).addScaledVector(site.normal, lift + 2 * scale)
    scratch.position.copy(site.ground).addScaledVector(site.normal, lift + 2.15 * scale + landing * 0.13)
      .addScaledVector(site.north, 9 * scale + landing * 0.12)
    camera.position.copy(scratch.position.lerp(scratch.overview, overview))
    camera.up.copy(scratch.up.copy(site.normal).lerp(worldUp, overview).normalize())
    camera.lookAt(scratch.look.multiplyScalar(1 - overview))
    if (camera instanceof PerspectiveCamera) {
      const viewport = overviewViewport.current
      camera.fov = time.fov + (42 - time.fov) * landing + (viewport.fov - 42) * overview
      camera.setViewOffset(size.width, size.height,
        time.dx * (1 - landing) + viewport.dx * overview,
        time.dy * (1 - landing) + viewport.dy * overview,
        size.width, size.height)
    }
    gl.setClearColor('#111a21', 1 - smooth(landing / 0.65))
    camera.updateMatrixWorld()
    if (!time.reported && (phase === 'landing' && landing === 1 || phase === 'overview' && overview === 1)) {
      time.reported = true
      if (phase === 'landing') onLand()
      else {
        systemViewFrame.azimuth = Math.atan2(camera.position.x, camera.position.z)
        systemViewFrame.polar = Math.acos(camera.position.y / camera.position.length())
        onOverview()
      }
    }
  })
  return <>
    <group ref={lights}>
      <ambientLight intensity={0} />
      <hemisphereLight args={['#f4f6f8', '#c7c9cd', 0.95]} />
      <directionalLight position={[-6.2, 3.6, 2.9]} intensity={2.3} color="#f4f6f8" castShadow
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4}
        shadow-camera-top={6} shadow-camera-bottom={-2} shadow-camera-near={0.01} shadow-camera-far={30} />
      <directionalLight position={[-6.2, 2.2, -7.5]} intensity={1.5} color="#e6e8ec" />
      <directionalLight position={[6.5, 3, 7]} intensity={0.9} color="#f3f4f8" />
    </group>
    <group ref={rig} visible={visible && phase !== 'overview' && phase !== 'guide'}><primitive object={model.object} /></group>
  </>
}
