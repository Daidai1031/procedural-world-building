import * as THREE from 'three'
import { VOXEL_WORLD_SIZE } from '../../tiny-dent/src/world/voxels/voxelMath.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildReplay, replayAt, stageAt, stages, stageTimes, shapes, surfaceKinds } from '../../tiny-dent/src/chapters/habitatReplay'
import { createTerrainMaterial } from '../../tiny-dent/src/render/terrainMaterial'
import { createResidentKit, createResidentModel } from '../../tiny-dent/src/render/models/residents'
import { createMiner, createBuilder, createGardener } from '../../tiny-dent/src/render/models/robots'
import { vegetationGeometries } from '../../tiny-dent/src/render/models/vegetation'
import { surfaceVegetation } from '../../tiny-dent/src/content/vegetation'
const $ = id => document.getElementById(id)
const names = ['Terrain', 'Scan & Resources', 'Mining & Craters', 'Roughness', 'Fill & Flatten', 'Planting Candidates', 'Vegetation', 'Creatures', 'Footprints', 'Satisfaction']
const colors = ['#74756e', '#b48b28', '#a96643', '#6b6087', '#b18b36', '#367d88', '#698254', '#ebe9dc', '#343b42', '#3984a5']
const defaults = [[0], [0, 1], [0, 1, 2], [0, 2, 3, 4], [0, 4, 5, 6], [0, 6, 7, 8], [0, 2, 4, 6, 7, 8]]
const copy = [
    ['A world before work.', 'This is the untouched seeded terrain. Rotate the planet, then follow one deposit ID all the way to its crater.'],
    ['The survey reveals a bounded patch.', 'The gold survey volume reveals only the deposits it covers. Outlined mineral markers are x-ray projections of those buried coordinates; nearest detected deposits become targets.'],
    ['A deposit becomes a crater.', 'Up to five detected minerals are excavated in sequence. Each radial tunnel uses the game’s density brush. Its marker, original deposit and crater share one ID.'],
    ['Repair the roughest buildable disc.', 'Illustrative model · At 280, compare candidate residuals before construction. At 330, low ground is filled from recovered material; at 370, high ground is cut toward a radial plane.'],
    ['The same sites, measured again.', 'Inspect adjacent candidates to compare slope, local residual and spacing. Outlined cyan sites qualify; crossed sites explain their exclusion; green vegetation appears at selected IDs.'],
    ['A landing becomes evidence.', 'Illustrative model · Three Facet Pebbles walk the sampled surface. Current positions, accumulated landings and visit satisfaction are independent layers. A gray hatched cell has never been visited.'],
    ['The last observation.', 'Some pits remain. One disc has been repaired, plants have taken root and residents have left a record of their visits. Compare to Seed keeps the camera exactly where you put it.'],
]
let replay, state, time = 0, playing = false, comparing = false, selected = '', manualLayers = false, busy = false
const visible = new Set([0])
const host = $('planet')
let renderer
try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
}
catch {
    $('loading').textContent = 'WebGL is unavailable. The timeline, field notes and measurements remain available below.'
}
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
camera.position.set(4.125, 2.475, 6.75)
scene.add(new THREE.HemisphereLight('#fffdf1', '#969a9a', 2.3), new THREE.AmbientLight('#ffffff', .5))
const sun = new THREE.DirectionalLight('#fffaf1', 3)
sun.position.set(4, 6, 5)
scene.add(sun)
const rim = new THREE.DirectionalLight('#d8e4ed', 1.6)
rim.position.set(-4, -2, 1)
scene.add(rim)
const layers = names.map(() => { const g = new THREE.Group(); scene.add(g); return g; })
const terrain = new THREE.Mesh()
layers[0].add(terrain)
const outline = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: '#a8aaa0', wireframe: true, transparent: true, opacity: .17 }))
scene.add(outline)
const selectionRing = new THREE.Group()
scene.add(selectionRing)
const up = new THREE.Vector3(0, 1, 0)
let controls, resize, animation, terrainFrame, overlayStamp, kit = createResidentKit(), models = [], bots = []
if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setClearColor(0, 0)
    const canvas = renderer.domElement
    host.append(canvas)
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', 'Interactive planet. Drag or use arrow keys to orbit. Tap a marker to inspect its measurements.')
    controls = new OrbitControls(camera, canvas)
    controls.enablePan = false
    controls.minDistance = 2
    controls.maxDistance = 22
    controls.enableDamping = false
    canvas.addEventListener('keydown', event => {
        const shifts = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }
        if (!shifts[event.key])
            return
        event.preventDefault()
        const s = new THREE.Spherical().setFromVector3(camera.position)
        s.theta += shifts[event.key][0]
        s.phi = THREE.MathUtils.clamp(s.phi + shifts[event.key][1], .1, Math.PI - .1)
        camera.position.setFromSpherical(s)
        controls.update()
    })
    let down
    canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; })
    canvas.addEventListener('pointerup', e => {
        if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7)
            return
        const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster()
        ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera)
        const hits = ray.intersectObjects(layers.filter(l => l.visible), true)
        // Resource projections intentionally remain selectable through the surface.
        const hit = hits.find(h => h.object.userData.site)
        if (hit) {
            selected = hit.object.userData.site
            $('site').value = selected
            inspect()
        }
    })
    resize = new ResizeObserver(() => { const r = host.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); })
    resize.observe(host)
}
function disposeGroup(group) {
    for (const child of [...group.children]) {
        group.remove(child)
        child.traverse(o => { o.geometry?.dispose(); if (o.material)
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); })
    }
}
function material(color, opacity = 1) { return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity === 1 }); }
function place(object, position, lift = .02) {
    const normal = new THREE.Vector3(...position).normalize()
    object.position.set(...position).addScaledVector(normal, lift)
    object.quaternion.setFromUnitVectors(up, normal)
    return object
}
function dot(group, position, color, radius = .045, id, xray = false) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), material(color))
    place(mesh, position, .04)
    mesh.userData.site = id
    if (xray) {
        mesh.material.depthTest = false
        mesh.renderOrder = 3
    }
    group.add(mesh)
    return mesh
}
function line(group, points, color, id, opacity = 1) {
    const obj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }))
    obj.userData.site = id
    group.add(obj)
    return obj
}
function ring(group, position, radius, color, id, cross = false) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(radius * .94, radius, 40), material(color))
    mesh.rotation.x = -Math.PI / 2
    const holder = new THREE.Group()
    holder.add(mesh)
    place(holder, position, .055)
    mesh.userData.site = id
    group.add(holder)
    if (cross)
        for (const z of [-.45, 0, .45]) {
            const edge = Math.sqrt(1 - z * z) * radius * .8
            const h = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-edge, .003, z * radius), new THREE.Vector3(edge, .003, z * radius)]), new THREE.LineBasicMaterial({ color }))
            holder.add(h)
            h.userData.site = id
        }
    return holder
}
function updateTerrain() {
    if (state.frame === terrainFrame)
        return
    terrainFrame = state.frame
    terrain.geometry?.dispose()
    terrain.geometry = new THREE.BufferGeometry()
    terrain.geometry.setAttribute('position', new THREE.BufferAttribute(state.frame.positions, 3))
    terrain.geometry.setAttribute('normal', new THREE.BufferAttribute(state.frame.normals, 3))
}
const sitePosition = c => state.frame.sites[c.id] ?? c.position
function rebuildOverlays() {
    models.forEach(m => { layers[7].remove(m.object); m.dispose(); })
    models = []
    bots.forEach(b => { scene.remove(b.object); b.dispose(); })
    bots = []
    for (let i = 1; i < 10; i++)
        disposeGroup(layers[i])
    const r = replay, t = state.time, stage = stageAt(t)
    outline.scale.setScalar(r.config.radius * VOXEL_WORLD_SIZE)
    outline.visible = !visible.has(0)
    if (stage >= 1) {
        const scan = new THREE.Mesh(new THREE.SphereGeometry(r.scanRadius, 28, 16), material(colors[1], .07))
        scan.position.set(...r.origin)
        layers[1].add(scan)
        r.detected.forEach(c => {
            const anchor = state.frame.sites[c.id] ?? new THREE.Vector3(...c.position).normalize().multiplyScalar(r.config.radius * VOXEL_WORLD_SIZE).toArray()
            dot(layers[1], anchor, colors[1], .065, c.id, true)
            line(layers[1], [c.position, anchor], colors[1], c.id, .5)
        })
    }
    state.mines.forEach(m => { ring(layers[2], m.start, .27, colors[2], m.id); line(layers[2], [m.start, m.position], colors[2], m.id); })
    if (stage >= 3) {
        r.candidates.forEach(c => ring(layers[3], sitePosition(c), r.reach * (.18 + Math.min(c.before.roughness / r.reach, 1) * .8), c.id === r.chosen ? '#533f71' : colors[3], c.id, true))
        const c = r.candidates.find(c => c.id === r.chosen)
        if (c) {
            ring(layers[4], sitePosition(c), r.reach, colors[4], c.id)
            if (t >= 330) {
                const before = c.before.lowPosition, after = (t >= 370 ? c.after : c.filled ?? c.before).lowPosition
                line(layers[4], [before, after], colors[4], c.id)
                dot(layers[4], before, '#a96643', .05, c.id)
                dot(layers[4], after, colors[4], .05, c.id)
            }
        }
    }
    if (stage >= 4)
        r.candidates.forEach(c => {
            const good = c.reason === 'Selected' || c.reason.startsWith('Suitable')
            ring(layers[5], sitePosition(c), .08, good ? colors[5] : '#995d45', c.id, !good)
        })
    state.plants.forEach(c => {
        const kind = surfaceVegetation[r.config.surface][0]
        const group = new THREE.Group()
        for (const part of vegetationGeometries(kind, c.id, 1)) {
            const mesh = new THREE.Mesh(part.geometry, new THREE.MeshStandardMaterial({ color: part.color, roughness: .85, flatShading: true }))
            mesh.userData.site = c.id
            group.add(mesh)
        }
        place(group, c.position, 0)
        group.scale.setScalar(.7)
        layers[6].add(group)
    })
    state.creatures.forEach(v => {
        const model = createResidentModel('facet', Number(v.resident.slice(-1)) + 1380, kit)
        model.object.scale.setScalar(.22)
        place(model.object, v.position, .03)
        layers[7].add(model.object)
        models.push(model)
        model.update({ tuck: 0, shut: 0, peek: 0, shake: 0, walk: 1 }, t / 10, 1, 1)
    })
    state.cells.forEach((cell, id) => dot(layers[8], cell.position, colors[8], .025 + Math.sqrt(cell.count) * .012, id))
    if (stage >= 5)
        r.candidates.forEach(c => {
            const cell = state.cells.get(c.id)
            const color = cell ? new THREE.Color('#cf8a39').lerp(new THREE.Color('#3984a5'), cell.mean) : '#85867f'
            const mesh = new THREE.Mesh(new THREE.CircleGeometry(.12, 6), material(color, cell ? .7 : .16))
            mesh.rotation.x = -Math.PI / 2
            const holder = new THREE.Group()
            holder.add(mesh)
            place(holder, c.position, .035)
            mesh.userData.site = c.id
            layers[9].add(holder)
            if (!cell)
                ring(layers[9], c.position, .12, '#85867f', c.id, true)
        })
    let bot, anchor
    if (stage === 1 || stage === 2) {
        bot = createMiner()
        const mine = r.mines.find(m => m.time >= t) ?? state.mines.at(-1)
        anchor = mine?.start ?? r.origin
    }
    if (stage === 3) {
        bot = createBuilder()
        anchor = r.candidates.find(c => c.id === r.chosen)?.position
    }
    if (stage === 4) {
        bot = createGardener()
        anchor = state.plants.at(-1)?.position
    }
    if (bot && anchor) {
        place(bot.object, anchor, .2)
        bot.object.scale.setScalar(1.1)
        scene.add(bot.object)
        bots.push(bot)
    }
    else
        bot?.dispose()
    layers.forEach((g, i) => g.visible = visible.has(i))
    inspect()
}
function inspect() {
    disposeGroup(selectionRing)
    const c = replay?.candidates.find(c => c.id === selected), cluster = replay?.clusters.find(c => c.id === selected)
    $('selected-id').textContent = selected ? ` / ${selected}` : ''
    if (!c && !cluster) {
        $('selection').textContent = 'Tap a surface marker or choose a site below. The same site ID follows the experiment.'
        $('metrics').innerHTML = ''
        return
    }
    if (c)
        ring(selectionRing, sitePosition(c), .18, '#171b1e', c.id)
    const n = x => x.toFixed(3), deg = x => (x * 180 / Math.PI).toFixed(1) + '°'
    let html = ''
    if (cluster) {
        const detected = replay.detected.some(d => d.id === selected), mine = state.mines.find(m => m.id === selected)
        html += state.time < 80 || !detected ? '<p>No survey data for this deposit at this stage.</p>'
            : `<p>Mineral · Detected within survey volume. ${mine ? `Excavated at ${mine.time}; ${mine.removed} recovered samples.` : 'Nearest-first target list; up to five deposits.'}<br>Buried position: ${cluster.position.map(n).join(', ')} wu</p>`
    }
    if (c && state.time >= 280) {
        const graded = state.time >= 370, filled = state.time >= 330, after = graded ? c.after : filled ? (c.filled ?? c.before) : c.before
        html += `<table><tr><th>Measurement</th><th>Before grade</th><th>${graded ? 'After grade' : filled ? 'After fill' : 'At this time'}</th></tr><tr><td>Residual RMS (wu)</td><td>${n(c.before.roughness)}</td><td>${n(after.roughness)}</td></tr><tr><td>Slope</td><td>${deg(c.before.slope)}</td><td>${deg(after.slope)}</td></tr><tr><td>Low / high (wu)</td><td>${n(c.before.low)} / ${n(c.before.high)}</td><td>${n(after.low)} / ${n(after.high)}</td></tr></table>`
        const rank = replay.ranked.indexOf(c.id)
        html += `<p>${rank < 0 ? 'Excluded: thin or unreachable ground.' : `Buildable rank ${rank + 1} / ${replay.ranked.length}; ${c.id === replay.chosen ? 'selected highest residual' : 'not selected'}.`} Probe radius ${n(replay.reach)} wu; 25 probes. ${replay.initialStock} recovered samples available.</p>`
        if (state.time >= 400)
            html += `<p>Before grade: ${c.beforeReason}.<br>After grade planting: ${c.reason}. ${c.plantedAt === undefined ? '' : state.time >= c.plantedAt ? `Planted at ${c.plantedAt}.` : `Scheduled for ${c.plantedAt}.`} Slope limit ${deg(.35)}; chapter residual limit ${n(replay.reach * .2)} wu.</p>`
    }
    const cell = state.cells.get(selected)
    if (state.time >= 480)
        html += cell ? `<p>${cell.count} landings · ${cell.count} visit samples · mean satisfaction ${(cell.mean * 100).toFixed(1)}%. Last visitor: ${state.visits.filter(v => v.cell === selected).at(-1).resident}.</p>` : '<p>No visit samples. This cell is unvisited, not a low score.</p>'
    if (cell) {
        const last = state.visits.filter(v => v.cell === selected).at(-1)
        html += `<p>Last visit at ${last.time}: ${Object.entries(last.terms).map(([term, value]) => `${term} ${(value * 100).toFixed(0)}%`).join(' ? ')}. Weighted visit score ${(last.score * 100).toFixed(1)}%.</p>`
    }
    $('selection').textContent = c ? 'The marked disc retains this ID across terrain edits and planting.' : 'This deposit lies outside the chapter’s surface candidate set.'
    $('metrics').innerHTML = html
}
function layerAvailability(i) {
    return [true, state.time >= 80 && replay.detected.length > 0, state.mines.length > 0, state.time >= 280, state.time >= 280 && !!replay.chosen, state.time >= 400, state.plants.length > 0, state.creatures.length > 0, state.visits.length > 0, state.cells.size > 0][i]
}
function update() {
    if (!replay)
        return
    const t = comparing ? 0 : time, stage = stageAt(t)
    state = replayAt(replay, t)
    for (const option of $('site').options) {
        const unavailable = option.value.startsWith('mineral-') && (t < 80 || !replay.detected.some(c => c.id === option.value))
        option.hidden = unavailable
        option.disabled = unavailable
    }
    updateTerrain()
    const stamp = `${state.frame.time}:${stage}:${state.plants.length}:${state.visits.length}`
    if (stamp !== overlayStamp) {
        overlayStamp = stamp
        rebuildOverlays()
    }
    layers.forEach((g, i) => g.visible = visible.has(i))
    outline.visible = !visible.has(0)
    inspect()
    $('time').value = time
    $('clock').textContent = `${time} / 600`
    $('view-label').textContent = `${comparing ? 'Compare · Seed' : stages[stage]} · ${replay.settings.seed}`
    $('stage-number').textContent = `0${stage + 1} / ${stages[stage]}`
    $('stage-title').textContent = copy[stage][0]
    $('stage-copy').textContent = copy[stage][1]
    $('stats').textContent = `${replay.clusters.length} deposits · ${state.mines.length} pits · ${state.time >= 370 && replay.chosen ? 1 : 0} graded disc · ${state.plants.length} plants · ${state.visits.length} landings`
    const empty = []
    if (stage >= 1 && !replay.detected.length)
        empty.push(replay.clusters.length ? 'No deposits in this survey volume. Try another seed or more resources.' : 'No mineral deposits at this abundance. Increase Resources to mine.')
    if (stage >= 3 && !replay.chosen)
        empty.push('No funded, buildable repair site. Terrain remains as mined.')
    if (stage >= 4 && !replay.structures.length)
        empty.push('No suitable planting sites among the sampled locations. Try a different shape or seed.')
    if (stage >= 5 && !state.visits.length)
        empty.push('No visit samples yet. Advance the timeline; if no walkable ground exists, try another shape.')
    $('empty').textContent = empty.join(' ')
    $('compare').disabled = time !== 600
    $('compare').textContent = comparing ? 'Return to End State' : 'Compare to Seed'
    $('compare').setAttribute('aria-pressed', String(comparing))
    $('previous').disabled = time === 0
    $('next').disabled = time === 600
    document.querySelectorAll('[data-stage]').forEach(b => b.setAttribute('aria-current', String(Number(b.dataset.stage) === stage)))
    names.forEach((_, i) => { const check = $(`layer-${i}`); check.checked = visible.has(i); $(`layer-note-${i}`).textContent = visible.has(i) && !layerAvailability(i) ? 'No data at this stage' : ''; })
}
function jump(t) { playing = false; $('play').textContent = 'Play Timeline'; comparing = false; time = t; if (!manualLayers) {
    visible.clear()
    defaults[stageAt(t)].forEach(i => visible.add(i))
} update(); }
names.forEach((name, i) => {
    const label = document.createElement('label')
    label.innerHTML = `<input id="layer-${i}" type="checkbox"><span>${name}<small id="layer-note-${i}"></small></span>`
    label.querySelector('input').addEventListener('change', e => { manualLayers = true; e.target.checked ? visible.add(i) : visible.delete(i); update(); })
    $('toggles').append(label)
})
stages.forEach((name, i) => { const b = document.createElement('button'); b.textContent = name; b.dataset.stage = i; b.insertAdjacentHTML('beforeend', `<small>${stageTimes[i]}</small>`); b.onclick = () => jump(stageTimes[i]); $('stages').append(b); })
$('time').oninput = e => jump(Number(e.target.value))
$('previous').onclick = () => jump([...stageTimes].reverse().find(t => t < time) ?? 0)
$('next').onclick = () => jump(stageTimes.find(t => t > time) ?? 600)
$('play').onclick = () => { if (time === 600)
    jump(0); playing = !playing; comparing = false; $('play').textContent = playing ? 'Pause Timeline' : 'Play Timeline'; }
