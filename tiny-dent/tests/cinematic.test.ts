import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Group, Mesh, PerspectiveCamera, Vector3, type Material } from 'three'
import { createDrifter, drifterPose } from '../src/render/models/drifter'
import { EpisodeSim, SnapshotBank, SNAPSHOT_EVERY } from '../src/cinematic/sim/episodeSim'
import { findSeed, matchesWish } from '../src/cinematic/sim/planetFinder'
import { tuning } from '../src/config/tuning'
import { plantStage } from '../src/systems/structures'
import { frameDrifter } from '../src/cinematic/framing'
import { createDrifterFade } from '../src/cinematic/drifterFade'
import { letterMotion, shovelMotion } from '../src/cinematic/titleMotion'
import { wanderMotion, wanderPose } from '../src/cinematic/wander'
import { planetConfig } from '../src/world/planet'
import { actorAction, actorLanding, actorPosition, cameraAt, cameraPose, residentReveal, drifterAt, drifterOpacity, drifterYaws, easeOf, flightDrift, gestureWeight, moveProgress, defaultOwners, drifterTurn, orbitBetween, validateOwners, simulationTick, type Episode, type Shot } from '../src/cinematic/model'

const episodes: Episode[] = JSON.parse(readFileSync(new URL('../cinematic/data/episodes.json', import.meta.url), 'utf8'))

test('CIN-23: fading the intro preserves helmet depth occlusion and restores every material', () => {
  const model = createDrifter(), fade = createDrifterFade(model.object)
  const parts: { name: string; material: Material }[] = []
  model.object.traverse(node => {
    if (node instanceof Mesh && ['helmet', 'face', 'rim'].includes(node.name)) {
      parts.push({ name: node.name, material: Array.isArray(node.material) ? node.material[0] : node.material })
    }
  })
  assert.equal(parts.length, 3)
  const original = parts.map(part => ({ opacity: part.material.opacity, transparent: part.material.transparent, depthWrite: part.material.depthWrite }))
  try {
    for (const opacity of [0, 0.1, 0.5, 0.9, 1, 0.5, 1]) {
      fade(opacity)
      parts.forEach((part, i) => {
        assert.equal(part.material.depthWrite, true, `${part.name} keeps the recessed visor behind the shell`)
        assert.equal(part.material.opacity, original[i].opacity * opacity)
        if (opacity === 1) assert.equal(part.material.transparent, original[i].transparent)
      })
    }
  } finally { model.dispose() }
})

test('CIN-22: 07 carries Drifter continuously from 06 into a gentle system overview', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const previous = read('a01-06'), overview = read('a01-07-system'), station = read('a01-08-station')
  assert.deepEqual(overview.script.camera.from, previous.script.camera.to)
  assert.equal(overview.script.sim.from, previous.script.sim.to)
  assert.equal(station.script.sim.from, overview.script.sim.to)
  assert.equal(overview.script.drifter.clipStart, (previous.script.drifter.clipStart ?? 0) + previous.duration)
  const { order } = JSON.parse(readFileSync(new URL('../cinematic/data/project.json', import.meta.url), 'utf8'))
  const index = order.indexOf(previous.id)
  assert.deepEqual(order.slice(index, index + 3), [previous.id, overview.id, station.id])
  const camera = new PerspectiveCamera(45, 16 / 9, 0.01, 60), root = new Group()
  const place = (shot: Shot, t: number) => {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
    root.position.set(...shot.script.drifter.from); root.quaternion.identity()
    frameDrifter(shot, t, camera, root)
    return { position: root.position.clone(), rotation: root.quaternion.clone() }
  }
  const before = place(previous, previous.duration), after = place(overview, 0)
  assert.ok(before.position.distanceTo(after.position) < 1e-9 && before.rotation.angleTo(after.rotation) < 1e-7, 'no character jump')
  const at = (t: number) => new Vector3(...cameraPose(overview.script.camera, overview.duration, t, easeOf(overview.script.camera.ease)).position)
  const start = at(0), finish = at(overview.duration), line = finish.clone().sub(start)
  let lastProgress = 0
  for (let t = 0; t <= overview.duration; t += 1 / 60) {
    const offset = at(t).sub(start), progress = offset.dot(line) / line.lengthSq()
    assert.ok(progress >= lastProgress - 1e-9 && progress <= 1 + 1e-9, 'moves directly toward the selected endpoint')
    assert.ok(offset.distanceTo(line.clone().multiplyScalar(progress)) < 1e-8, 'does not detour through an old waypoint')
    lastProgress = progress
  }
  assert.deepEqual(finish.toArray(), overview.script.camera.to.position, 'preserves the selected final frame')
})

