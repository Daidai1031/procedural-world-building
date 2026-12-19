// Renders the five "Making Tiny Dent" cover images on the home page from the game's own models.
// Run through deployment/render-posters.mjs; each ?card=<id> draws one 1200×750 cover into #card.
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

const W = 1200, H = 750
const weekly = import.meta.glob('../../../docs/media/weekly/week14_*.jpg', { eager: true, query: '?url', import: 'default' })
const card = document.querySelector('#card')
const id = new URLSearchParams(location.search).get('card')
const up = new T.Vector3(0, 1, 0)

// ─── paper backdrop: dotted grid, a soft colour wash and a few hand-drawn marks ───
function backdrop(wash, marks = []) {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  g.fillStyle = '#f3f1eb'
  g.fillRect(0, 0, W, H)
  const glow = g.createRadialGradient(W / 2, H * 0.52, 40, W / 2, H * 0.52, W * 0.62)
  glow.addColorStop(0, wash)
  glow.addColorStop(1, '#f3f1eb00')
  g.fillStyle = glow
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#35363224'
  for (let x = 15; x < W; x += 30) for (let y = 15; y < H; y += 30) {
    g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fill()
  }
  g.strokeStyle = '#35363255'
  g.lineWidth = 2.5
  g.lineCap = 'round'
  for (const draw of marks) { g.beginPath(); draw(g); g.stroke() }
  card.append(c)
  return g
}

function renderer() {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  r.setPixelRatio(1)
  r.setSize(W, H, false)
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

// A soft contact shadow under each model.
const shadowTexture = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(40,36,26,0.42)')
  grad.addColorStop(1, 'rgba(40,36,26,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
})()
function shadow(size) {
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.004
  m.renderOrder = 1
  return m
}

/** Scales `object` so its height is `height`, with its feet at y = 0. */
function fit(object, height) {
  const box = new T.Box3().setFromObject(object, true)
  const size = box.getSize(new T.Vector3())
  const s = height / size.y
  object.scale.multiplyScalar(s)
  const box2 = new T.Box3().setFromObject(object, true)
  object.position.y -= box2.min.y
  return object
}

/** A planet: terrain shader on a sphere, with fur shells when needed. */
function planet(surface, radius, env, segments = 128, lift = 0.14) {
  const group = new T.Group()
  const geometry = new T.SphereGeometry(radius, segments, segments * 2 / 3)
  geometry.setAttribute('aEdit', new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3))
  const material = shell => createTerrainMaterial([], radius - lift, surface, { env, opaque: true, shell })
  group.add(new T.Mesh(geometry, material(false)))
  if (surface === 'fur') group.add(new T.InstancedMesh(geometry, material(true), furShells.value))
  return group
}

/** Stands `object` on a sphere of `radius` centred at `center`, at angle `a` (radians from the top, about z) and `b` (about x). */
function onSphere(object, center, radius, a, b = 0) {
  const normal = new T.Vector3(Math.sin(a), Math.cos(a), 0).applyAxisAngle(new T.Vector3(1, 0, 0), b).normalize()
  const holder = new T.Group()
  holder.position.copy(normal).multiplyScalar(radius - 0.01).add(center)
  holder.quaternion.setFromUnitVectors(up, normal)
  holder.add(object)
  return holder
}

function at(object, position) {
  object.position.copy(position)
  return object
}

function plantMeshes(kind, growth) {
  const stem = new T.Group()
  for (const { geometry, color, finish } of vegetationGeometries(kind, 'dent-' + kind, growth)) {
    const { flat, iridescence, ...props } = vegetationFinishes[finish]
    stem.add(new T.Mesh(geometry, new T.MeshPhysicalMaterial({ color, ...props, transparent: props.opacity < 1,
      flatShading: !!flat, iridescence: Number(!!iridescence), side: T.DoubleSide })))
  }
  return stem
}

function camera(fov, position, target) {
  const cam = new T.PerspectiveCamera(fov, W / H, 0.01, 200)
  cam.position.set(...position)
  cam.lookAt(...target)
  return cam
}

