// Renders the five "Making Tiny Dent" cover images from the game's own models, on a transparent background
// so each subject sits straight on the page. Run through deployment/render-posters.mjs: ?card=<id> draws one cover.
import * as T from 'three'
import { createResidentKit } from '../../../tiny-dent/src/render/models/residents'
import { createClayModel, baseLook } from '../../../tiny-dent/src/render/models/clayModels'
import { clayEnvironment } from '../../../tiny-dent/src/render/models/clayResidents'
import { clayKinds } from '../../../tiny-dent/src/content/residentGuide'
import { createDrifter, drifterPose } from '../../../tiny-dent/src/render/models/drifter'
import { createRobot } from '../../../tiny-dent/src/render/models/robots'
import { surfaceVegetation, stageGrowth } from '../../../tiny-dent/src/content/vegetation'
import { vegetationFinishes, vegetationGeometries } from '../../../tiny-dent/src/render/models/vegetation'
import { createTerrainMaterial, furShells } from '../../../tiny-dent/src/render/terrainMaterial'

const SIZE = 1000
const weekly = import.meta.glob('../../../docs/media/weekly/week14_*.jpg', { eager: true, query: '?url', import: 'default' })
const card = document.querySelector('#card')
const id = new URLSearchParams(location.search).get('card')
const up = new T.Vector3(0, 1, 0)

function renderer() {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  r.setPixelRatio(1)
  r.setSize(SIZE, SIZE, false)
  r.setClearColor(0x000000, 0)
  card.append(r.domElement)
  const scene = new T.Scene()
  const env = clayEnvironment(r)
  scene.environment = env
  scene.environmentIntensity = 0.42
  const key = new T.DirectionalLight('#fff4e0', 2.6)
  key.position.set(-2, 4, 5)
  scene.add(key, new T.HemisphereLight('#fffaf0', '#5a574f', 1.6))
  return { r, scene, env }
}

function camera(fov, position, target = [0, 0, 0]) {
  const cam = new T.PerspectiveCamera(fov, 1, 0.01, 200)
  cam.position.set(...position)
  cam.lookAt(...target)
  return cam
}

/** A whole little planet in the game's terrain shader, with fur shells on fur. */
function planet(surface, radius, env) {
  const group = new T.Group()
  const geometry = new T.SphereGeometry(radius, 128, 96)
  geometry.setAttribute('aEdit', new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3))
  const material = shell => createTerrainMaterial([], radius - 0.14, surface, { env, opaque: true, shell })
  group.add(new T.Mesh(geometry, material(false)))
  if (surface === 'fur') group.add(new T.InstancedMesh(geometry, material(true), furShells.value))
  return group
}

/** Unit normal from a longitude (radians, 0 faces the camera) and a latitude (radians, + is up). */
function dir(lon, lat) {
  return new T.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat))
}

/** A point on the planet's outline as the camera sees it: `a` radians from the top, tipped `t` towards the camera. */
function rim(a, t = 0.25) {
  return new T.Vector3(Math.sin(a), Math.cos(a), t).normalize()
}

/** Stands `object` on the planet at `normal`, turned by `spin` about its own up axis. */
function standOn(world, radius, object, normal, spin = 0, lift = 0) {
  const holder = new T.Group()
  holder.position.copy(normal).multiplyScalar(radius - 0.01 + lift)
  holder.quaternion.setFromUnitVectors(up, normal)
  object.rotation.y += spin
  holder.add(object)
  world.add(holder)
  return holder
}

/** Scales `object` so its height is `height`, with its feet at y = 0. */
function fit(object, height) {
  const box = new T.Box3().setFromObject(object, true)
  object.scale.multiplyScalar(height / box.getSize(new T.Vector3()).y)
  object.position.y -= new T.Box3().setFromObject(object, true).min.y
  return object
}

const plantScale = new Map()
function plant(kind, height, growth = stageGrowth[2]) {
  const stem = new T.Group()
  for (const { geometry, color, finish } of vegetationGeometries(kind, 'dent-' + kind, growth)) {
    const { flat, iridescence, ...props } = vegetationFinishes[finish]
    stem.add(new T.Mesh(geometry, new T.MeshPhysicalMaterial({ color, ...props, transparent: props.opacity < 1,
      flatShading: !!flat, iridescence: Number(!!iridescence), side: T.DoubleSide })))
  }
  if (!plantScale.has(kind)) {
    const box = new T.Box3().setFromObject(stem)
    const size = box.getSize(new T.Vector3())
    plantScale.set(kind, 1 / Math.max(size.x, size.y, size.z))
  }
  stem.scale.setScalar(plantScale.get(kind) * height)
  return stem
}

/** Fills the planet with its own plants: every species, mature and young, kept clear of `keepOut` normals. */
function garden(world, radius, surface, { count = 46, height = 0.42, keepOut = [], clear = 0.42, seed = 1 } = {}) {
  const kinds = surfaceVegetation[surface]
  const n = count * 3
  let placed = 0
  for (let i = 0; i < n && placed < count; i++) {
    const normal = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (i + 0.5) / n), i * 2.39996 + seed)
    if (i % 3 !== Math.floor(seed) % 3) continue
    if (keepOut.some(k => k.angleTo(normal) < clear)) continue
    const kind = kinds[placed % kinds.length]
    const h = height * (0.75 + ((placed * 7) % 5) * 0.1)
    standOn(world, radius, plant(kind, h, stageGrowth[placed % 5 === 4 ? 1 : 2]), normal, placed * 1.7)
    placed++
  }
}