test('CIN-20: the short animated title leads into a nearby fading Drifter and the exact opening pose of 01', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const intro = read('a01-00'), next = read('a01-01'), d = intro.script.drifter
  const { order } = JSON.parse(readFileSync(new URL('../cinematic/data/project.json', import.meta.url), 'utf8'))
  assert.deepEqual(order.slice(0, 2), [intro.id, next.id])
  assert.equal(intro.script.title?.text, 'Tiny Dent')
  assert.equal(intro.script.title?.mark, 'tiny-dent', 'uses the homepage shovel wordmark')
  assert.ok(intro.duration <= 5 && d.flight!.at >= 1.3, 'a compact title beat before the approach')
  assert.deepEqual(drifterAt(intro, 1, easeOf(d.ease)), d.from, 'holds the initial pose during the title')
  assert.equal(drifterOpacity(d, d.flight!.at), 0)
  assert.ok(drifterOpacity(d, d.fadeIn!.at + d.fadeIn!.seconds / 2) > 0 && drifterOpacity(d, d.fadeIn!.at + d.fadeIn!.seconds / 2) < 1)
  assert.equal(drifterOpacity(d, intro.duration), 1)
  assert.equal(drifterOpacity(next.script.drifter, 0), 1, 'opacity is restored for 01')
  const view = cameraPose(intro.script.camera, intro.duration, 0, easeOf(intro.script.camera.ease))
  const camera = new PerspectiveCamera(view.fov, 16 / 9, 0.01, 60)
  camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
  const point = new Vector3(...d.from)
  const initialDepth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z
  assert.ok(initialDepth > 1 && initialDepth < 2, 'starts nearby')
  assert.ok(Math.abs(point.project(camera).x) < 1, 'can fade in already inside the frame')
  const end = drifterAt(intro, intro.duration, easeOf(d.ease))
  assert.ok(Math.hypot(...end.map((c, i) => c - next.script.drifter.from[i])) < 1e-9)
  assert.deepEqual(intro.script.camera.to, next.script.camera.from)
  assert.deepEqual(d.face, next.script.drifter.face)
  assert.equal((d.clipStart ?? 0) + intro.duration, next.script.drifter.clipStart)
  assert.ok(Math.abs(d.turn!.at - intro.duration - next.script.drifter.turn!.at) < 1e-9)
  assert.equal(intro.script.sim.to, next.script.sim.from)
  const depths: number[] = [], scales: number[] = []
  for (const share of [0, 0.25, 0.5, 0.75, 1]) {
    const t = d.flight!.at + share * d.flight!.seconds
    const at = new Vector3(...drifterAt(intro, t, easeOf(d.ease)))
    const depth = -at.clone().applyMatrix4(camera.matrixWorldInverse).z
    depths.push(depth); scales.push(1 / depth)
  }
  assert.ok(depths.every((depth, i) => !i || depth < depths[i - 1]), 'approaches the lens throughout the flight')
  assert.ok(Math.abs((scales[2] - scales[0]) / (scales[4] - scales[0]) - 0.5) < 1e-8, 'apparent size grows evenly through the approach')
  assert.ok(Math.abs(flightDrift(d, d.flight!.at + d.flight!.seconds * 0.3).bank) > 0.02, 'the floating approach gently banks')
  const centers: Vector3[] = []
  for (let t = d.fadeIn!.at; t <= intro.duration; t += 1 / 30) {
    centers.push(new Vector3(...drifterAt(intro, t, easeOf(d.ease))).add(new Vector3(0, 0.2, 0)).project(camera))
  }
  const spread = (axis: 'x' | 'y') => Math.max(...centers.map(p => p[axis])) - Math.min(...centers.map(p => p[axis]))
  assert.ok(spread('x') < 0.05 && spread('y') < 0.05, 'fades in on the final framing axis and approaches the lens instead of sliding in from the edge')
  assert.ok(Math.abs(flightDrift(d, intro.duration).bank) < 1e-9 && Math.abs(flightDrift(d, intro.duration).pitch) < 1e-9, 'settles into 01 without a tilt jump')
  for (let t = d.flight!.at; t < intro.duration; t += 1 / 30) {
    const pose = flightDrift(d, t)
    assert.ok(pose.pitch >= 0 && pose.pitch <= 0.025, 'approaches upright with only a slight forward lean')
  }
})

