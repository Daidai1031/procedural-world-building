import { Box3, CircleGeometry, type Camera, Color, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, Object3D, Quaternion,
  MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry, type Material, type Texture } from 'three'
import { baseLook, createClayModel } from './clayModels'
import { createResidentKit, type ResidentPose } from './residents'
import { createRobot } from './robots'
import { createDrifter } from './drifter'
import { defaultAppearance, type Appearance } from '../../content/contractor'

export const openingResidents = ['sentinel', 'facet', 'cairn'] as const
export const openingRobots = ['miner', 'gardener', 'builder'] as const
const walking: ResidentPose = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 1 }
const standing: ResidentPose = { ...walking, walk: 0 }
export const openingPlanetRadius = 12
export const openingHeroHeight = 3.52
/** How far toward straight up each performer stands, from 0 (square to the rock) to 1 (vertical on screen). */
export const openingUpright = 0.65
const planetSpeed = 0.8
const R = openingPlanetRadius
const groundY = (x: number, z: number) => Math.sqrt(R ** 2 - x * x - z * z) - R

// The party heads toward the viewer and a little to the left. Everyone faces that way; the rock rolls the other way.
export const openingPathYaw = -0.5
export const openingFollowYaw = -0.5
export const openingLeaderYaw = -0.5
/** Away from where the party is heading: the followers stand this way from the Drifter and the rock rolls this way. */
const behind = new Vector3(-Math.sin(openingPathYaw), 0, -Math.cos(openingPathYaw))
/** The rock turns about this horizontal axis, so each walker sweeps one lane of it at a fixed sideways offset. */
export const openingRollAxis = new Vector3(0, 1, 0).cross(behind).normalize()
const aside = openingRollAxis.clone().negate() // across the path, to the party's right (screen right)
const station = (back: number, side: number) => [behind.x * back + aside.x * side, behind.z * back + aside.z * side] as const

/**
 * Where each performer stands (world x, z; the planet's top is the origin), as distance behind the top along the path
 * and sideways to the right. A loose wedge: the Drifter leads in front, right of the planet's top; the residents follow
 * to his left and behind, down the left slope; the robots work further back on the far arc to his right.
 * The layout was solved against the title camera so the cast lands where the concept image puts it.
 */
export const openingStations = {
  drifter: station(-1.2, -0.9),
  facet: station(1.77, -6.15), cairn: station(1.11, -4.02), sentinel: station(2.09, -7.86),
  miner: station(5.66, -0.59), gardener: station(3.66, 1.7), builder: station(1.29, 3.4),
}

/**
 * The opening sequence, in seconds from the moment the title mounts. The Drifter first floats alone, centered and filling
 * the screen (`hold`); then the camera pulls back as he drifts down, the planet rises into view and he lands (`land`);
 * the residents and then the robots pop in behind him one by one; only then do the title and Start appear (`ui`).
 */
export const openingIntro = { hold: 1.6, land: 3.5, followFrom: 3.8, gap: 0.28, pop: 0.5, ui: 5.3 }
/** The order the followers arrive: the nearest on his left, then the right-hand robot, so the line fills in behind him. */
export const openingArrival = ['cairn', 'facet', 'sentinel', 'builder', 'miner', 'gardener'] as const
const easeOutBack = (u: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2 }
/** How big a follower is at `time`: 0 before its turn, a springy pop to 1, then 1. */
export function openingFollowScale(name: string, time: number) {
  const slot = (openingArrival as readonly string[]).indexOf(name)
  if (slot < 0) return 1
  return Math.max(0, easeOutBack(Math.min(1, Math.max(0, (time - openingIntro.followFrom - slot * openingIntro.gap) / openingIntro.pop))))
}
/** Height he floats at before coming down; far enough that the planet is out of the close-up. */
const DRIFT_HEIGHT = 8
/**
 * The Drifter's float: `base` is the smooth height above the ground (the camera follows it), `bob` the gentle up and down
 * on top, `side` a drift to his right, `lean` a tilt, and `squashY`/`squashXZ` the squash as he lands.
 */