// ─── the five covers ───
const covers = {
  residents() {
    backdrop('#d9cde6aa', [
      g => { g.moveTo(90, 120); g.bezierCurveTo(140, 80, 200, 150, 250, 105) },
      g => { g.arc(1080, 130, 34, 0.3, 5.8) },
    ])
    const { r, scene, env } = renderer()
    const kit = createResidentKit(env)
    const R = 14, center = new T.Vector3(0, -R, 0)
    scene.add(at(planet('rock', R, env, 192), center))
    const rest = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
    const spots = [[-0.2, 0.04, 1.05, 0.45], [-0.1, -0.05, 1.2, 0.22], [0, 0.03, 1.3, 0], [0.1, -0.04, 1.15, -0.22], [0.2, 0.05, 1.05, -0.45]]
    clayKinds.forEach((kind, i) => {
      const model = createClayModel(kind, 1380 + i * 7, kit, baseLook)
      model.update(rest, 0.6 + i * 0.37, 0.016, 1)
      const [a, b, h, turn] = spots[i]
      const body = fit(model.object, h * 1.4)
      body.rotation.y = turn
      const holder = new T.Group()
      holder.add(body, shadow(h * 2.4))
      scene.add(onSphere(holder, center, R, a, b))
    })
    r.render(scene, camera(22, [0, 1.6, 13.5], [0, 0.82, 0]))
  },

  drifter() {
    backdrop('#f6d98caa', [
      g => { g.moveTo(80, 600); g.lineTo(1120, 600) },
      g => { for (let x = 120; x < 1100; x += 80) { g.moveTo(x, 594); g.lineTo(x, 606) } },
    ])
    const { r, scene, env } = renderer()
    const R = 16, center = new T.Vector3(0, -R, 0)
    scene.add(at(planet('rock', R, env, 192), center))
    // A turnaround: the same Drifter in four clips, turned a little more each time.
    const poses = [['idle', 0.4, 0.05], ['walk', 0.35, -0.7], ['wave', 0.45, 0.25], ['look', 1.1, 1.2]]
    poses.forEach(([clip, t, turn], i) => {
      const model = createDrifter()
      model.apply(drifterPose(clip, t, 1))
      const body = fit(model.object, 2.05)
      body.rotation.y = turn
      const holder = new T.Group()
      holder.add(body, shadow(1.6))
      scene.add(onSphere(holder, center, R, -0.165 + i * 0.11, 0))
    })
    r.render(scene, camera(21, [0, 1.8, 13.5], [0, 1.22, 0]))
  },

  robots() {
    backdrop('#bcd5e3aa', [
      g => { g.setLineDash([6, 12]); g.ellipse(600, 330, 470, 150, 0, Math.PI * 1.05, Math.PI * 1.95) },
    ])
    const { r, scene, env } = renderer()
    const R = 9, center = new T.Vector3(0, -R, 0)
    scene.add(at(planet('metal', R, env, 192), center))
    const crew = [['miner', -0.27, 0.05, 1.55, 0.25], ['builder', -0.09, -0.04, 1.4, 0.1], ['gardener', 0.09, -0.04, 1.45, -0.1], ['rigger', 0.27, 0.05, 1.5, -0.25]]
    for (const [role, a, b, h, turn] of crew) {
      const model = createRobot[role]()
      model.setState(role === 'gardener' ? 'plant' : 'work')
      model.update(0)
      const body = fit(model.object, h)
      body.rotation.y = turn
      body.position.y += 0.25
      const holder = new T.Group()
      holder.add(body, shadow(h * 1.5))
      scene.add(onSphere(holder, center, R, a, b))
    }
    r.render(scene, camera(24, [0, 1.9, 12], [0, 1.25, 0]))
  },

  plants() {
    backdrop('#cfe4d2aa')
    const { r, scene, env } = renderer()
    const surfaces = ['rock', 'metal', 'plastic', 'fur', 'ice']
    const xs = [-4.7, -2.35, 0, 2.35, 4.7]
    surfaces.forEach((surface, i) => {
      const radius = 1.05
      const world = planet(surface, radius, env, 96)
      const kinds = surfaceVegetation[surface]
      const n = 18
      for (let k = 0; k < n; k++) {
        const normal = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (k + 0.5) / n), k * 2.39996)
        const kind = kinds[k % kinds.length]
        const plant = plantMeshes(kind, stageGrowth[k % 4 === 0 ? 1 : 2])
        const box = new T.Box3().setFromObject(plant)
        const size = box.getSize(new T.Vector3())
        plant.scale.setScalar(0.6 / Math.max(size.x, size.y, size.z) * (0.8 + (k % 3) * 0.15))
        plant.position.copy(normal).multiplyScalar(radius * 0.99)
        plant.quaternion.setFromUnitVectors(up, normal)
        world.add(plant)
      }
      world.position.set(xs[i], i % 2 ? -0.35 : 0.3, 0)
      world.rotation.set(0.35, i * 0.9, 0.1)
      scene.add(world)
    })
    r.render(scene, camera(30, [0, 0.6, 15.4], [0, 0, 0]))
  },

  async ui() {
    const g = backdrop('#f6d98caa')
    const shots = [
      ['week14_planet_screen', 150, 70, 640, -4],
      ['week14_system_trains', 520, 210, 560, 3],
      ['week14_field_card', 80, 380, 470, 2],
      ['week14_manual_book', 640, 395, 500, -3],
    ]
    for (const [file, x, y, w, deg] of shots) {
      const img = new Image()
      img.src = weekly[`../../../docs/media/weekly/${file}.jpg`]
      await img.decode()
      const h = w * img.naturalHeight / img.naturalWidth
      g.save()
      g.translate(x + w / 2, y + h / 2)
      g.rotate(deg * Math.PI / 180)
      g.fillStyle = '#35363230'
      g.fillRect(-w / 2 + 9, -h / 2 + 11, w, h)
      g.fillStyle = '#fbfaf6'
      g.fillRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16)
      g.drawImage(img, -w / 2, -h / 2, w, h)
      g.strokeStyle = '#353632'
      g.lineWidth = 3
      g.strokeRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16)
      g.fillStyle = '#f0b93ad0'
      g.rotate(-0.15)
      g.fillRect(-46, -h / 2 - 22, 92, 28)
      g.restore()
    }
  },
}

Promise.resolve(covers[id]()).then(() => { document.body.dataset.ready = '1' }, error => {
  console.error(error)
  document.body.dataset.ready = 'error'
})