test('CIN-21: the title staggers its letters while the shovel plants, scoops and returns', () => {
  assert.ok(letterMotion(0, 0.15).opacity > letterMotion(6, 0.15).opacity)
  const planted = shovelMotion(0.62), scooped = shovelMotion(0.95)
  assert.ok(planted.y > 0.08 && planted.angle > 0.5, 'the blade presses down at an angle')
  assert.ok(scooped.y < -0.08 && scooped.angle < -0.5 && scooped.x > 0.1, 'the blade scoops upward and out')
  for (const index of [0, 3, 7]) {
    const settled = letterMotion(index, 2.3)
    assert.ok(Math.abs(settled.y) < 1e-4 && Math.abs(settled.xScale - 1) < 1e-4 && Math.abs(settled.yScale - 1) < 1e-4)
  }
  assert.ok(Math.abs(shovelMotion(2.3).y) < 1e-6)
  assert.deepEqual(shovelMotion(1.6), { x: 0, y: 0, angle: 0, squash: 0 })
})

for (const id of ['a01-01', 'a01-06', 'a01-07-system']) test(`${id} keeps the floating Drifter inside the frame with a margin throughout the shot`, () => {
  const shot: Shot = JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const model = createDrifter(), root = new Group(), camera = new PerspectiveCamera(42, 16 / 9, 0.01, 100)
  root.add(model.object)
  model.object.scale.setScalar(tuning.drifter.height / model.height)
  const point = new Vector3()
  try {
    for (let frame = 0; frame <= Math.round(shot.duration * 30); frame++) {
      const t = frame / 30, script = shot.script.drifter
      const at = drifterAt(shot, t, easeOf(script.ease))
      root.position.set(...at)
      const yawTo = (p: [number, number, number]) => Math.atan2(p[0] - at[0], p[2] - at[2])
      const yaws = drifterYaws(yawTo(script.face!), [...(script.turn ? [script.turn] : []), ...(script.turns ?? [])], t, yawTo)
      root.rotation.set(0, yaws.body, 0)
      const pose = drifterPose(script.clip, (script.clipStart ?? 0) + t)
      pose.joints.hips[1] *= 0.25
      pose.joints.neck[1] = pose.joints.neck[1] * 0.25 + yaws.head
      pose.joints.spine[1] += yaws.chest
      if (script.frame?.wander) {
        const wander = script.frame.wander
        wanderPose(pose, t, wanderMotion(t, wander.at, wander.seconds).weight)
      }
      model.apply(pose)
      root.updateMatrixWorld(true)
      const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
      camera.position.set(...view.position)
      camera.fov = view.fov
      camera.lookAt(...view.lookAt)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      frameDrifter(shot, t, camera, root)
      root.updateMatrixWorld(true)
      if (script.frame && !script.frame.from && frame === 0) assert.ok(root.position.distanceTo(new Vector3(...script.from)) < 1e-9, 'no jump at the cut')
      if (script.frame && t >= script.frame.seconds) {
        const center = new Vector3(0, 0.2, 0).applyMatrix4(root.matrixWorld).project(camera)
        if (!script.avoidPlanets && (!script.planetOrbit || t <= script.planetOrbit.at)) {
          assert.ok(Math.abs(center.x - script.frame.x) < 1e-9 && Math.abs(center.y - script.frame.y) < 1e-9, 'holds the upper-right composition before orbiting')
        }
        if (script.frame.lookAt && script.frame.uprightPitch === undefined && !script.frame.faceCamera) {
          const worldCenter = new Vector3(0, 0.2, 0).applyMatrix4(root.matrixWorld)
          const toward = new Vector3(...script.frame.lookAt).sub(worldCenter).normalize()
          const forward = new Vector3(0, 0, 1).applyQuaternion(root.quaternion)
          assert.ok(forward.dot(toward) > 0.999, 'Drifter watches the planet rather than the camera')
        }
      }
      model.object.traverse(node => {
        if (!(node instanceof Mesh) || !node.visible) return
        const vertices = node.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          point.fromBufferAttribute(vertices, i).applyMatrix4(node.matrixWorld).project(camera)
          assert.ok(Math.abs(point.x) < 0.92 && Math.abs(point.y) < 0.92 && point.z > -1 && point.z < 1,
            `${node.name || 'body'} outside safe frame at ${t.toFixed(2)}s: ${point.toArray()}`)
        }
      })
    }
  } finally { model.dispose() }
})

