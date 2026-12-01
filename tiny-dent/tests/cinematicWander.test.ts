import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { createDrifter, drifterPose } from '../src/render/models/drifter'
import { wanderMotion, wanderPose } from '../src/cinematic/wander'
import { frameDrifter } from '../src/cinematic/framing'
import { cameraPose, easeOf, type Shot } from '../src/cinematic/model'

const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-07-system.json', import.meta.url), 'utf8'))

test('the upper roaming path has lateral and depth drift, and faces the camera before the approach', () => {
  const camera = new PerspectiveCamera(45, 16 / 9, 0.01, 100), root = new Group()
  const samples = Array.from({ length: 90 }, (_, i) => wanderMotion(i / 12, 0, 7.5))
  assert.ok(samples.some(p => p.x < -0.02) && samples.some(p => p.x > 0.02))
  assert.ok(samples.some(p => p.depth < -0.02) && samples.some(p => p.depth > 0.02))
  assert.ok(samples.some(p => p.yaw < -0.04) && samples.some(p => p.yaw > 0.12))
  for (let t = 4.6; t <= shot.duration; t += 1 / 60) {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
    frameDrifter(shot, t, camera, root)
    const center = new Vector3(0, 0.2, 0).applyQuaternion(root.quaternion).add(root.position)
    const forward = new Vector3(0, 0, 1).applyQuaternion(root.quaternion)
    assert.ok(forward.dot(camera.position.clone().sub(center).normalize()) > 0.93, 'the visor faces the lens before the close-up')
    assert.ok(center.clone().project(camera).y > -0.03, 'approaches from the upper part of the composition')
  }
})

test('the relaxed roaming pose keeps shoulders, elbows and wrists connected throughout the shot', () => {
  const model = createDrifter(), torso = model.object.getObjectByName('torso') as Mesh
  const vertices = torso.geometry.getAttribute('position'), point = new Vector3()
  try {
    for (let t = 0; t <= shot.duration; t += 1 / 30) {
      const pose = drifterPose('drift', (shot.script.drifter.clipStart ?? 0) + t)
      const weight = wanderMotion(t, 0, 7.5).weight
      wanderPose(pose, t, weight)
      model.apply(pose); model.object.updateMatrixWorld(true)
      for (const side of ['L', 'R'] as const) {
        const shoulder = model.joints[`shoulder${side}`], elbow = model.joints[`elbow${side}`], wrist = model.joints[`wrist${side}`]
        const sleeve = torso.worldToLocal(shoulder.localToWorld(new Vector3(0, -0.08, 0)))
        let nearest = Infinity
        for (let i = 0; i < vertices.count; i++) nearest = Math.min(nearest, point.fromBufferAttribute(vertices, i).distanceTo(sleeve))
        assert.ok(nearest < 0.155, `sleeve joins the torso at ${t.toFixed(2)}`)
        assert.ok(shoulder.localToWorld(new Vector3(0, -0.5, 0)).distanceTo(elbow.localToWorld(new Vector3(0, -0.06, 0))) < 0.288, 'elbow capsules overlap')
        assert.ok(elbow.localToWorld(new Vector3(0, -0.38, 0)).distanceTo(wrist.localToWorld(new Vector3(0, -0.035, 0))) < 0.233, 'glove joins the sleeve')
      }
    }
  } finally { model.dispose() }
})
