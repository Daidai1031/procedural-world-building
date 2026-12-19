import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createResidentKit } from '../../tiny-dent/src/render/models/residents'
import { createClayModel, baseLook } from '../../tiny-dent/src/render/models/clayModels'
import { clayEnvironment } from '../../tiny-dent/src/render/models/clayResidents'
import { clayKinds, residentGuide } from '../../tiny-dent/src/content/residentGuide'
import { createDrifter, drifterPose, drifterClipInfo, drifterClipNames } from '../../tiny-dent/src/render/models/drifter'
import { createRobot } from '../../tiny-dent/src/render/models/robots'
import { surfaceVegetation, stageGrowth, vegetation } from '../../tiny-dent/src/content/vegetation'
import { vegetationFinishes, vegetationGeometries } from '../../tiny-dent/src/render/models/vegetation'
import { createTerrainMaterial, furShells, setTerrainMotion } from '../../tiny-dent/src/render/terrainMaterial'

const $ = selector => document.querySelector(selector)
const stage = $('.stage')
const canvas = $('canvas')
const options = $('#options')
const note = $('aside .note')
const cap = s => s[0].toUpperCase() + s.slice(1)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

function choices(label, items, selected, select) {
  const box = document.createElement('fieldset')
  const legend = document.createElement('legend')
  legend.textContent = label
  const row = document.createElement('div')
  row.className = 'choices'
  box.append(legend, row)
  options.append(box)
  for (const [key, name] of items) {
    const button = document.createElement('button')
    button.textContent = name
    if (selected != null) button.setAttribute('aria-pressed', String(key === selected))
    button.onclick = () => {
      if (selected != null) for (const b of row.children) b.setAttribute('aria-pressed', String(b === button))
      select(key)
    }
    row.append(button)
  }
  return box
}