test('CIN-24: camera and Drifter slowly orbit the planet in opposite directions in 06', () => {
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-06.json', import.meta.url), 'utf8'))
  const orbit = shot.script.drifter.planetOrbit!
  const camera = new PerspectiveCamera(45, 16 / 9, 0.01, 60), root = new Group()
  const points = [orbit.at, orbit.at + orbit.seconds / 2, shot.duration].map(t => {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
    frameDrifter(shot, t, camera, root)
    return { camera: camera.position.clone(), drifter: new Vector3(0, 0.2, 0).applyQuaternion(root.quaternion).add(root.position) }
  })
  const yaw = (v: Vector3) => Math.atan2(v.x, v.z)
  const cameraTurn = yaw(points[2].camera) - yaw(points[0].camera)
  const drifterTurn = yaw(points[2].drifter) - yaw(points[0].drifter)
  assert.ok(cameraTurn > 0.15 && drifterTurn < -0.15, 'opposite orbit directions')
  for (const point of points) {
    assert.ok(Math.abs(point.camera.length() - points[0].camera.length()) < 1e-8, 'camera holds its distance after pulling back')
    assert.ok(Math.abs(point.drifter.length() - points[0].drifter.length()) < 1e-8, 'Drifter follows a real orbit around the planet')
  }
})

test('CIN-17: the deleted Pebble cutaway is absent from A01', () => {
  const { order } = JSON.parse(readFileSync(new URL('../cinematic/data/project.json', import.meta.url), 'utf8'))
  assert.ok(!order.includes('a01-03-pebbles'))
  assert.equal(order[order.indexOf('a01-03-push-far') + 1], 'a01-04')
})

function fingerprint(sim: EpisodeSim) {
  const world = sim.world.captureSim()
  let hash = 0
  for (let i = 0; i < world.density.length; i += 1) hash = (hash * 31 + Math.round(world.density[i] * 1e6)) | 0
  for (let i = 0; i < world.wear.length; i += 1) hash = (hash * 31 + Math.round(world.wear[i] * 1e6)) | 0
  const state = sim.store.getState()
  return { tick: sim.tick, hash, state: JSON.stringify(state), clock: sim.registry.clock.getState().tick }
}

test('CIN-01: every stored episode seed still matches what it asked for', () => {
  for (const episode of episodes) {
    if (episode.wish === 'home') { assert.deepEqual(planetConfig(episode.seed), tuning.planets.home, episode.id); continue }
    assert.ok(matchesWish(episode.seed, episode.wish), `${episode.id}: ${episode.seed}`)
    assert.equal(findSeed(episode.wish), episode.seed, `${episode.id} is the first match`)
  }
})

test('CIN-02: a tick reached by scrubbing back and forth equals the same tick played straight through', () => {
  const episode = { ...episodes.find(e => e.id === 'fur-gardeners')!, length: SNAPSHOT_EVERY * 2 + 400 }
  const straight = new EpisodeSim(episode)
  while (straight.tick < episode.length) straight.step()
  const bank = new SnapshotBank()
  const scrubbed = new EpisodeSim(episode, bank)
  scrubbed.seek(SNAPSHOT_EVERY + 700)
  scrubbed.seek(300)
  scrubbed.seek(SNAPSHOT_EVERY * 2 + 100)
  scrubbed.seek(SNAPSHOT_EVERY - 5)
  scrubbed.seek(episode.length)
  const a = fingerprint(straight), b = fingerprint(scrubbed)
  assert.equal(b.tick, a.tick)
  assert.equal(b.hash, a.hash, 'same ground')
  assert.equal(b.clock, a.clock)
  assert.equal(b.state, a.state, 'same run state')
})

test('CIN-03: each channel has exactly one owner', () => {
  assert.deepEqual(validateOwners(defaultOwners()), [])
  assert.ok(validateOwners({ ...defaultOwners(), camera: 'both' }).length > 0)
  const { sim: _sim, ...missing } = defaultOwners()
  assert.ok(validateOwners(missing).length > 0)
})