$('stage-defaults').onclick = () => { manualLayers = false; visible.clear(); defaults[stageAt(comparing ? 0 : time)].forEach(i => visible.add(i)); update(); }
$('compare').onclick = () => { comparing = !comparing; update(); }
$('site').onchange = e => { selected = e.target.value; inspect(); }
$('reset-camera').onclick = () => { camera.position.set(4.125, 2.475, 6.75); controls?.target.set(0, 0, 0); controls?.update(); }
function values() { return { seed: $('seed').value, size: Number($('size').value), shape: Number($('shape').value), material: Number($('material').value), resources: Number($('resources').value) }; }
function readLabels() { const s = values(); $('size-value').textContent = `${s.size.toFixed(2)} × world`; $('shape-value').textContent = shapes[s.shape]; $('material-value').textContent = surfaceKinds[s.material]; $('resources-value').textContent = `${s.resources.toFixed(1)} ×`; }
async function generate() {
    if (busy || !$('settings').reportValidity())
        return
    busy = true
    playing = false
    $('play').textContent = 'Play Timeline'
    $('loading').hidden = false
    host.setAttribute('aria-busy', 'true')
    const settings = values()
    $('settings').querySelectorAll('input,button').forEach(el => el.disabled = true)
    await new Promise(resolve => setTimeout(resolve, 30))
    try {
        replay = buildReplay(settings)
        terrainFrame = null
        overlayStamp = null
        terrain.material?.dispose()
        terrain.material = createTerrainMaterial([], settings.size * VOXEL_WORLD_SIZE, replay.config.surface)
        $('site').replaceChildren(new Option('Choose a site…', ''))
        replay.candidates.forEach(c => $('site').add(new Option(c.id, c.id)))
        replay.clusters.filter(c => !replay.candidates.some(p => p.id === c.id)).forEach(c => $('site').add(new Option(c.id, c.id)))
        selected = ''
        jump(0)
        if (renderer)
            $('loading').hidden = true
    }
    catch (error) {
        $('loading').textContent = `Could not generate this experiment: ${error.message}. Try another configuration.`
    }
    finally {
        busy = false
        host.setAttribute('aria-busy', 'false')
        $('settings').querySelectorAll('input,button').forEach(el => el.disabled = false)
    }
}
$('settings').onsubmit = e => { e.preventDefault(); generate(); }
for (const id of ['size', 'shape', 'material', 'resources']) {
    $(id).oninput = readLabels
    $(id).onchange = generate
}
$('seed').onchange = generate
$('new-seed').onclick = () => { $('seed').value = crypto.getRandomValues(new Uint32Array(1))[0] % 2147483648; generate(); }
if (matchMedia('(max-width:650px)').matches) {
    $('settings').parentElement.open = false
    $('layers').open = false
}
readLabels()
generate()
let last = performance.now(), accumulated = 0
function draw(now) {
    const delta = Math.min(.1, (now - last) / 1000)
    last = now
    if (playing && !busy) {
        accumulated += delta * 15
        if (accumulated >= 1) {
            const next = Math.min(600, time + Math.floor(accumulated))
            accumulated %= 1
            const before = stageAt(time)
            time = next
            if (!manualLayers && stageAt(time) !== before) {
                visible.clear()
                defaults[stageAt(time)].forEach(i => visible.add(i))
            }
            update()
            if (time === 600) {
                playing = false
                $('play').textContent = 'Play Timeline'
            }
        }
    }
    if (renderer && !document.hidden)
        renderer.render(scene, camera)
    animation = requestAnimationFrame(draw)
}
animation = requestAnimationFrame(draw)
addEventListener('pagehide', event => { if (event.persisted)
    return; cancelAnimationFrame(animation); resize?.disconnect(); controls?.dispose(); models.forEach(m => { layers[7].remove(m.object); m.dispose(); }); layers.forEach(disposeGroup); disposeGroup(selectionRing); outline.geometry.dispose(); outline.material.dispose(); kit.dispose(); bots.forEach(b => b.dispose()); renderer?.dispose(); replay = null; })
