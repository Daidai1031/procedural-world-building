import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BufferAttribute, BufferGeometry, DoubleSide, InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Quaternion,
  Vector3, type Material, type Texture,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { createRunStore } from '../state/runState'
import { plantKind, plantStage, type Structure } from '../systems/structures'
import { tuning } from '../config/tuning'
import { palette } from '../config/palette'
import { hashSeed, planetConfig, type PlanetWorld } from '../world/planet'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { HALF, type Vec3 } from '../systems/geometry'
import { modelMaterial } from '../render/models/voxel'
import { antennaColors, antennaGeometries, type AntennaPart } from '../render/models/surfaceModels'
import { paintedGeometries, penitenteApron, vegetationFinishes, vegetationGeometries, type Finish } from '../render/models/vegetation'
import { surfaceEnvironment } from '../render/surfaceEnvironment'
import { terrainTime } from '../render/terrainMaterial'
import { stageGrowth, surfaceVegetation, vegetation, type VegetationKind, type VegetationProfile } from '../content/vegetation'
import { surfaces } from '../content/surfaces'

const MAX_PLANTS = tuning.structures.maxPlants
const MAX_ANTENNAS = tuning.structures.maxAntennas
// D-087: each plant is one of its material's three shapes, in one of a few seeded variants, at its growth stage.
const VARIANTS = 3
const SINK = 0.004
// Seats and aprons refitted per frame after the ground changes, so a long dig never stalls a frame.
const REFIT_SEATS = 40
const REFIT_APRONS = 4
const APRON_RINGS = 5
const APRON_SEGMENTS = 20
const up = new Vector3(0, 1, 0)
const sun = new Vector3(...tuning.visual.sun).normalize()
const scratch = new Object3D()
const normal = new Vector3()
const turn = new Quaternion()
const spin = new Quaternion()
const localX = new Vector3()
const localZ = new Vector3()
const along = new Vector3()

// A figure's size as drawn: how high it stands and how far it reaches to the side, in model units.
function bulk(meshes: readonly InstancedMesh[]) {
  let height = 0, reach = 0
  for (const mesh of meshes) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const box = mesh.geometry.boundingBox!
    height = Math.max(height, box.max.y)
    reach = Math.max(reach, -box.min.x, box.max.x, -box.min.z, box.max.z)
  }
  return { height, reach }
}

const sightPoint = new Vector3(), sightLine = new Vector3(), sightAt = new Vector3()
/** A speaker's half-width: a line of sight is kept clear this far to either side of it. */
const SPEAKER_BREADTH = 0.08
/** A plant or antenna standing at `base` along `rise`, `height` tall and `reach` wide, crosses the line from `eye` to
 * any of `targets` (with room for the speaker's body), nearer the camera than the target, so one behind it is kept. */
function blocksSight(base: Vector3, rise: Vector3, height: number, reach: number, eye: Vector3, targets: readonly Vector3[]) {
  for (const share of [0.05, 0.3, 0.6, 0.9]) {
    sightPoint.copy(base).addScaledVector(rise, height * share)
    for (const target of targets) {
      sightLine.copy(target).sub(eye)
      const length = sightLine.length()
      const along = sightAt.copy(sightPoint).sub(eye).dot(sightLine) / (length * length)
      if (along <= 0 || (1 - along) * length < 0.03) continue
      if (sightAt.copy(eye).addScaledVector(sightLine, along).distanceTo(sightPoint) < reach + SPEAKER_BREADTH) return true
    }
  }
  return false
}

/** A figure at `base`, `reach` wide, stands on the ground between two speakers (or beside either one). */
function onStage(base: Vector3, reach: number, [from, to]: readonly [Vector3, Vector3]) {
  sightLine.copy(to).sub(from)
  const along = Math.min(1, Math.max(0, sightAt.copy(base).sub(from).dot(sightLine) / sightLine.lengthSq()))
  return sightAt.copy(from).addScaledVector(sightLine, along).distanceTo(base) < reach + SPEAKER_BREADTH + 0.04
}

function instanced(geometry: BufferGeometry, material: Material, count: number) {
  const mesh = new InstancedMesh(geometry, material, count)
  mesh.count = 0
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  return mesh
}