test('CIN-05: a scripted camera move goes round the planet, never through it', () => {
  const from: [number, number, number] = [3, 0.5, 1], to: [number, number, number] = [-2.5, 0.4, -1.6]
  for (let i = 0; i <= 20; i++) {
    const p = orbitBetween(from, to, i / 20)
    const expected = Math.hypot(...from) + (Math.hypot(...to) - Math.hypot(...from)) * i / 20
    assert.ok(Math.abs(Math.hypot(...p) - expected) < 1e-9)
  }
  assert.deepEqual(orbitBetween(from, to, 0).map(c => +c.toFixed(9)), from)
  assert.deepEqual(orbitBetween(from, to, 1).map(c => +c.toFixed(9)), to)
})

test('CIN-05: the camera orbits its moving look-at; a pure sideways move stays a sideways move', () => {
  const key = (position: [number, number, number], lookAt: [number, number, number]) => ({ position, lookAt, fov: 40 })
  const at = cameraAt(key([1, 0, 2], [1, 0, 1]), key([0.8, 0, 2], [0.8, 0, 1]), 0.5, [0.9, 0, 1])
  assert.deepEqual(at.map(c => +c.toFixed(9)), [0.9, 0, 2])
})

test('CIN-09: in a Drifter turn the head leads, then the upper body, then the whole body', () => {
  const early = drifterTurn(1, 4)
  assert.ok(early.head > early.chest && early.chest >= early.body)
  assert.deepEqual(drifterTurn(-1, 4), { head: 0, chest: 0, body: 0 })
  assert.deepEqual(drifterTurn(4, 4), { head: 1, chest: 1, body: 1 })
})

test('CIN-10: a shot actor flies from its start to its station on the shot clock, then only bobs', () => {
  const actor = { id: 'miner', role: 'miner' as const, from: [0, 1, 2] as [number, number, number], to: [1, 1, 0] as [number, number, number], at: 0.5, seconds: 1, ease: 'none', face: [0, 0, 0] as [number, number, number] }
  const linear = (x: number) => x
  const near = (a: number[], b: number[], tolerance: number) => a.every((c, i) => Math.abs(c - b[i]) <= tolerance)
  assert.ok(near(actorPosition(actor, 0, linear), actor.from, 0.0061), 'waits at its start before `at`')
  assert.ok(near(actorPosition(actor, 1, linear), [0.5, 1, 1], 0.0061), 'halfway at the middle of its flight')
  for (const t of [1.5, 2, 3.7]) assert.ok(near(actorPosition(actor, t, linear), actor.to, 0.0061), 'holds its station after arriving')
  assert.deepEqual(actorPosition(actor, 1.2, linear), actorPosition(actor, 1.2, linear), 'the same time gives the same place')
})

test('CIN-10: A01-02 starts exactly where A01-01 ends', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const a = read('a01-01'), b = read('a01-02')
  // One camera move spans the cut: same keys and easing, timing shifted by A01-01's length.
  assert.deepEqual({ ...b.script.camera, start: 0 }, { ...a.script.camera, start: 0 })
  assert.equal(b.script.camera.start, +((a.script.camera.start ?? 0) - a.duration).toFixed(3))
  // Position and speed match across the cut.
  const sine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2
  const place = (shot: Shot, t: number) => cameraPose(shot.script.camera, shot.duration, t, sine).position
  const dt = 1e-4
  const end = place(a, a.duration), start = place(b, 0)
  assert.ok(Math.hypot(...end.map((c, i) => c - start[i])) < 1e-9, 'same place at the cut')
  const before = place(a, a.duration - dt).map((c, i) => (end[i] - c) / dt), after = place(b, dt).map((c, i) => (c - start[i]) / dt)
  assert.ok(Math.hypot(...before) > 0.05, 'the camera is already moving at the cut')
  assert.ok(Math.hypot(...before.map((c, i) => c - after[i])) < 0.02 * Math.hypot(...before), 'same speed either side of the cut')
  assert.deepEqual(b.script.drifter.from, a.script.drifter.to)
  assert.deepEqual(b.script.drifter.face, a.script.drifter.face)
  assert.equal(b.script.drifter.turn!.at, +(a.script.drifter.turn!.at - a.duration).toFixed(3))
  assert.equal(b.script.drifter.turn!.seconds, a.script.drifter.turn!.seconds)
  assert.equal(b.script.drifter.clipStart, +((a.script.drifter.clipStart ?? 0) + a.duration).toFixed(3))
  assert.equal(b.script.actors?.length, 4)
})

