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
const cap = s => s[0].toUpperCase() + s.slice(1)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

// The controls on the right come in three kinds, so every study reads the same way:
//   pick   one subject out of several, as a list; the chosen row opens to its note
//   seg    a short run of options on one line (a status, a variant), or one-shot actions when nothing is chosen
//   player a play button and a timeline for anything that moves over time
function group(label, kind, items, selected, select, notes = {}) {
  const box = document.createElement('fieldset')
  const legend = document.createElement('legend')
  legend.textContent = label
  const row = document.createElement('div')
  row.className = kind
  const momentary = selected == null
  if (!momentary) { row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', label) }
  box.append(legend, row)
  options.append(box)
  const buttons = new Map()
  const mark = key => { for (const [k, b] of buttons) b.setAttribute('aria-checked', String(k === key)) }
  for (const [key, name] of items) {
    const button = document.createElement('button')
    button.type = 'button'
    if (!momentary) button.setAttribute('role', 'radio')
    if (kind === 'pick') {
      button.innerHTML = '<i class="dot" aria-hidden="true"></i><span class="name"></span><small></small>'
      button.querySelector('.name').textContent = name
      button.querySelector('small').textContent = notes[key] ?? ''
    } else button.textContent = name
    button.onclick = () => { if (!momentary) mark(key); select(key) }
    buttons.set(key, button)
    row.append(button)
  }
  if (!momentary) mark(selected)
  return box
}
const pick = (label, items, selected, select, notes) => group(label, 'pick', items, selected, select, notes)
const seg = (label, items, selected, select) => group(label, 'seg', items, selected, select)

const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>'
const pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></svg>'

// `stops` are named moments on the timeline ({ at: 0..1, label }); pressing one jumps there.
function player({ label, stops = [], onToggle, onSeek }) {
  const box = document.createElement('fieldset')
  const legend = document.createElement('legend')
  legend.textContent = label
  const row = document.createElement('div')
  row.className = 'player'
  const play = document.createElement('button')
  play.type = 'button'
  play.className = 'play'
  play.onclick = onToggle
  const track = document.createElement('div')
  track.className = 'track'
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = 0
  slider.max = 1000
  slider.setAttribute('aria-label', label + ' timeline')
  slider.oninput = () => onSeek(slider.valueAsNumber / 1000)
  track.append(slider)
  const marks = stops.map(({ at, label: text }) => {
    const mark = document.createElement('button')
    mark.type = 'button'
    mark.className = 'stop'
    mark.textContent = text
    mark.style.setProperty('--at', at)
    mark.dataset.edge = at > 0.9 ? 'end' : at < 0.1 ? 'start' : ''
    mark.onclick = () => onSeek(at)
    track.append(mark)
    return [at, mark]
  })
  row.append(play, track)
  box.append(legend, row)
  options.append(box)
  return {
    box,
    set(progress, playing) {
      slider.value = Math.round(progress * 1000)
      track.style.setProperty('--p', String(progress))
      play.innerHTML = playing ? pauseIcon : playIcon
      play.setAttribute('aria-label', playing ? 'Pause' : 'Play')
      let current = null
      for (const [at, mark] of marks) if (at <= progress + 0.002) current = mark
      for (const [, mark] of marks) mark.toggleAttribute('aria-current', mark === current)
    },
  }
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
  // `animating` keeps frames coming for something that changes without input, such as the growth player.
  let model, tick, time = 0, paused = reduced, distance, animating = false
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
    const notes = {
      facet: 'When startled, it tucks its legs away and looks like an ordinary rock.',
      sentinel: 'A metal nut that rolls on its rim to patrol the planet.',
      cairn: 'A stack of plastic caps falls apart to hide in plain sight.',
      moss: 'Soft fur lets Fluff curl into a ball and roll away.',
      crystal: 'When sad, its icy body melts into a puddle.'
    }
    function choose(kind) {
      const guide = residentGuide[kind]
      show(createClayModel(kind, 1380 + clayKinds.indexOf(kind) * 7, kit, baseLook), 0.32, 1.12)
      reactions?.remove()
      reactions = seg('Reaction', guide.actions.map(a => [a.id, a.label]), null, id => {
        paused = false
        model.play(id)
      })
    }
    pick('Resident', clayKinds.map(k => [k, residentGuide[k].en]), 'facet', choose, notes)
    choose('facet')
    tick = dt => model.update(rest, time, dt, 1)
  }

  function drifter() {
    show(createDrifter(), 0.42, 1.11)
    const baseDistance = distance
    let clip = 'wave'
    pick('Motion', drifterClipNames.map(k => [k, drifterClipInfo[k].label]), clip, k => {
      clip = k
      distance = baseDistance * (clip === 'jump' ? 1.28 : 1)
      resize()
      time = 0
      paused = false
    }, Object.fromEntries(drifterClipNames.map(k => [k, drifterClipInfo[k].note])))
    const timeline = player({
      label: 'Timeline',
      onToggle: () => { paused = !paused },
      onSeek: q => { paused = true; time = q * drifterClipInfo[clip].duration },
    })
    tick = () => {
      const duration = drifterClipInfo[clip].duration
      if (!paused) time %= duration
      model.apply(drifterPose(clip, time, 1))
      timeline.set(Math.min(time / duration, 1), !paused)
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
    }
    pick('Robot', Object.entries(crew).map(([k, v]) => [k, v[0]]), 'miner', choose, Object.fromEntries(Object.entries(crew).map(([k, v]) => [k, v[1]])))
    seg('Status', [['idle','Idle'],['work','Work'],['blocked','Blocked']], state, k => { state = k; set() })
    choose('miner')
    playback()
    tick = () => model.update(time)
  }

  function plants() {
    // Growth is time: the player runs 0..1 over `length` seconds and the plants are regrown at `steps` points along it.
    // A plant's `growth` runs 0.1..1 (stageGrowth marks where Sprout, Young and Mature sit); branching plants add a fork at each stage.
    const length = 9, steps = 40
    const growthOf = q => 0.1 + 0.9 * q
    const stages = [['Sprout', stageGrowth[0]], ['Young', stageGrowth[1]], ['Mature', stageGrowth[2]]]
    let surface = 'metal', plant, species, garden, shown = -1, wide = true
    let progress = reduced ? 1 : 0, playing = !reduced, clock = performance.now()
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
    const notes = {
      metal: 'Coils and tin caps turn scrap metal into a garden.',
      rock: 'Branching trees and low shrubs break up the bare rock.',
      plastic: 'I built this garden from bricks, straws and bottle caps.',
      fur: 'Felt leaves and woolly tufts echo the soft ground.',
      ice: 'Sharp blades and translucent petals grow out of the ice.'
    }
    const release = root => {
      const geometries = new Set(), materials = new Set()
      root.traverse(node => {
        if (node.geometry) geometries.add(node.geometry)
        if (node.material) materials.add(node.material)
      })
      geometries.forEach(g => g.dispose())
      materials.forEach(m => m.dispose())
    }
    const scale = kind => {
      // Hold the same framing across every stage, including tiny sprouts.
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
    const grow = (kind, growth) => {
      const group = new T.Group()
      for (const { geometry, color, finish } of vegetationGeometries(kind, 'dent-' + kind, growth)) {
        const { flat, iridescence, ...props } = vegetationFinishes[finish]
        const paint = new T.MeshPhysicalMaterial({ color, ...props, transparent: props.opacity < 1,
          flatShading: !!flat, iridescence: Number(!!iridescence), side: T.DoubleSide })
        group.add(new T.Mesh(geometry, paint))
      }
      return group
    }
    // Plants only: the ground stays, so the camera and the spin are not disturbed while the plants grow.
    function fill() {
      for (const child of [...garden.children]) { garden.remove(child); release(child) }
      const growth = growthOf(shown / steps)
      const stem = grow(plant, growth)
      stem.scale.setScalar(scale(plant) * (wide ? 0.46 : 1))
      stem.position.y = 1.99
      garden.add(stem)
      if (!wide) return
      // The planet view grows the whole garden: the chosen plant, with the other two species of this material between.
      const up = new T.Vector3(0, 1, 0)
      const kinds = surfaceVegetation[surface]
      const rest = kinds.filter(k => k !== plant)
      const others = rest.map(k => grow(k, growth))
      const pool = new T.Group()
      pool.visible = false
      pool.add(...others)
      garden.add(pool)
      const n = 60
      for (let i = 1; i < n; i++) {
        const normal = new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * i / n), i * 2.39996)
        const kind = i % 2 ? plant : rest[(i >> 1) % 2]
        const copy = (i % 2 ? stem : others[(i >> 1) % 2]).clone()
        copy.scale.setScalar(scale(kind) * 0.42 * (0.85 + (i % 3) * 0.12))
        copy.position.copy(normal).multiplyScalar(1.99)
        copy.quaternion.setFromUnitVectors(up, normal)
        copy.rotateY(i * 1.3)
        garden.add(copy)
      }
    }
    function build() {
      const object = new T.Group()
      const ground = new T.SphereGeometry(2, 96, 64)
      ground.setAttribute('aEdit', new T.BufferAttribute(new Float32Array(ground.attributes.position.count * 3), 3))
      const material = shell => createTerrainMaterial([], 2, surface, { env, opaque: true, shell })
      object.add(new T.Mesh(ground, material(false)))
      if (surface === 'fur') object.add(new T.InstancedMesh(ground, material(true), furShells.value))
      garden = new T.Group()
      object.add(garden)
      shown = Math.round(progress * steps)
      fill()
      show({ object, dispose() { object.removeFromParent(); release(object) } }, 0.33, 0.96, !wide)
    }
    function sync() {
      timeline.set(progress, playing)
      animating = playing
    }
    function choose(k) {
      surface = k
      species?.remove()
      plant = surfaceVegetation[k][0]
      species = seg('Plant', surfaceVegetation[k].map(p => [p, vegetation[p].name]), plant, p => { plant = p; build() })
      options.insertBefore(species, timeline.box)
      build()
    }
    pick('Planet material', Object.keys(surfaceVegetation).map(k => [k, cap(k)]), surface, choose, notes)
    const timeline = player({
      label: 'Growth',
      stops: stages.map(([label, growth]) => ({ at: (growth - 0.1) / 0.9, label })),
      onToggle: () => {
        if (playing) playing = false
        else { if (progress >= 1) progress = 0; playing = true; clock = performance.now() }
        sync()
      },
      onSeek: q => { progress = q; playing = false; sync() },
    })
    choose(surface)
    sync()
    tick = () => {
      const now = performance.now()
      const dt = Math.min((now - clock) / 1000, 0.1)
      clock = now
      if (playing) {
        progress = Math.min(1, progress + dt / length)
        if (progress >= 1) playing = false
        sync()
      }
      const step = Math.round(progress * steps)
      if (step !== shown) { shown = step; fill() }
      setTerrainMotion(time)
    }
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
    if (dirty || animating || !paused && document.body.dataset.page !== 'vegetation-preview') {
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