// Density between the samples, the way the terrain mesh reads it, so a plant sits on the drawn ground and not on a
// sample up to half a cell away. Coordinates are centered (the planet's middle is the origin).
const cell = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1)
function smoothDensity(world: PlanetWorld, x: number, y: number, z: number) {
  const gx = (x + VOXEL_WORLD_SIZE / 2) / cell, gy = (y + HALF) / cell, gz = (z + VOXEL_WORLD_SIZE / 2) / cell
  const last = tuning.grid.resolution - 2
  const ix = Math.min(last, Math.max(0, Math.floor(gx))), iy = Math.min(last, Math.max(0, Math.floor(gy))), iz = Math.min(last, Math.max(0, Math.floor(gz)))
  const fx = gx - ix, fy = gy - iy, fz = gz - iz
  const at = (dx: number, dy: number, dz: number) => world.densityAt((ix + dx) * cell - VOXEL_WORLD_SIZE / 2, (iy + dy) * cell, (iz + dz) * cell - VOXEL_WORLD_SIZE / 2)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  return lerp(
    lerp(lerp(at(0, 0, 0), at(1, 0, 0), fx), lerp(at(0, 1, 0), at(1, 1, 0), fx), fy),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), fx), lerp(at(0, 1, 1), at(1, 1, 1), fx), fy), fz)
}

// The drawn ground straight below (or above) `point`, searched near its own radius. Falls back to `point`.
function groundBelow(world: PlanetWorld, point: Vector3, out: Vector3) {
  const length = point.length()
  if (length < 1e-6) return out.copy(point)
  const dir = point.clone().divideScalar(length)
  const density = (r: number) => smoothDensity(world, dir.x * r, dir.y * r, dir.z * r)
  const step = 0.02
  for (let r = length + 0.16; r > length - 0.3; r -= step) {
    if (density(r) >= 0) continue
    let air = r + step, solid = r
    for (let i = 0; i < 6; i += 1) {
      const mid = (air + solid) / 2
      if (density(mid) < 0) solid = mid
      else air = mid
    }
    return out.copy(dir).multiplyScalar((air + solid) / 2)
  }
  return out.copy(point)
}