for (const take of ['a01-03-push-far']) test(`CIN-11: the one-take ${take} starts exactly where A01-02 ends, on the same run and tick`, () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const a = read('a01-02'), b = read(take)
  assert.equal(b.episode, a.episode)
  assert.equal(b.script.sim.from, a.script.sim.to, 'no jump in the run at the cut')
  assert.deepEqual(b.script.camera.from, a.script.camera.to)
  assert.deepEqual(b.script.drifter.from, a.script.drifter.to)
  assert.equal(b.script.drifter.turn!.at, +(a.script.drifter.turn!.at - a.duration).toFixed(3))
  assert.equal(b.script.drifter.clipStart, +((a.script.drifter.clipStart ?? 0) + a.duration).toFixed(3))
  // The crew sets off one after another (CIN-13 checks it starts where A01-02 left it).
  const trails = b.script.actors!.map(x => x.trail ?? 0)
  assert.ok(trails.every((trail, i) => i === 0 || trail > trails[i - 1]), 'staggered')
})

test('CIN-13: a later Drifter turn changes nothing before it starts, and stacks on the earlier one after', () => {
  const yawTo = (p: [number, number, number]) => Math.atan2(p[0], p[2])
  const first = { at: -1, seconds: 2, toward: [1, 0, 0] as [number, number, number] }
  const second = { at: 1.5, seconds: 1, toward: [0, 0, -1] as [number, number, number] }
  for (const t of [0, 0.5, 1.4]) assert.deepEqual(drifterYaws(0, [first, second], t, yawTo), drifterYaws(0, [first], t, yawTo))
  const done = drifterYaws(0, [first, second], 10, yawTo)
  assert.ok(Math.abs(Math.cos(done.body) - Math.cos(Math.PI)) < 1e-9 && Math.abs(done.chest) < 1e-9 && Math.abs(done.head) < 1e-9)
})

test('CIN-13: a crew flying with the Drifter starts where A01-02 left it', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const a = read('a01-02'), b = read('a01-03-push-far')
  const d = b.script.drifter
  const drifterPath = (t: number) => drifterAt(b, t, easeOf(d.ease))
  for (const actor of b.script.actors!) {
    assert.ok(actor.trail !== undefined, `${actor.id} flies with the Drifter`)
    const prev = a.script.actors!.find(x => x.id === actor.id)!
    const start = actorPosition(actor, 0, easeOf(actor.ease), drifterPath), before = actorPosition(prev, a.duration, easeOf(prev.ease))
    assert.ok(Math.hypot(...start.map((c, i) => c - before[i])) < 0.002, `${actor.id} does not jump at the cut`)
  }
})

test('CIN-14: actor cues and Drifter gestures follow the shot clock', () => {
  const actor = { id: 'leveler', role: 'builder' as const, from: [0, 0, 0] as [number, number, number], to: [0, 0, 0] as [number, number, number], at: 0, seconds: 1, ease: 'none', face: [0, 0, 1] as [number, number, number],
    lights: [{ at: 0.5, state: 'move' as const }],
    moves: [{ kind: 'hop' as const, at: 0.5, seconds: 0.3, amount: 0.03 }, { kind: 'lean' as const, at: 1.4, seconds: 0.3, amount: 0.35 }],
    turn: { at: 0.45, seconds: 0.35, toward: [1, 0, 0] as [number, number, number] } }
  assert.deepEqual(actorAction(actor, 0.4), { lift: 0, lean: 0, light: 'idle', turned: 0 })
  const hop = actorAction(actor, 0.65)
  assert.equal(hop.light, 'move')
  assert.ok(Math.abs(hop.lift - 0.03) < 1e-9, 'top of the hop halfway through it')
  assert.equal(actorAction(actor, 0.9).lift, 0, 'back down after the hop')
  assert.ok(Math.abs(actorAction(actor, 3).lean - 0.35) < 1e-9 && actorAction(actor, 3).turned === 1, 'the lean and the turn hold')
  const wave = { clip: 'wave' as const, at: 0.25, seconds: 1.1 }
  assert.equal(gestureWeight(wave, 0.2), 0)
  assert.equal(gestureWeight(wave, 0.8), 1)
  assert.equal(gestureWeight(wave, 1.4), 0)
  assert.ok(gestureWeight(wave, 1.25) > 0 && gestureWeight(wave, 1.25) < 1, 'fades out')
})