// ─── the five covers ───
const covers = {
  residents() {
    const { r, scene, env } = renderer()
    const R = 2
    const world = planet('rock', R, env)
    const kit = createResidentKit(env)
    const rest = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
    const spots = [[-1.2, 0.85], [-0.6, 1.0], [0, 1.15], [0.6, 1.0], [1.2, 0.85]]
    const keepOut = []
    clayKinds.forEach((kind, i) => {
      const model = createClayModel(kind, 1380 + i * 7, kit, baseLook)
      model.update(rest, 0.6 + i * 0.37, 0.016, 1)
      const [a, h] = spots[i]
      const normal = rim(a, 0.3)
      keepOut.push(normal)
      standOn(world, R, fit(model.object, h), normal, -a * 0.5)
    })
    garden(world, R, 'rock', { count: 46, height: 0.62, keepOut, clear: 0.3 })
    scene.add(world)
    r.render(scene, camera(30, [0, 0.9, 12.4], [0, 0.45, 0]))
  },

  drifter() {
    const { r, scene, env } = renderer()
    const R = 1.55
    const world = planet('rock', R, env)
    const top = rim(-0.12, 0.2)
    const model = createDrifter()
    model.apply(drifterPose('wave', 0.45, 1))
    standOn(world, R, fit(model.object, 1.9), top, -0.25)
    const kit = createResidentKit(env)
    const friend = createClayModel('facet', 1380, kit, baseLook)
    friend.update({ tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }, 0.6, 0.016, 1)
    const side = rim(0.75, 0.3)
    standOn(world, R, fit(friend.object, 0.6), side, -0.9)
    garden(world, R, 'rock', { count: 34, height: 0.55, keepOut: [top, side], clear: 0.36, seed: 3 })
    scene.add(world)
    r.render(scene, camera(30, [0, 0.8, 12.4], [0, 0.95, 0]))
  },

  robots() {
    const { r, scene, env } = renderer()
    const R = 1.5
    const world = planet('metal', R, env)
    const crew = [['miner', -1.25, 1.05], ['builder', -0.42, 1.0], ['gardener', 0.42, 1.05], ['rigger', 1.25, 1.05]]
    const keepOut = []
    for (const [role, a, h] of crew) {
      const model = createRobot[role]()
      model.setState(role === 'gardener' ? 'plant' : 'work')
      model.update(0)
      const normal = rim(a, 0.3)
      keepOut.push(normal)
      standOn(world, R, fit(model.object, h), normal, -a * 0.3, 0.12)
    }
    garden(world, R, 'metal', { count: 34, height: 0.5, keepOut, clear: 0.4, seed: 5 })
    scene.add(world)
    r.render(scene, camera(30, [0, 0.7, 11.4], [0, 0.55, 0]))
  },

  plants() {
    const { r, scene, env } = renderer()
    // Five planets, each with all three of its plants grown in full.
    const layout = { rock: [-2.25, 1.75, 0.95], metal: [2.2, 1.85, 0.9], plastic: [0, 0.1, 1.05], fur: [-2.2, -1.9, 0.9], ice: [2.25, -1.8, 0.95] }
    for (const [surface, [x, y, radius]] of Object.entries(layout)) {
      const world = planet(surface, radius, env)
      const kinds = surfaceVegetation[surface]
      // The three species stand large across the face; smaller copies cover the rest.
      const hero = [rim(-0.85, 0.35), rim(0, 0.3), rim(0.85, 0.35)]
      hero.forEach((normal, i) => standOn(world, radius, plant(kinds[i], radius * 0.85), normal, i * 1.3))
      garden(world, radius, surface, { count: 24, height: radius * 0.45, keepOut: hero, clear: 0.42, seed: 4 })
      world.position.set(x, y, 0)
      scene.add(world)
    }
    r.render(scene, camera(30, [0, 0.3, 15.6], [0, 0.25, 0]))
  },

  async ui() {
    const c = document.createElement('canvas')
    c.width = c.height = SIZE
    card.append(c)
    const g = c.getContext('2d')
    const shots = [
      ['week14_system_trains', 360, 250, 560, 4],
      ['week14_planet_screen', 70, 120, 580, -5],
      ['week14_field_card', 380, 560, 540, 3],
      ['week14_manual_book', 50, 500, 540, -3],
    ]
    for (const [file, x, y, w, deg] of shots) {
      const img = new Image()
      img.src = weekly[`../../../docs/media/weekly/${file}.jpg`]
      await img.decode()
      const h = w * img.naturalHeight / img.naturalWidth
      g.save()
      g.translate(x + w / 2, y + h / 2)
      g.rotate(deg * Math.PI / 180)
      g.shadowColor = 'rgba(53,54,50,0.28)'
      g.shadowBlur = 28
      g.shadowOffsetY = 12
      g.fillStyle = '#fbfaf6'
      g.fillRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20)
      g.shadowColor = 'transparent'
      g.drawImage(img, -w / 2, -h / 2, w, h)
      g.fillStyle = '#f0b93ae0'
      g.rotate(-0.12)
      g.fillRect(-52, -h / 2 - 26, 104, 32)
      g.restore()
    }
  },
}

Promise.resolve(covers[id]()).then(() => { document.body.dataset.ready = '1' }, error => {
  console.error(error)
  document.body.dataset.ready = 'error'
})