export function openingDrift(time: number) {
  const { hold, land } = openingIntro
  const u = Math.min(1, Math.max(0, (time - hold) / (land - hold))), rest = 1 - u
  const eased = u * u * (3 - 2 * u)
  const dt = time - land
  const squash = dt > 0 && dt < 1 ? -0.07 * Math.exp(-dt * 7) * Math.cos(dt * 15) : 0
  const base = time >= land ? 0 : DRIFT_HEIGHT * (1 - eased)
  const bob = time >= land ? 0 : 0.22 * Math.sin(time * 3.1) * Math.min(1, rest * 1.5)
  return {
    base, bob, height: Math.max(0, base + bob),
    side: time >= land ? 0 : 0.35 * Math.sin(time * 1.7) * Math.min(1, rest * 1.5),
    lean: time >= land ? 0 : 0.2 * Math.sin(time * 1.3 + 0.5) * Math.min(1, rest * 1.5),
    airborne: time < land,
    squashY: 1 + squash, squashXZ: 1 - squash * 0.5,
  }
}

/** The one lane, between the Drifter and the residents, where craters roll past. No foot ever enters it. */
export const openingCraterLane = { side: -2.5, halfWidth: 0.95 }
// Craters by angle around the roll axis at t = 0. The first is in the foreground, ahead and left of the Drifter;
// the rest roll in from below the frame and pass back between him and the residents.
const craterSpecs = [
  { angle: -0.29, radius: 0.58, depth: 0.24 },
  { angle: -0.9, radius: 0.5, depth: 0.18 },
  { angle: -1.6, radius: 0.56, depth: 0.22 },
  { angle: 2.6, radius: 0.55, depth: 0.2 },
  { angle: 1.3, radius: 0.45, depth: 0.16 },
].map(spec => ({ ...spec, side: openingCraterLane.side }))
const up = new Vector3(0, 1, 0)
const craters = craterSpecs.map(({ angle, side, radius, depth }) => {
  const ring = Math.sqrt(R * R - side * side)
  const center = up.clone().multiplyScalar(ring * Math.cos(angle)).addScaledVector(behind, ring * Math.sin(angle)).addScaledVector(aside, side)
  return { center: center.normalize(), radius, depth }
})

/** Radial offset of the rock surface along a planet-local unit direction: grain, swell, then craters. */
export function openingRelief(x: number, y: number, z: number) {
  const grain = Math.sin(x * 31 + y * 23) * Math.cos(z * 27 - x * 13)
  let relief = grain * 0.035 + Math.sin(z * 9 + y * 6) * 0.025
  for (const { center, radius, depth } of craters) {
    const dot = x * center.x + y * center.y + z * center.z
    if (dot < 0.97) continue
    const s = R * Math.acos(Math.min(1, dot)) / radius
    if (s < 1) relief -= depth * (1 - s * s)
    relief += depth * 0.24 * Math.exp(-(((s - 1) / 0.32) ** 2))
  }
  return relief
}