test('CIN-14: A01-04 carries on from A01-03: same view, run, places and clocks', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const a = read('a01-03-push-far'), b = read('a01-04')
  assert.deepEqual(b.script.camera.from, a.script.camera.to, 'no cut: the camera starts on the last view of A01-03')
  assert.equal(b.episode, a.episode)
  assert.equal(b.script.sim.from, a.script.sim.to)
  assert.deepEqual(b.script.drifter.from, a.script.drifter.to)
  assert.equal(b.script.drifter.clipStart, +((a.script.drifter.clipStart ?? 0) + a.duration).toFixed(3))
  const d = a.script.drifter
  const drifterPath = (t: number) => drifterAt(a, t, easeOf(d.ease))
  for (const actor of b.script.actors!) {
    const prev = a.script.actors!.find(x => x.id === actor.id)!
    const before = actorPosition(prev, a.duration, easeOf(prev.ease), drifterPath), after = actorPosition(actor, 0, easeOf(actor.ease))
    assert.ok(Math.hypot(...before.map((c, i) => c - after[i])) < 1e-3, `${actor.id} keeps its place`)
  }
})

test('CIN-15: a curved flight starts and ends where a straight one would, bending toward its via point', () => {
  const straight = { id: 'x', role: 'miner' as const, from: [0, 0, 0] as [number, number, number], to: [2, 0, 0] as [number, number, number], at: 0, seconds: 1, ease: 'none', face: [0, 0, 1] as [number, number, number] }
  const curved = { ...straight, via: [1, 1, 0] as [number, number, number] }
  const linear = (x: number) => x
  const near = (a: number[], b: number[]) => Math.hypot(...a.map((c, i) => c - b[i])) < 0.0061
  assert.ok(near(actorPosition(curved, 0, linear), straight.from) && near(actorPosition(curved, 1, linear), straight.to))
  assert.ok(actorPosition(curved, 0.5, linear)[1] > 0.4, 'halfway it is lifted toward the via point')
})

test('CIN-15: A01-05 carries on from A01-04 and lands the crew on four separate spots', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const a = read('a01-04'), b = read('a01-05')
  assert.deepEqual(b.script.camera.from, a.script.camera.to)
  assert.equal(b.script.sim.from, a.script.sim.to)
  assert.deepEqual(b.script.drifter.from, a.script.drifter.to)
  for (const actor of b.script.actors!) {
    const before = a.script.actors!.find(x => x.id === actor.id)!
    assert.ok(Math.hypot(...actorPosition(before, a.duration, x => x).map((c, i) => c - actorPosition(actor, 0, x => x)[i])) < 1e-3, `${actor.id} sets off from where it was`)
  }
  const ends = b.script.actors!.map(x => x.to)
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) assert.ok(Math.hypot(...ends[i].map((c, k) => c - ends[j][k])) > 0.4, 'separate landing spots')
})

test('CIN-16: through A01 the camera never stops at a join: same place and same speed either side', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const order = ['a01-01', 'a01-02', 'a01-03-push-far', 'a01-04', 'a01-05', 'a01-06'].map(read)
  const none = (x: number) => x, dt = 1e-4
  for (let i = 0; i + 1 < order.length; i++) {
    const a = order[i], b = order[i + 1]
    const at = (s: Shot, t: number) => cameraPose(s.script.camera, s.duration, t, none).position
    const end = at(a, a.duration), start = at(b, 0)
    assert.ok(Math.hypot(...end.map((c, k) => c - start[k])) < 1e-6, `${a.id} → ${b.id}: same place`)
    const va = end.map((c, k) => (c - at(a, a.duration - dt)[k]) / dt), vb = at(b, dt).map((c, k) => (c - start[k]) / dt)
    assert.ok(Math.hypot(...va) > 0.05, `${a.id} → ${b.id}: still moving at the join`)
    assert.ok(Math.hypot(...va.map((c, k) => c - vb[k])) < 0.02 * Math.hypot(...va), `${a.id} → ${b.id}: same speed`)
  }
})

