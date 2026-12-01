import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { PerspectiveCamera, Vector3 } from 'three'
import { burrowSites } from '../src/world/planet'
import { cameraPose, easeOf, residentReveal, type Shot } from '../src/cinematic/model'

const shots: Shot[] = ['a01-03-push-far', 'a01-04', 'a01-05', 'a01-06'].map(id =>
  JSON.parse(readFileSync(new URL(`../cinematic/data/shots/${id}.json`, import.meta.url), 'utf8')))

test('03 introduces real creatures and their emergence carries continuously through 04, 05 and 06', () => {
  const hero = 'resident-2'
  assert.ok(residentReveal(shots[0].script.residentReveal!, hero, 1)!.out < 0.1)
  assert.equal(residentReveal(shots[0].script.residentReveal!, hero, shots[0].duration)!.out, 1)
  for (let i = 0; i < shots.length - 1; i++) {
    const before = residentReveal(shots[i].script.residentReveal!, hero, shots[i].duration)!
    const after = residentReveal(shots[i + 1].script.residentReveal!, hero, 0)!
    for (const key of ['out', 'lift', 'yaw', 'weight'] as const) {
      assert.ok(Math.abs(before[key] - after[key]) < 1e-12, 'no disappearance or restarted rise across a cut')
    }
    assert.equal(shots[i].script.residentTime! + shots[i].duration, shots[i + 1].script.residentTime)
  }
  const cue = shots[3].script.residentReveal!
  const half = residentReveal(cue, hero, 2)!
  assert.ok(half.weight > 0 && half.weight < 1)
  assert.equal(residentReveal(cue, hero, 2.5), undefined, 'normal work, retreat and roaming resume')
})

test('the main burrow stays on the visible side of the camera from arrival through the 06 orbit', () => {
  const burrow = burrowSites('1380').find(burrow => burrow.id === 'burrow-0-2')!
  const point = new Vector3(...burrow.mouth).addScaledVector(new Vector3(...burrow.mouth).normalize(), 0.04)
  const camera = new PerspectiveCamera(45, 16 / 9, 0.01, 100)
  for (const shot of shots) {
    const times = shot === shots[0] ? [shot.duration] : Array.from({ length: 17 }, (_, i) => shot.duration * i / 16)
    for (const t of times) {
      const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
      camera.position.set(...view.position); camera.fov = view.fov; camera.lookAt(...view.lookAt)
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(true)
      const screen = point.clone().project(camera)
      assert.ok(Math.abs(screen.x) < 0.9 && Math.abs(screen.y) < 0.9 && screen.z < 1, `${shot.id} includes the real burrow at ${t}`)
      assert.ok(point.clone().normalize().dot(camera.position.clone().sub(point).normalize()) > 0.15, 'the burrow stays on the near hemisphere')
    }
  }
})
