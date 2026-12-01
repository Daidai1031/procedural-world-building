import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { preparePlayback, playbackEpisodes } from '../src/cinematic/preload'
import { bakeStep, simFor } from '../src/cinematic/sim/cache'
import { cameraPose, easeOf, type Episode, type Shot } from '../src/cinematic/model'
import { frameDrifter } from '../src/cinematic/framing'
import { flightObstacles } from '../src/cinematic/drifterAvoidance'
import { PlanetWorld } from '../src/world/planet'

const episode: Episode = { id: 'preparation-tail', title: 'Preparation', seed: '1380', wish: 'home', strategy: '', actions: [], length: 75 }

test('playback waits for every simulation tick, then terrain/material readiness, and supports cancellation', async () => {
  const calls: string[] = [], ticks = new Map<string, number>()
  let ready = false
  const completed = await preparePlayback({ episodes: [episode, { ...episode, id: 'second', length: 45 }],
    bake: ep => { const tick = Math.min(ep.length, (ticks.get(ep.id) ?? 0) + 30); ticks.set(ep.id, tick); calls.push(ep.id); return tick },
    frame: async () => { assert.equal(ready, false) },
    ready: async () => { assert.equal(ticks.get(episode.id), 75); assert.equal(ticks.get('second'), 45); ready = true },
    progress: (done, total) => { if (done === total) assert.equal(ready, true) }, cancelled: () => false,
  })
  assert.equal(completed, true)
  assert.deepEqual(calls, ['preparation-tail', 'preparation-tail', 'preparation-tail', 'second', 'second'])
  let cancelled = false
  assert.equal(await preparePlayback({ episodes: [episode], bake: () => 30, frame: async () => { cancelled = true },
    ready: async () => assert.fail('cancelled preparation must not release playback'), progress: () => {}, cancelled: () => cancelled }), false)
})

test('prebaking includes the tail after the last snapshot boundary', () => {
  let tick = 0
  while (tick < episode.length) tick = bakeStep(episode, 12)
  assert.equal(tick, 75)
  assert.equal(simFor(episode).baker!.tick, 75)
})

test('preparation includes the developing satellites but leaves untouched worlds alone', () => {
  const episodes: Episode[] = JSON.parse(readFileSync(new URL('../cinematic/data/episodes.json', import.meta.url), 'utf8'))
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-07-system.json', import.meta.url), 'utf8'))
  const plan = playbackEpisodes([shot, shot], episodes)
  assert.equal(plan.length, 6)
  assert.equal(new Set(plan.map(ep => ep.id)).size, 6)
})

test('cinematic terrain commits complete, full-detail chunks after an edit', () => {
  const world = new PlanetWorld('1380')
  world.setLodCamera({ x: 15, y: 10, z: 20 }, Infinity)
  assert.ok(world.chunks.some(chunk => chunk.level > 0))
  world.edit('dig', { x: 0, y: 3, z: 2 }, 0.38)
  assert.ok(world.dirtyChunkCount > 0)
  world.remeshDirty(Infinity)
  world.useFullDetail()
  assert.equal(world.dirtyChunkCount, 0)
  assert.ok(world.chunks.every(chunk => chunk.level === 0))
  assert.equal(world.useFullDetail(), false)
})

test('Drifter curves around every world, stays clear with his whole body, and scrubs deterministically', () => {
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-07-system.json', import.meta.url), 'utf8'))
  const obstacles = flightObstacles('1380'), root = new Group(), camera = new PerspectiveCamera(45, 16 / 9, 0.01, 100)
  const sample = (t: number) => {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
    root.position.set(...shot.script.drifter.from); root.quaternion.identity()
    frameDrifter(shot, t, camera, root)
    return new Vector3(0, 0.2, 0).applyQuaternion(root.quaternion).add(root.position)
  }
  let previousVelocity: Vector3 | null = null
  const dt = 1 / 240
  for (let t = dt; t <= shot.duration - dt; t += dt) {
    const position = sample(t), velocity = sample(t + dt).sub(sample(t - dt)).divideScalar(2 * dt)
    for (const obstacle of obstacles) assert.ok(position.distanceTo(obstacle.center) > obstacle.radius + 0.5, 'whole body clears the surface')
    if (previousVelocity) assert.ok(velocity.distanceTo(previousVelocity) < 0.5, `no sudden velocity change while passing a planet at ${t.toFixed(3)}`)
    previousVelocity = velocity
  }
  const middle = sample(3.25)
  sample(7); sample(0)
  assert.ok(sample(3.25).distanceTo(middle) < 1e-12)
})

test('07 finishes with Drifter in front of the camera, near the frame center, upright and unobscured', () => {
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-07-system.json', import.meta.url), 'utf8'))
  const camera = new PerspectiveCamera(45, 16 / 9, 0.01, 100), root = new Group(), obstacles = flightObstacles('1380')
  for (let t = 6.8; t <= shot.duration; t += 1 / 120) {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
    frameDrifter(shot, t, camera, root)
    const center = new Vector3(0, 0.2, 0).applyQuaternion(root.quaternion).add(root.position)
    const local = center.clone().applyMatrix4(camera.matrixWorldInverse), screen = center.clone().project(camera)
    assert.ok(Math.abs(local.z + 1.65) < 0.06, 'approaches the lens for a larger foreground character')
    assert.ok(Math.abs(screen.x + 0.24) < 0.04 && Math.abs(screen.y - 0.06) < 0.03, 'floats slightly above the frame center')
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
    const forward = new Vector3(0, 0, 1).applyQuaternion(root.quaternion)
    assert.ok(forward.dot(camera.position.clone().sub(center).normalize()) > 0.98, 'already faces the lens in the close-up')
    assert.ok(Math.abs(forward.dot(up)) <= Math.sin(0.16) + 1e-8, 'body pitch stays restrained')
    assert.ok(Math.abs(root.quaternion.length() - 1) < 1e-10)
    assert.deepEqual(root.scale.toArray(), [1, 1, 1], 'framing preserves rigid proportions')
    const ray = center.clone().sub(camera.position), span = ray.lengthSq()
    for (const obstacle of obstacles) {
      const along = Math.max(0, Math.min(1, obstacle.center.clone().sub(camera.position).dot(ray) / span))
      const nearest = camera.position.clone().addScaledVector(ray, along)
      assert.ok(nearest.distanceTo(obstacle.center) > obstacle.radius + 0.1, 'a planet cannot hide the final character')
    }
  }
})