test('CIN-19: the landing flows into real-time work before accelerating, with the Drifter still floating', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const a = read('a01-05'), b = read('a01-06')
  assert.ok(b.script.drifter.visible, 'Drifter does not disappear on the cut')
  assert.deepEqual(b.script.drifter.from, a.script.drifter.to)
  assert.equal(b.script.drifter.clipStart, (a.script.drifter.clipStart ?? 0) + a.duration)
  const turns = (shot: Shot) => [shot.script.drifter.turn!, ...(shot.script.drifter.turns ?? [])]
  assert.deepEqual(turns(b).map(turn => ({ ...turn, at: +(turn.at + a.duration).toFixed(4) })), turns(a))
  for (const actor of a.script.actors!) {
    assert.equal(actorLanding(actor, 0), 0)
    assert.equal(actorLanding(actor, a.duration), 1, 'surface orientation is reached before the handoff')
    const end = actorPosition(actor, a.duration, easeOf(actor.ease))
    assert.ok(Math.hypot(...end.map((c, i) => c - actor.to[i])) < 1e-9, 'the hover bob has settled')
  }
  const tick = (t: number) => simulationTick(b.script.sim, b.duration, t)
  assert.equal(tick(0), a.script.sim.to)
  assert.equal(tick(1), a.script.sim.to + 30, 'the first second stays at normal speed')
  assert.equal(tick(b.duration), b.script.sim.to)
  const dt = 1e-4, speed = (t: number) => (tick(t + dt) - tick(t)) / dt
  assert.ok(Math.abs(speed(0) - 30) < 1e-6)
  assert.ok(speed(2) > speed(1) && speed(3) > speed(2))
  assert.ok(Math.abs(speed(4 - dt) - speed(4)) < 0.01, 'acceleration eases into the time-lapse')
})

test('CIN-18: A01-06 hands the landed crew to real work and transforms the planet', () => {
  const read = (id: string): Shot => JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8'))
  const previous = read('a01-05'), shot = read('a01-06')
  const episode = episodes.find(e => e.id === shot.episode)!
  assert.equal(shot.script.sim.from, previous.script.sim.to)
  assert.deepEqual(shot.script.camera.from, previous.script.camera.to)
  assert.equal(shot.script.actors?.length, 0, 'the working crew comes from the simulation')
  assert.ok(shot.script.residentReveal?.release, 'the opening emergence hands residents back to the real habitat')
  assert.equal(residentReveal(shot.script.residentReveal!, 'resident-2', 3), undefined)
  assert.ok(episode.length >= shot.script.sim.to)
  assert.ok(shot.script.sim.to - shot.script.sim.from > shot.duration * 30 * 10, 'accelerated simulation')
  const sim = new EpisodeSim(episode)
  sim.seek(shot.script.sim.from)
  const first = sim.store.getState()
  const crew = { miner: first.robots, gardener: first.gardeners, rigger: first.riggers, builder: first.builders }
  for (const actor of previous.script.actors!) {
    assert.equal(crew[actor.role].length, 1, 'one real robot of each role')
    const at = crew[actor.role][0].position
    assert.ok(Math.hypot(...at.map((c, i) => c - actor.to[i])) < 0.1, `${actor.role} starts at its landing spot`)
  }
  assert.equal(first.structures.length, 0)
  assert.equal(first.depot?.stationBuilt, false)
  const before = sim.world.captureSim().density.slice()
  sim.seek(900)
  const early = sim.store.getState()
  assert.ok(early.residents.some(r => r.state === 'hiding'), 'residents retreat from real disturbance')
  assert.ok(early.structures.some(s => s.kind === 'plant' && plantStage(s, early.simTick) > 0), 'planted seedlings grow')
  sim.seek(shot.script.sim.to)
  const done = sim.store.getState()
  assert.ok(done.robots[0].collectedMinerals > 0, 'Miner actually excavates and collects')
  assert.ok(done.builders[0].done > 0, 'Leveler actually changes terrain')
  assert.ok(done.gardeners[0].placed > 0 && done.riggers[0].placed > 0)
  assert.ok(done.depot?.stationBuilt && done.depot.warehouseBuilt, 'real station and warehouse are built')
  assert.ok(done.structures.some(s => s.kind === 'antenna'))
  const plants = done.structures.filter(s => s.kind === 'plant')
  assert.ok(plants.length > early.structures.filter(s => s.kind === 'plant').length, 'vegetation spreads across the planet')
  assert.ok(plants.some(s => plantStage(s, done.simTick) === tuning.structures.stages - 1), 'plants reach maturity')
  const after = sim.world.captureSim().density
  assert.ok(after.some((value, i) => value !== before[i]), 'the drawn terrain density actually changes')
  assert.ok(done.residents.some(r => r.state === 'peeking'), 'residents emerge again')
  const end = cameraPose(shot.script.camera, shot.duration, shot.duration, easeOf(shot.script.camera.ease))
  assert.ok(Math.hypot(...end.position) > 7 && Math.hypot(...end.lookAt) < 1e-8, 'ends with the whole planet in view')
})