// Each finish is one material per sway strength. Swaying bends the plant in its own frame, more toward the top,
// with a phase from where the copy stands, on the terrain's clock (still when the player asks for reduced motion).
// SUR-14, D-087: on a see-through planet three.js draws every opaque object a second time, into a multisampled target
// for the refraction, and 400 plants made that pass many times dearer than the planet. `clear` queues the plants with the
// transparent objects instead, which that pass skips; at full opacity and writing depth they look the same, except that
// plants on the far side no longer show through the ice.
function plantMaterial(finish: Finish, sway: number, env: Texture, clear: boolean) {
  const look = vegetationFinishes[finish]
  const base = {
    color: '#ffffff', vertexColors: true, roughness: look.roughness, metalness: look.metalness ?? 0, flatShading: look.flat ?? false,
    emissive: look.emissive ?? '#000000', emissiveIntensity: look.emissiveIntensity ?? 0,
    transparent: clear || (look.opacity ?? 1) < 1, opacity: look.opacity ?? 1,
  }
  const material = look.clearcoat || look.sheen || look.iridescence
    ? new MeshPhysicalMaterial({ ...base, clearcoat: look.clearcoat ?? 0, clearcoatRoughness: look.clearcoatRoughness ?? 0,
      sheen: look.sheen ?? 0, sheenRoughness: look.sheenRoughness ?? 1, sheenColor: look.sheenColor ?? '#000000',
      iridescence: look.iridescence ? 1 : 0, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 900] })
    : new MeshStandardMaterial(base)
  if (look.metalness || look.clearcoat) {
    material.envMap = env
    material.envMapIntensity = look.metalness ? 1 : 0.6
  }
  if (sway > 0) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSwayTime = terrainTime
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uSwayTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float swayPhase = dot(instanceMatrix[3].xyz, vec3(3.1, 2.3, 1.7));
          #else
            float swayPhase = 0.0;
          #endif
          float swayBend = ${sway.toFixed(4)} * transformed.y * clamp(transformed.y / 0.04, 0.0, 1.0);
          transformed.x += sin(uSwayTime * 1.3 + swayPhase) * swayBend;
          transformed.z += sin(uSwayTime * 0.9 + swayPhase * 1.7) * swayBend * 0.6;`)
    }
    material.customProgramCacheKey = () => `plant-sway-${sway}`
  }
  return material
}

/** Where a plant stands on the drawn ground; `fresh` is false until it is refitted after the ground changed. */
interface Seat { at: Vector3; fresh: boolean }
interface Apron { stage: number; geometry: BufferGeometry; fresh: boolean }

// AUT-15/16: plants and antennas, visible in both modes because they are part of the planet, not of the robot.
// While `clearSight` gives points to keep in view (the two speakers of a conversation, head and feet) and the two
// speakers' feet, any plant or antenna between the camera and those points, or standing between the speakers, is left
// out until it no longer is.
export function StructuresView({ store, world, clearSight, plantDensity = 1 }: {
  store: ReturnType<typeof createRunStore>; world: PlanetWorld
  plantDensity?: number
  clearSight?: () => { points: Vec3[]; speakers: [Vec3, Vec3] | null } | null
}) {
  const gl = useThree((state) => state.gl)
  const seed = useMemo(() => store.getState().seed, [store])
  const surface = planetConfig(seed).surface
  const parts = useMemo(() => {
    const env = surfaceEnvironment(gl)
    const materials = new Map<string, Material>()
    const materialFor = (finish: Finish, sway: number) => {
      const key = `${finish}:${sway}`
      if (!materials.has(key)) materials.set(key, plantMaterial(finish, sway, env, 'transmission' in surfaces[surface].look))
      return materials.get(key)!
    }
    // Only this planet's three plants are built: [kind][variant][stage] → one instanced mesh per finish.
    const plants = new Map<VegetationKind, InstancedMesh[][][]>()
    for (const kind of surfaceVegetation[surface]) {
      plants.set(kind, Array.from({ length: VARIANTS }, (_, variant) => stageGrowth.map((growth) => {
        const template = vegetationGeometries(kind, `plant-${variant}`, growth)
        const painted = paintedGeometries(template)
        template.forEach(({ geometry }) => geometry.dispose())
        return painted.map(({ finish, geometry }) => {
          const mesh = instanced(geometry, materialFor(finish, vegetation[kind].sway), MAX_PLANTS)
          // See-through parts are drawn after every solid-looking plant, so nothing behind them is lost to the depth test.
          if ((vegetationFinishes[finish].opacity ?? 1) < 1) mesh.renderOrder = 1
          return mesh
        })
      })))
    }
    const dish = new MeshStandardMaterial({ color: palette.antenna.dish, roughness: 0.5, side: DoubleSide })
    const lamp = new MeshStandardMaterial({ color: palette.antenna.lamp, emissive: palette.antenna.lamp, emissiveIntensity: 1 })
    const antenna = Object.entries(antennaGeometries()).map(([part, geometry]) => instanced(geometry,
      part === 'dish' ? dish : part === 'lamp' ? lamp : modelMaterial(antennaColors[part as AntennaPart]), MAX_ANTENNAS))
    // D-087: the thin snow apron under penitentes, draped over the drawn ground; every apron is in one mesh.
    // Its vertex alpha fades it out toward the rim, so neighbouring aprons blend instead of stacking as hard ellipses.
    const snow = new MeshStandardMaterial({ color: palette.vegetation.ice.snow, emissive: palette.vegetation.ice.snowGlow, emissiveIntensity: 0.15,
      roughness: 0.18, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })
    const apron = new Mesh(new BufferGeometry(), snow)
    apron.renderOrder = 2
    apron.frustumCulled = false
    apron.raycast = () => {}
    const instancedMeshes = [...[...plants.values()].flat(3), ...antenna]
    return { plants, antenna, lamp, dish, snow, apron, materials, instancedMeshes }
  }, [gl, surface])
  useEffect(() => () => {
    parts.instancedMeshes.forEach((mesh) => mesh.geometry.dispose())
    parts.materials.forEach((material) => material.dispose())
    parts.apron.geometry.dispose()
    parts.snow.dispose()
    parts.lamp.dispose()
    parts.dish.dispose()
  }, [parts])

  const drawn = useRef<{ structures: Structure[] | null; stages: number; edits: number; hidden: string }>({ structures: null, stages: -1, edits: -1, hidden: '' })
  const seats = useRef(new Map<string, Seat>())
  const aprons = useRef(new Map<string, Apron>())
  const sizes = useMemo(() => {
    const plants = new Map<string, { height: number; reach: number }>()
    return {
      antenna: bulk(parts.antenna),
      plant: (kind: VegetationKind, variant: number, stage: number) => {
        const key = `${kind}:${variant}:${stage}`
        if (!plants.has(key)) plants.set(key, bulk(parts.plants.get(kind)?.[variant][stage] ?? []))
        return plants.get(key)!
      },
    }
  }, [parts])
  const rise = useMemo(() => new Vector3(), [])

  useFrame(({ clock, camera }) => {
    parts.lamp.emissiveIntensity = Math.floor(clock.elapsedTime * 1.5) % 2 ? 1.4 : 0.1
    const { structures, simTick } = store.getState()
    // Stages only rise, so an unchanged sum means nothing grew and the matrices are still right.
    const stages = structures.reduce((sum, structure) => sum + (structure.kind === 'plant' ? plantStage(structure, simTick) : 0), 0)
    // The ground moved: every seat and apron is refitted, a few per frame, until all are fresh again.
    const moved = drawn.current.edits !== world.edits
    if (moved) {
      seats.current.forEach((seat) => { seat.fresh = false })
      aprons.current.forEach((apron) => { apron.fresh = false })
    }
    const stale = moved || [...seats.current.values()].some((seat) => !seat.fresh) || [...aprons.current.values()].some((apron) => !apron.fresh)
    // What stands between the camera and the points to keep in view.
    const sight = clearSight?.()
    const targets = sight?.points.map(point => new Vector3(...point))
    const speakers = sight?.speakers ? sight.speakers.map(point => new Vector3(...point)) as [Vector3, Vector3] : null
    const hide = new Set<string>()
    if (targets?.length) for (const structure of structures) {
      rise.set(...structure.normal)
      let base: Vector3, height: number, reach: number
      if (structure.kind === 'plant') {
        const seat = seats.current.get(structure.id)
        if (!seat) continue
        const kind = plantKind(seed, structure.id)
        const size = sizes.plant(kind, hashSeed(structure.id) % VARIANTS, plantStage(structure, simTick))
        const scale = vegetation[kind].size * tuning.structures.plantScale
        base = seat.at; height = size.height * scale; reach = size.reach * scale
      } else if (structure.kind === 'antenna') {
        base = new Vector3(...structure.position); height = sizes.antenna.height; reach = sizes.antenna.reach
      } else continue
      if ((speakers && onStage(base, reach, speakers)) || blocksSight(base, rise, height, reach, camera.position, targets)) hide.add(structure.id)
    }
    const hidden = [...hide].join()
    if (drawn.current.structures === structures && drawn.current.stages === stages && drawn.current.hidden === hidden && !stale) return
    drawn.current = { structures, stages, edits: world.edits, hidden }

    const counts = new Map<InstancedMesh, number>()
    const place = (mesh: InstancedMesh) => {
      const index = counts.get(mesh) ?? 0
      mesh.setMatrixAt(index, scratch.matrix)
      counts.set(mesh, index + 1)
    }
    const living = new Set<string>()
    let plantCount = 0
    let antennaCount = 0
    let seatBudget = REFIT_SEATS
    let apronBudget = REFIT_APRONS
    let apronsChanged = false
    for (const structure of structures) {
      if (structure.kind === 'plant' && (hashSeed(structure.id) % 1000) / 1000 >= plantDensity) continue
      normal.set(...structure.normal)
      turn.setFromUnitVectors(up, normal)
      if (structure.kind === 'plant' && plantCount < MAX_PLANTS) {
        living.add(structure.id)
        const kind = plantKind(seed, structure.id)
        const profile: VegetationProfile = vegetation[kind]
        const stage = plantStage(structure, simTick)
        let seat = seats.current.get(structure.id)
        if (!seat) {
          seat = { at: groundBelow(world, new Vector3(...structure.position), new Vector3()), fresh: true }
          seats.current.set(structure.id, seat)
        } else if (!seat.fresh && seatBudget > 0) {
          groundBelow(world, new Vector3(...structure.position), seat.at)
          seat.fresh = true
          seatBudget -= 1
        }
        if (hide.has(structure.id)) continue
        if (profile.sunward) {
          // Turn about the normal until local +Z lies along the sun's direction across the ground.
          localX.set(1, 0, 0).applyQuaternion(turn)
          localZ.set(0, 0, 1).applyQuaternion(turn)
          along.copy(sun).addScaledVector(normal, -sun.dot(normal))
          spin.setFromAxisAngle(up, along.lengthSq() < 1e-8 ? 0 : Math.atan2(along.dot(localX), along.dot(localZ)))
        } else spin.setFromAxisAngle(up, (hashSeed(structure.id) % 628) / 100)
        const size = profile.size * tuning.structures.plantScale
        scratch.quaternion.copy(turn).multiply(spin)
        scratch.position.copy(seat.at).addScaledVector(normal, -SINK)
        scratch.scale.setScalar(size)
        scratch.updateMatrix()
        parts.plants.get(kind)?.[hashSeed(structure.id) % VARIANTS][stage].forEach(place)
        if (kind === 'penitente') {
          const apron = aprons.current.get(structure.id)
          const refitting = apron && !apron.fresh && apron.stage === stage
          if (!apron || apron.stage !== stage || (refitting && apronBudget > 0)) {
            apron?.geometry.dispose()
            aprons.current.set(structure.id, { stage, fresh: true, geometry: snowApron(world, scratch.position, scratch.quaternion, size, stageGrowth[stage]) })
            if (refitting) apronBudget -= 1
            apronsChanged = true
          }
        }
        plantCount += 1
      } else if (structure.kind === 'antenna' && antennaCount < MAX_ANTENNAS) {
        if (hide.has(structure.id)) continue
        spin.setFromAxisAngle(up, (hashSeed(structure.id) % 628) / 100)
        scratch.quaternion.copy(turn).multiply(spin)
        scratch.position.set(...structure.position).addScaledVector(normal, -0.01)
        scratch.scale.setScalar(1)
        scratch.updateMatrix()
        parts.antenna.forEach(place)
        antennaCount += 1
      }
    }
    for (const id of [...seats.current.keys()]) if (!living.has(id)) seats.current.delete(id)
    for (const [id, apron] of [...aprons.current]) {
      if (living.has(id)) continue
      apron.geometry.dispose()
      aprons.current.delete(id)
      apronsChanged = true
    }
    if (apronsChanged) {
      const pieces = [...aprons.current.values()].map(({ geometry }) => geometry)
      parts.apron.geometry.dispose()
      parts.apron.geometry = pieces.length ? mergeGeometries(pieces) : new BufferGeometry()
      parts.apron.visible = pieces.length > 0
    }
    for (const mesh of parts.instancedMeshes) {
      mesh.count = counts.get(mesh) ?? 0
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return <>
    {parts.instancedMeshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
    <primitive object={parts.apron} />
  </>
}

// The preview's snow apron: an elliptical grid round a stand of penitentes, wider across the sun's path than along it,
// with every vertex dropped onto the drawn ground and lifted a little, most in the middle, and clearer toward the rim.
function hash3(x: number, y: number, z: number) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
function snowApron(world: PlanetWorld, position: Vector3, quaternion: Quaternion, size: number, growth: number) {
  const { across, along: lengthwise } = penitenteApron(growth)
  const positions = new Float32Array((APRON_RINGS + 1) * APRON_SEGMENTS * 3)
  const colors = new Float32Array((APRON_RINGS + 1) * APRON_SEGMENTS * 4)
  const local = new Vector3(), ground = new Vector3()
  for (let ring = 0; ring <= APRON_RINGS; ring += 1) for (let s = 0; s < APRON_SEGMENTS; s += 1) {
    const k = ring / APRON_RINGS, a = (s / APRON_SEGMENTS) * Math.PI * 2
    const wobble = 1 + (hash3(s, ring, 3) - 0.5) * 0.25 * k
    local.set(Math.cos(a) * across * k * wobble, 0, Math.sin(a) * lengthwise * k * wobble).multiplyScalar(size).applyQuaternion(quaternion).add(position)
    groundBelow(world, local, ground)
    const lift = (0.0028 + 0.0035 * (1 - k * k)) * size
    ground.addScaledVector(ground.clone().normalize(), lift)
    positions.set([ground.x, ground.y, ground.z], (ring * APRON_SEGMENTS + s) * 3)
    colors.set([1, 1, 1, 1 - k * k], (ring * APRON_SEGMENTS + s) * 4)
  }
  const index: number[] = []
  for (let ring = 0; ring < APRON_RINGS; ring += 1) for (let s = 0; s < APRON_SEGMENTS; s += 1) {
    const a = ring * APRON_SEGMENTS + s, b = ring * APRON_SEGMENTS + ((s + 1) % APRON_SEGMENTS), c = a + APRON_SEGMENTS, d = b + APRON_SEGMENTS
    index.push(a, b, c, b, d, c)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 4))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