function studio() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene()
  const env = clayEnvironment(renderer)
  scene.environment = env
  scene.environmentIntensity = 0.42
  const key = new T.DirectionalLight('#fff4e0', 2.6)
  key.position.set(-2, 4, 5)
  scene.add(key, new T.HemisphereLight('#fffaf0', '#5a574f', 1.6))
  const camera = new T.PerspectiveCamera(28, 1, 0.01, 200)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableZoom = false
  controls.minPolarAngle = 0.12
  controls.maxPolarAngle = Math.PI * 0.8
  canvas.onkeydown = event => {
    const dir = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(event.key)
    if (dir < 0) return
    event.preventDefault()
    const offset = camera.position.clone().sub(controls.target)
    const spherical = new T.Spherical().setFromVector3(offset)
    spherical[dir < 2 ? 'theta' : 'phi'] += dir % 2 ? 0.2 : -0.2
    camera.position.setFromSpherical(spherical).add(controls.target)
    controls.update()
  }
  let model, tick, time = 0, paused = reduced, distance
  const reset = () => controls.reset()
  $('#reset').onclick = reset
  function resize() {
    const { clientWidth: w, clientHeight: h } = stage
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const radius = distance / Math.min(camera.aspect, 1)
    camera.position.sub(controls.target).setLength(radius).add(controls.target)
    controls.position0.sub(controls.target0).setLength(radius).add(controls.target0)
    controls.update()
  }

  function show(next, angle, fit = 1, patch = false) {
    model?.object.removeFromParent()
    model?.dispose()
    model = next
    scene.add(model.object)
    time = 0
    controls.maxPolarAngle = Math.PI * 0.8
    const box = new T.Box3().setFromObject(model.object, true)
    const size = box.getSize(new T.Vector3())
    box.getCenter(controls.target)
    distance = Math.max(size.x, size.y, size.z) * 3.1 * fit
    if (patch) {
      controls.target.set(0, 2.57, 0)
      controls.maxPolarAngle = 1.6
      distance = 5.8
    }
    camera.position.set(angle, patch ? 0.26 : 0.22, 1).setLength(distance).add(controls.target)
    controls.update()
    controls.saveState()
    resize()
  }

  function playback() {
    const button = document.createElement('button')
    const update = () => { button.textContent = paused ? 'Play' : 'Pause' }
    button.onclick = () => { paused = !paused; update() }
    update()
    $('.tools').append(button)
    return update
  }

  function residents() {
    const kit = createResidentKit(env)
    let reactions
    const rest = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
    function choose(kind) {
      const guide = residentGuide[kind]
      show(createClayModel(kind, 1380 + clayKinds.indexOf(kind) * 7, kit, baseLook), 0.32, 1.12)
      note.textContent = {
        facet: 'When startled, it tucks its legs away and looks like an ordinary rock.',
        sentinel: 'A metal nut that rolls on its rim to patrol the planet.',
        cairn: 'A stack of plastic caps falls apart to hide in plain sight.',
        moss: 'Soft fur lets Fluff curl into a ball and roll away.',
        crystal: 'When sad, its icy body melts into a puddle.'
      }[kind]
      reactions?.remove()
      reactions = choices('Reaction', guide.actions.map(a => [a.id, a.label]), null, id => {
        paused = false
        model.play(id)
      })
    }
    choices('Resident', clayKinds.map(k => [k, residentGuide[k].en]), 'facet', choose)
    choose('facet')
    tick = dt => model.update(rest, time, dt, 1)
  }

  function drifter() {
    show(createDrifter(), 0.42, 1.11)
    const baseDistance = distance
    let clip = 'wave'
    const update = playback()
    choices('Motion', drifterClipNames.map(k => [k, drifterClipInfo[k].label]), clip, k => {
      clip = k
      distance = baseDistance * (clip === 'jump' ? 1.28 : 1)
      resize()
      time = 0
      paused = false
      update()
    })
    const slider = document.createElement('input')
    slider.type = 'range'
    slider.setAttribute('aria-label', 'Motion progress')
    slider.max = 1000
    slider.oninput = () => {
      paused = true
      time = slider.valueAsNumber / 1000 * drifterClipInfo[clip].duration
      update()
    }
    options.append(slider)
    note.textContent = 'I kept the face simple. A tilt of the helmet or a small wave does the talking.'
    tick = () => {
      const duration = drifterClipInfo[clip].duration
      if (!paused) time %= duration
      model.apply(drifterPose(clip, time, 1))
      slider.value = time / duration * 1000
    }
  }

  function robots() {
    const crew = {
      miner: ['Miner', 'A drill hangs below the body, clear of the spinning ring.'],
      builder: ['Leveler', 'A wide roller flattens the ground.'],
      gardener: ['Gardener', 'Two arms reach down to plant seeds from the pack.'],
      rigger: ['Rigger', 'A rotating dish marks the robot that builds transport links.']
    }
    let role, state = 'work'
    const set = () => model.setState(role === 'gardener' && state === 'work' ? 'plant' : state)
    function choose(k) {
      role = k
      show(createRobot[k](), 0.66, 1.1)
      set()
      note.textContent = crew[k][1]
    }
    choices('Robot', Object.entries(crew).map(([k, v]) => [k, v[0]]), 'miner', choose)
    choices('Status', [['idle','Idle'],['work','Work'],['blocked','Blocked']], state, k => { state = k; set() })
    choose('miner')
    playback()
    tick = () => model.update(time)
  }

  function plants() {
    let surface = 'metal', growth = 2, species, plant, wide = true
    const view = document.createElement('button')
    view.textContent = 'Plant'
    view.onclick = () => {
      wide = !wide
      view.textContent = wide ? 'Plant' : 'Planet'
      build()
    }
    $('.tools span').remove()
    $('.tools').prepend(view)
    const scales = new Map()
    function build() {
      const object = new T.Group()
      const ground = new T.SphereGeometry(2, 96, 64)
      ground.setAttribute('aEdit', new T.BufferAttribute(new Float32Array(ground.attributes.position.count * 3), 3))
      const material = shell => createTerrainMaterial([], 2, surface, { env, opaque: true, shell })
      object.add(new T.Mesh(ground, material(false)))
      if (surface === 'fur') object.add(new T.InstancedMesh(ground, material(true), furShells.value))
      const scale = kind => {
        // Hold the same framing across all three stages, including tiny sprouts.
        if (!scales.has(kind)) {
          const bounds = new T.Box3()
          for (const { geometry } of vegetationGeometries(kind, 'dent-' + kind, 1)) {
            geometry.computeBoundingBox()
            bounds.union(geometry.boundingBox)
            geometry.dispose()
          }
          const size = bounds.getSize(new T.Vector3())
          scales.set(kind, 1.46 / Math.max(size.x, size.y, size.z))
        }
        return scales.get(kind)
      }
      const grow = kind => {
        const group = new T.Group()
        for (const { geometry, color, finish } of vegetationGeometries(kind, 'dent-' + kind, stageGrowth[growth])) {
          const { flat, iridescence, ...props } = vegetationFinishes[finish]
          const paint = new T.MeshPhysicalMaterial({ color, ...props, transparent: props.opacity < 1,
            flatShading: !!flat, iridescence: Number(!!iridescence), side: T.DoubleSide })
          group.add(new T.Mesh(geometry, paint))
        }
        return group
      }
      const stem = grow(plant)
      stem.scale.setScalar(scale(plant) * (wide ? 0.46 : 1))
      stem.position.y = 1.99
      object.add(stem)
      const meshes = [...stem.children]
      if (wide) {
        // The planet view grows the whole garden: the chosen plant, with the other two species of this material between.
        const up = new T.Vector3(0, 1, 0)
        const kinds = surfaceVegetation[surface]
        const others = kinds.filter(k => k !== plant).map(k => {
          const g = grow(k)
          meshes.push(...g.children)
          return g
        })
        const n = 60
        for (let i = 1; i < n; i++) {
          const normal = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * i / n), i * 2.39996)
          const kind = i % 2 ? plant : kinds.filter(k => k !== plant)[(i >> 1) % 2]
          const copy = (i % 2 ? stem : others[(i >> 1) % 2]).clone()
          copy.scale.setScalar(scale(kind) * 0.42 * (0.85 + (i % 3) * 0.12))
          copy.position.copy(normal).multiplyScalar(1.99)
          copy.quaternion.setFromUnitVectors(up, normal)
          copy.rotateY(i * 1.3)
          object.add(copy)
        }
      }
      show({ object, dispose() {
        object.removeFromParent()
        object.children.forEach(m => m.dispose?.())
        for (const m of [object.children[0], object.children[1], ...meshes]) {
          m.geometry?.dispose()
          m.material?.dispose()
        }
      } }, 0.33, 0.96, !wide)
    }
    function choose(k) {
      surface = k
      species?.remove()
      plant = surfaceVegetation[k][0]
      species = choices('Plant', surfaceVegetation[k].map(p => [p, vegetation[p].name]), plant, p => { plant = p; build() })
      options.insertBefore(species, stages)
      note.textContent = {
        metal: 'Coils and tin caps turn scrap metal into a garden.',
        rock: 'Branching trees and low shrubs break up the bare rock.',
        plastic: 'I built this garden from bricks, straws and bottle caps.',
        fur: 'Felt leaves and woolly tufts echo the soft ground.',
        ice: 'Sharp blades and translucent petals grow out of the ice.'
      }[k]
      build()
    }
    choices('Planet material', Object.keys(surfaceVegetation).map(k => [k, cap(k)]), surface, choose)
    const stages = choices('Growth', [['0','Sprout'],['1','Young'],['2','Mature']], '2', k => { growth = +k; build() })
    choose(surface)
    tick = () => setTerrainMotion(time)
  }

  const pages = { 'creatures-clay': residents, 'drifter-rig-nodes': drifter, 'robot-design-choices': robots, 'vegetation-preview': plants }
  pages[document.body.dataset.page]()
  new ResizeObserver(resize).observe(stage)
  let dirty = true
  const invalidate = () => { dirty = true }
  controls.addEventListener('change', invalidate)
  new ResizeObserver(invalidate).observe(stage)
  document.addEventListener('click', invalidate)
  document.addEventListener('input', invalidate)
  let last = performance.now()
  function frame(now) {
    const dt = paused ? 0 : Math.min((now - last) / 1000, 0.05)
    time += dt
    last = now
    if (dirty || !paused && document.body.dataset.page !== 'vegetation-preview') {
      tick(dt)
      renderer.render(scene, camera)
      dirty = false
    }
    requestAnimationFrame(frame)
  }
  frame(last)
  $('.poster').hidden = true
  canvas.hidden = $('.tools').hidden = false
}

try { studio() } catch (error) {
  console.error(error)
  options.hidden = true
  $('#fallback').hidden = false
}
