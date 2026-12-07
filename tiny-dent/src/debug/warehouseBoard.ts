import '@fontsource-variable/outfit'
import '@fontsource/audiowide'
import {
  ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, PCFSoftShadowMap, PerspectiveCamera, Scene,
  SphereGeometry, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { SurfaceKind } from '../content/surfaces'
import { clayEnvironment, finish, mesh } from '../render/models/clayResidents'
import { createResidentKit } from '../render/models/residents'
import { createWarehouseModel, warehouseScale, type WarehouseModel } from '../render/models/warehouse'

// Dev-only (dev/warehouse-board.html): the game's two warehouses staged as docs/boards/warehouse.html stages them, in world units.
// The page's scene is in its U = 0.12 units, so its camera positions and the ground's radius are converted by U.
const U = 0.12
const params = new URLSearchParams(location.search)
const state = {
  design: (params.get('design') ?? 'both') as 'shed' | 'silo' | 'both',
  planet: (params.get('planet') ?? 'rock') as SurfaceKind,
  view: (params.get('view') ?? 'near') as 'near' | 'orbit',
  ore: Number(params.get('ore') ?? 5), mat: Number(params.get('mat') ?? 2),
}
const GROUND: Record<SurfaceKind, { ground: string; kind: 'body' | 'metal' | 'glossy' | 'ice' }> = {
  rock: { ground: '#bdbab3', kind: 'body' }, metal: { ground: '#d3d6d9', kind: 'metal' }, plastic: { ground: '#e29400', kind: 'glossy' },
  fur: { ground: '#ecd3b3', kind: 'body' }, ice: { ground: '#a9d7e8', kind: 'ice' },
}
const CAP = { shed: 6, silo: 12 }
const R = 15 * U
const gy = (x: number, z: number) => Math.sqrt(Math.max(0, R * R - x * x - z * z)) - R

const canvas = document.getElementById('c') as HTMLCanvasElement
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap
renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
const scene = new Scene(); scene.background = new Color('#F3F1EB')
const camera = new PerspectiveCamera(30, 1, 0.01, 40)
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
scene.add(new HemisphereLight('#ffffff', '#b8b5ae', 1.5))
const sun = new DirectionalLight('#ffffff', 2.3); sun.position.set(5 * U, 9 * U, 6 * U)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -7 * U * 1.6, right: 7 * U * 1.6, top: 7 * U * 1.6, bottom: -6 * U * 1.6, near: 0.01, far: 30 * U })
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; scene.add(sun)
const kit = createResidentKit(clayEnvironment(renderer))

// Side by side, the two stand this far apart along x (world units); alone, each stands where the page puts it.
const SPREAD = 0.34
const VIEWS = {
  near: { pos: new Vector3(9.6, 6.4, 11.2), target: new Vector3(0, 2.2, 0.5) },
  orbit: { pos: new Vector3(3.5, 30, 14), target: new Vector3(0, 0, 1.6) },
}
let models: WarehouseModel[] = []
let ground: ReturnType<typeof mesh> | null = null
function build() {
  models.forEach(m => { scene.remove(m.object); m.dispose() })
  if (ground) { scene.remove(ground); ground.geometry.dispose() }
  const pl = GROUND[state.planet]
  ground = mesh(finish(new SphereGeometry(R, 160, 80).translate(0, -R, 0), { lumps: 0.03 * U }), kit.clay(pl.ground, pl.kind), scene)
  ground.castShadow = false
  const list: ['shed' | 'silo', number][] = state.design === 'both' ? [['shed', -SPREAD], ['silo', SPREAD]] : [[state.design, 0]]
  models = list.map(([design, x]) => {
    const groundY = (mx: number, mz: number) => (gy(x + mx * warehouseScale, mz * warehouseScale) - gy(x, 0)) / warehouseScale
    const model = createWarehouseModel(kit, design === 'shed' ? 'small' : 'large', state.planet, groundY)
    model.object.position.set(x, gy(x, 0), 0)
    model.setStock(Math.min(state.ore, CAP[design]) / CAP[design], state.mat)
    scene.add(model.object)
    return model
  })
  const v = VIEWS[state.view], wide = state.design === 'both' ? 1.45 : 1
  camera.position.copy(v.pos).multiplyScalar(U * wide); controls.target.copy(v.target).multiplyScalar(U)
  renderNav()
}

function renderNav() {
  const nav = document.getElementById('nav')!
  nav.innerHTML = ''
  const group = <K extends keyof typeof state>(key: K, values: (typeof state)[K][]) => values.forEach(value => {
    const b = document.createElement('button'); b.textContent = String(value); b.setAttribute('aria-pressed', String(state[key] === value))
    b.onclick = () => { state[key] = value; build() }; nav.append(b)
  })
  group('design', ['shed', 'silo', 'both']); group('planet', ['rock', 'metal', 'plastic', 'fur', 'ice']); group('view', ['near', 'orbit'])
}

function resize() { const r = canvas.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix() }
addEventListener('resize', resize)
resize(); build()
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera) })
Object.assign(window, { __wb: { state, build, camera, controls, models: () => models } })