export function createOpeningParade(environment: Texture | null = null, appearance: Appearance = defaultAppearance) {
  const object = new Group()
  const context = new Group()
  object.add(context)
  const kit = createResidentKit(environment)
  const ownMaterials = new Set<Material>()
  const ownGeometry = new Set<BufferGeometry>()
  const ink = (color: string, opacity = 1) => {
    const material = new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
    ownMaterials.add(material)
    return material
  }
  // A small warm-dark pool right under each foot; the sun's long shadow does the rest.
  const shade = ink('#5c4b3d', 0.16)
  const circle = new CircleGeometry(0.62, 24)
  // Detail 48 keeps facets visible (~0.26 units) while a crater still spans about ten of them.
  const planetGeometry = new IcosahedronGeometry(R, 48)
  for (const geometry of [circle, planetGeometry]) ownGeometry.add(geometry)
  const vertices = planetGeometry.getAttribute('position')
  const colors: number[] = []
  // Low-saturation greige; the warmth on screen comes from the key light, not the rock.
  const normal = new Vector3(), low = new Color('#a69f97'), high = new Color('#d9d1c8'), pit = new Color('#b8afa6'), color = new Color()
  const dents = new Float32Array(vertices.count)
  for (let i = 0; i < vertices.count; i++) {
    normal.fromBufferAttribute(vertices, i).normalize()
    const grain = Math.sin(normal.x * 31 + normal.y * 23) * Math.cos(normal.z * 27 - normal.x * 13)
    const relief = openingRelief(normal.x, normal.y, normal.z)
    vertices.setXYZ(i, normal.x * (R + relief), normal.y * (R + relief), normal.z * (R + relief))
    color.lerpColors(low, high, 0.7 + grain * 0.12)
    const dent = relief - (grain * 0.035 + Math.sin(normal.z * 9 + normal.y * 6) * 0.025)
    dents[i] = dent
    if (dent < 0) color.lerp(pit, Math.min(1, -dent / 0.3))
    colors.push(color.r, color.g, color.b)
  }
  planetGeometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  // The rock keeps its flat facets; crater walls blend to smooth normals so a bowl reads as a bowl.
  planetGeometry.computeVertexNormals()
  const normals = planetGeometry.getAttribute('normal')
  const shared = new Map<string, Vector3>()
  const keyOf = (i: number) => `${Math.round(vertices.getX(i) * 1e3)},${Math.round(vertices.getY(i) * 1e3)},${Math.round(vertices.getZ(i) * 1e3)}`
  for (let i = 0; i < vertices.count; i++) {
    if (dents[i] === 0) continue
    const key = keyOf(i)
    const sum = shared.get(key) ?? shared.set(key, new Vector3()).get(key)!
    sum.add(normal.fromBufferAttribute(normals, i))
  }
  for (let i = 0; i < vertices.count; i++) {
    if (dents[i] === 0) continue
    const weight = Math.min(1, Math.abs(dents[i]) / 0.02)
    normal.fromBufferAttribute(normals, i).lerp(shared.get(keyOf(i))!.clone().normalize(), weight).normalize()
    normals.setXYZ(i, normal.x, normal.y, normal.z)
  }
  const surface = new MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  ownMaterials.add(surface)
  const planet = new Group()
  planet.name = 'rolling-rock-planet'
  planet.position.y = -R
  const terrain = new Mesh(planetGeometry, surface)
  terrain.name = 'rock-surface'
  terrain.receiveShadow = true
  planet.add(terrain)
  context.add(planet)

  // Residents face local +Z; the nut's own rolling gait turns its jump group by -90 degrees.
  const residentYaw = (kind: typeof openingResidents[number], still: boolean) =>
    openingFollowYaw + (kind === 'sentinel' && !still ? Math.PI / 2 : 0)
  // Robot lamps face local +X. The right-most robot turns about 0.5 rad further left, toward the Drifter.
  const robotYaw = (role: typeof openingRobots[number]) => openingFollowYaw - Math.PI / 2 - (role === 'builder' ? 0.5 : 0)
  const residents = openingResidents.map((kind) => {
    const model = createClayModel(kind, 0, kit, baseLook)
    model.update(kind === 'cairn' ? standing : walking, 0, 10, 1)
    const bounds = new Box3().setFromObject(model.object)
    const scale = (kind === 'cairn' ? 1.485 : kind === 'sentinel' ? 1.4 : 1.3) / (bounds.max.y - bounds.min.y)
    model.object.scale.setScalar(scale)
    const node = new Group()
    node.name = kind
    const [x, z] = openingStations[kind]
    node.position.set(x, groundY(x, z), z)
    node.rotation.y = residentYaw(kind, false)
    node.add(model.object)
    context.add(node)
    return { kind, model, node }
  })
  const robots = openingRobots.map((role) => {
    const model = createRobot[role]()
    model.setState(role === 'gardener' ? 'plant' : 'work')
    const clones = new Map<Material, Material>()
    // Body finishes are shared in the game. The title's fade owns its copies; the robot owns its lamp.
    model.object.traverse(child => {
      if (!(child instanceof Mesh) || !(child.material instanceof MeshStandardMaterial)) return
      if (child.material.emissive.getHex() !== 0) return
      let material = clones.get(child.material)
      if (!material) { material = child.material.clone(); clones.set(child.material, material); ownMaterials.add(material) }
      child.material = material
    })
    const bounds = new Box3().setFromObject(model.object)
    const scale = (role === 'gardener' ? 1.4 : role === 'builder' ? 1.35 : 1.3) / (bounds.max.y - bounds.min.y)
    model.object.scale.setScalar(scale)
    const node = new Group()
    node.name = role
    const [x, z] = openingStations[role]
    node.position.set(x, groundY(x, z), z)
    node.rotation.y = robotYaw(role)
    node.add(model.object)
    context.add(node)
    return { role, model, node }
  })
  const heroModel = createDrifter(appearance)
  heroModel.object.scale.setScalar(openingHeroHeight / heroModel.height)
  heroModel.play('walk', 0)
  const heroNode = new Group()
  heroNode.name = 'drifter'
  const [heroX, heroZ] = openingStations.drifter
  heroNode.position.set(heroX, groundY(heroX, heroZ), heroZ)
  heroNode.rotation.y = openingLeaderYaw
  heroNode.add(heroModel.object)
  object.add(heroNode)
  let introTime = Infinity
  const heroGrounded = new Vector3(), heroGroundedQ = new Quaternion(), lean = new Quaternion(), zAxis = new Vector3(0, 0, 1)
  const hero = { model: heroModel, node: heroNode, at: heroNode.position.clone(), scale: heroModel.object.scale.x, yaw: openingLeaderYaw, groundedRotation: heroNode.quaternion.clone() }
  const actors = [...residents.map(r => r.node), heroNode, ...robots.map(r => r.node)]
  for (const actor of actors) actor.traverse(child => { if (child instanceof Mesh) { child.castShadow = true; child.receiveShadow = true } })
  const forward = new Vector3(0, 0, 1)
  const heading = new Quaternion(), aligned = new Quaternion()
  const stand = new Vector3()
  const vertex = new Vector3(), groundPoint = new Vector3(), groundNormal = new Vector3()
  // Height of the rolling rock under world (x, z), read from the same relief the mesh was built from.
  // Facets are ~0.5 units, so the flat triangles stay within a few thousandths of this surface.
  const toPlanet = new Quaternion(), probe = new Vector3()
  const surfaceY = (x: number, z: number) => {
    let radius = R
    for (let pass = 0; pass < 3; pass++) {
      probe.set(x, Math.sqrt(Math.max(0, radius * radius - x * x - z * z)), z).applyQuaternion(toPlanet).normalize()
      radius = R + openingRelief(probe.x, probe.y, probe.z)
    }
    return Math.sqrt(Math.max(0, radius * radius - x * x - z * z)) - R
  }
  const contacts = actors.map(actor => {
    const resident = residents.find(r => r.node === actor)
    const roots: Object3D[] = actor === heroNode ? [heroModel.joints.ankleL, heroModel.joints.ankleR]
      : resident ? resident.kind === 'sentinel' ? [resident.model.rig.spin!] : resident.model.rig.legs.map(leg => leg.children[1])
      : [actor]
    const soles = roots.map(root => {
      const meshes: Mesh[] = []
      root.traverseVisible(child => { if (child instanceof Mesh) meshes.push(child) })
      return meshes
    })
    const restSoles = resident?.kind === 'sentinel' ? resident.model.rig.legs.map(leg => [leg.children[1] as Mesh]) : soles
    const shadow = new Mesh(circle, shade)
    shadow.name = `${actor.name}-contact-shadow`
    shadow.scale.set(actor === heroNode ? 1.4 : 0.8, actor === heroNode ? 0.5 : 0.3, 1)
    // The Drifter keeps only the sun's cast shadow; a second blob under his feet doubled it.
    shadow.visible = actor !== heroNode
    context.add(shadow)
    return { actor, resident, soles, restSoles, activeSoles: soles, shadow, shadowScale: shadow.scale.clone(), x: actor.position.x, z: actor.position.z,
      held: null as { lift: number; scales: number[] } | null }
  })
  const groundCast = (still: boolean) => {
    object.updateMatrixWorld(true)
    for (const contact of contacts) {
      const { actor, resident } = contact
      const yaw = actor === heroNode ? hero.yaw : resident ? residentYaw(resident.kind, still) : robotYaw(actor.name as typeof openingRobots[number])
      if (actor !== heroNode) {
        // Followers pop in by scaling up from their feet; until their turn they are not drawn.
        const k = openingFollowScale(actor.name, introTime)
        actor.scale.setScalar(Math.max(k, 1e-4))
        // Stay drawn at a vanishing scale so shaders and buffers upload during the hold, not on the frame a follower pops in.
        actor.visible = true
        contact.shadow.visible = true
        contact.shadow.scale.copy(contact.shadowScale).multiplyScalar(Math.max(k, 1e-4))
      } else {
        actor.scale.set(1, 1, 1) // the landing squash is applied after the feet are fitted to the rock
      }
      groundPoint.set(contact.x, surfaceY(contact.x, contact.z), contact.z)
      // Stand along the planet's normal at this spot; the grain is too fine to tilt a body.
      groundNormal.set(contact.x, groundY(contact.x, contact.z) + R, contact.z).normalize()
      actor.position.copy(groundPoint)
      // The planet is small, so a full tilt would lean the far ones about 35 degrees; they only lean a part of the way.
      stand.copy(groundNormal).lerp(up, openingUpright).normalize()
      aligned.setFromUnitVectors(up, stand)
      actor.quaternion.copy(aligned).multiply(heading.setFromAxisAngle(up, yaw))
      actor.updateMatrixWorld(true)
      // Lift the body until its lowest sole vertex rests on the rock under that vertex.
      // Only vertices near the bottom of the smooth sphere estimate are checked against the real relief.
      contact.activeSoles = still ? contact.restSoles : contact.soles
      const fit = () => {
        let lift = -Infinity
        const lifts: number[] = [], lows: number[] = []
        for (const sole of contact.activeSoles) {
          let lowest = Infinity, floor = Infinity, soleLift = -Infinity
          for (const mesh of sole) {
            const positions = mesh.geometry.getAttribute('position')
            for (let i = 0; i < positions.count; i++) {
              vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
              lowest = Math.min(lowest, vertex.y - groundY(vertex.x, vertex.z))
              floor = Math.min(floor, vertex.y)
            }
          }
          for (const mesh of sole) {
            const positions = mesh.geometry.getAttribute('position')
            for (let i = 0; i < positions.count; i++) {
              vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
              if (vertex.y - groundY(vertex.x, vertex.z) > lowest + 0.15) continue
              soleLift = Math.max(soleLift, surfaceY(vertex.x, vertex.z) - vertex.y)
            }
          }
          lifts.push(soleLift); lows.push(floor)
          lift = Math.max(lift, soleLift)
        }
        return { lift, lifts, lows }
      }
      // A two-legged resident is fitted foot by foot: the body rests on the higher foot and the other leg is stretched
      // down to the rock, so neither hovers on a slope. The swing is set aside for that, then the body is settled once more.
      const legs = resident && resident.kind !== 'sentinel' ? resident.model.rig.legs : null
      // A hop or spin lifts the feet, so while one plays the fit from just before it is kept instead of chasing the feet.
      const held = legs && resident!.model.action() !== null ? contact.held : null
      if (!legs) actor.position.y += fit().lift + 0.002
      else if (held) {
        actor.position.y += held.lift + 0.002
        legs.forEach((leg, i) => { leg.scale.y = held.scales[i] })
      } else {
        const swing = legs.map(leg => leg.rotation.x)
        legs.forEach(leg => { leg.rotation.x = 0; leg.scale.y = 1 })
        actor.updateMatrixWorld(true)
        const flat = fit()
        actor.position.y += flat.lift + 0.002
        actor.updateMatrixWorld(true)
        const scales = legs.map((leg, i) => {
          const drop = leg.getWorldPosition(vertex).y - (flat.lows[i] + flat.lift + 0.002)
          return drop > 0.01 ? Math.min(1.8, Math.max(1, 1 + (flat.lift - flat.lifts[i]) / drop)) : 1
        })
        legs.forEach((leg, i) => { leg.scale.y = scales[i]; leg.rotation.x = swing[i] })
        actor.updateMatrixWorld(true)
        actor.position.y += fit().lift + 0.002
        contact.held = { lift: actor.position.y - groundPoint.y - 0.002, scales }
      }
      if (actor === heroNode) {
        // The grounded pose is what the hand-off to setup starts from; the float and lean ride on top of it.
        heroGrounded.copy(actor.position); heroGroundedQ.copy(actor.quaternion)
        const drift = openingDrift(introTime)
        actor.position.addScaledVector(groundNormal, drift.height).addScaledVector(aside, drift.side)
        actor.quaternion.multiply(lean.setFromAxisAngle(zAxis, drift.lean))
        actor.scale.set(drift.squashXZ, drift.squashY, drift.squashXZ)
      }
      actor.updateMatrixWorld(true)
      contact.shadow.position.copy(groundPoint).addScaledVector(groundNormal, 0.03)
      contact.shadow.quaternion.setFromUnitVectors(forward, groundNormal)
    }
    hero.at.copy(heroGrounded)
    hero.groundedRotation.copy(heroGroundedQ)
  }
  const fadeMaterials = new Map<Material, { opacity: number; transparent: boolean }>()
  context.traverse(child => {
    if (child instanceof Mesh) {
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      for (const material of materials) fadeMaterials.set(material, { opacity: material.opacity, transparent: material.transparent })
    }
  })
  let opacity = 1
  // Where the four eyed performers look. `point` is a screen position in -1..1 on both axes (up is +y): the mouse
  // pointer today, and a joystick later, since its two axes map straight onto this. Without one they glance on their own.
  let gazePoint: { x: number; y: number } | null = null
  let gazeCamera: Camera | null = null
  let gazeAspect = 1
  const heroEyes = heroModel.object.getObjectByName('drifter_eyes')!
  const gazers = [
    ...residents.map(({ kind, model }) => ({ name: kind, w: 0, gx: 0, gy: 0, r: model.rig.eyes[0].r, at: () => model.rig.eyes[0].g, busy: () => model.action() !== null,
      aim(x: number, y: number, w: number) {
        for (const eye of model.rig.eyes) {
          eye.pupil.position.x += (x * eye.r * 0.5 - eye.pupil.position.x) * w
          if (!model.action()) eye.pupil.position.y = y * eye.r * 0.4 * w
        }
      } })),
    { name: 'drifter', w: 0, gx: 0, gy: 0, r: 0, at: () => heroEyes, busy: () => false,
      aim(x: number, y: number, w: number) {
        heroEyes.position.x += (x * 0.06 - heroEyes.position.x) * w
        heroEyes.position.y += (y * 0.04 - heroEyes.position.y) * w
      } },
  ]
  const gazeSpot = new Vector3()
  const lookAtPoint = (delta: number) => {
    for (const gazer of gazers) {
      let tx = 0, ty = 0, on = 0
      if (gazePoint && gazeCamera) {
        gazeSpot.setFromMatrixPosition(gazer.at().matrixWorld).project(gazeCamera)
        const dx = (gazePoint.x - gazeSpot.x) * gazeAspect, dy = gazePoint.y - gazeSpot.y
        const reach = Math.sqrt(dx * dx + dy * dy + 0.12 * 0.12)
        tx = dx / reach; ty = dy / reach; on = gazer.busy() ? 0 : 1
      }
      gazer.w += (on - gazer.w) * (1 - Math.exp(-delta * 8))
      gazer.gx += (tx - gazer.gx) * (1 - Math.exp(-delta * 14)); gazer.gy += (ty - gazer.gy) * (1 - Math.exp(-delta * 14))
      if (gazer.w > 0.002) gazer.aim(gazer.gx, gazer.gy, gazer.w)
      else if (gazer.name !== 'drifter' && !gazer.busy()) gazer.aim(0, 0, 0)
    }
  }
  // Each one's own signature (the guide's): Pebble's happy hops, the bottle caps' spin and jump. Not in step with each other.
  let cueSeed = 7
  const cueRandom = () => { cueSeed = (cueSeed * 1103515245 + 12345) & 0x7fffffff; return cueSeed / 0x7fffffff }
  const signatureCues: { kind: 'facet' | 'cairn'; action: string; first: number; min: number; span: number; at: number | null }[] = [
    { kind: 'facet', action: 'happy', first: 1.5, min: 5, span: 5, at: null },
    { kind: 'cairn', action: 'excited', first: 5.5, min: 7, span: 6, at: null },
  ]
  return {
    object, context, residents, robots, actors, planet, hero, terrain, contacts, surfaceY,
    /** Seconds into the opening sequence; leave it unset (or Infinity) for the finished scene. */
    setIntro(time: number) { introTime = time },
    update(seconds: number, delta: number, still = false, walkingHero = true, onSignature?: (kind: 'facet' | 'cairn') => void) {
      const t = still ? 0 : seconds
      // The legs start swinging a moment before touchdown so the landing carries on into the walk instead of snapping to it.
      const airborne = openingDrift(introTime + 0.3).airborne
      // Once the title is up, Pebble and Caps now and then do their signature moves (never in reduced motion or the held scene).
      if (!still && walkingHero && Number.isFinite(introTime) && introTime >= openingIntro.ui) {
        for (const cue of signatureCues) {
          const { model } = residents.find(r => r.kind === cue.kind)!
          if (cue.at === null) cue.at = seconds + cue.first
          else if (seconds >= cue.at && !model.action()) {
            model.play(cue.action)
            onSignature?.(cue.kind)
            cue.at = seconds + cue.min + cueRandom() * cue.span
          }
        }
      }
      residents.forEach(({ kind, model, node }) => {
        model.update(still || kind === 'cairn' ? standing : walking, t, still ? 10 : delta, kind === 'facet' ? 1.25 : 1)
        if (kind === 'cairn') {
          model.rig.legs.forEach((leg, index) => { leg.rotation.x = still ? 0 : Math.sin(t * 7.2 + index * Math.PI) * 0.4 })
          // While its signature spin and hop plays, the action owns the body.
          if (!model.action()) {
            model.rig.act.position.y = still ? 0 : Math.abs(Math.sin(t * 7.2)) * 0.03
            model.rig.act.scale.set(1, 1, 1)
          }
        }
        node.rotation.y = residentYaw(kind, still)
      })
      robots.forEach(({ role, model }) => {
        model.update(t)
        model.object.rotation.z = role === 'miner' ? 0.16 + (still ? 0 : Math.sin(t * 9) * 0.015) : 0
      })
      planet.quaternion.setFromAxisAngle(openingRollAxis, still ? 0 : t * planetSpeed / R)
      toPlanet.copy(planet.quaternion).invert()
      heroModel.play(airborne ? 'drift' : still || !walkingHero ? 'idle' : 'walk', still ? 0 : 0.5)
      heroModel.update(still ? 0 : delta, { speed: walkingHero && !still && !airborne ? 1.15 : 0 })
      heroModel.flutter(still ? 0 : delta, airborne ? 0.4 : walkingHero && !still ? 0.65 : 0)
      if (!still) lookAtPoint(delta)
      groundCast(still)
    },
    /** Where the eyes look: a screen position (-1..1, up is +y) seen through `camera`, or null to let them glance about. */
    setGaze(point: { x: number; y: number } | null, camera: Camera, aspect: number) { gazePoint = point; gazeCamera = camera; gazeAspect = aspect },
    fade(alpha: number) {
      if (opacity === alpha) return
      opacity = alpha
      fadeMaterials.forEach((base, material) => {
        const transparent = alpha < 1 || base.transparent
        if (material.transparent !== transparent) { material.transparent = transparent; material.needsUpdate = true }
        material.opacity = base.opacity * alpha
      })
    },
    dispose() {
      for (const resident of residents) resident.model.dispose()
      for (const robot of robots) robot.model.dispose()
      heroModel.dispose()
      kit.dispose()
      ownGeometry.forEach(geometry => geometry.dispose())
      ownMaterials.forEach(material => material.dispose())
      object.removeFromParent()
    },
  }
}
