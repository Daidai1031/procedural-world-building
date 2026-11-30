import { defaultAppearance, type Badge, type Expression } from '../src/content/contractor'
import { useContractor } from '../src/state/contractor'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Color, Line3, Mesh, Vector3, type MeshStandardMaterial, type Object3D } from 'three'
import { palette } from '../src/config/palette'
import { tuning } from '../src/config/tuning'
import { eyeHeight } from '../src/systems/exploration'
import { restingMind, stepDrifterMind, uprightDirection } from '../src/systems/drifter'
import {
  walkLeg, walkStride, bakeDrifterClips, createDrifter, drifterClipInfo, drifterClipNames, drifterJoints, drifterPose, type DrifterJoint,
} from '../src/render/models/drifter'

// D-064: the Quiet Drifter is built from the turnaround sheet and its poses land where the sheet and the clips say.
const box = new Box3()
const lowest = (object: Object3D, direct = false) => {
  let min = Infinity
  const meshes = direct ? object.children : (() => { const all: Object3D[] = []; object.traverse((child) => all.push(child)); return all })()
  for (const child of meshes) if (child instanceof Mesh && child.visible) { box.setFromObject(child, true); min = Math.min(min, box.min.y) }
  return min
}

test('the Drifter is 4.0 heads tall, stands on the origin and uses palette colors only', () => {
  const drifter = createDrifter()
  drifter.apply(drifterPose('idle', 0))
  box.setFromObject(drifter.object, true)
  assert.ok(Math.abs(box.max.y - 4) < 0.02, `top at ${box.max.y}`)
  assert.ok(Math.abs(box.min.y) < 0.02, `soles at ${box.min.y}`)
  const allowed = new Set(Object.values(palette.drifter).map((hex) => new Color(hex).getHexString()))
  let meshes = 0
  drifter.object.traverse((child) => {
    if (!(child instanceof Mesh)) return
    meshes += 1
    const color = (child.material as MeshStandardMaterial).color.getHexString()
    assert.ok(allowed.has(color), `${child.name || 'a part'} uses #${color}`)
  })
  assert.ok(meshes <= 70, `draws ${meshes} meshes`)
  for (const name of drifterJoints) assert.ok(drifter.joints[name], `joint ${name}`)
  // Scaled for the game, he stands taller than the residents, so his eyes sit above the walker's eye line.
  const scale = tuning.drifter.height / drifter.height
  // 2026-11-29: made smaller (0.38 to 0.32) at the author's request; still taller than any resident (about 0.2 to 0.26).
  assert.ok(tuning.drifter.height > 0.3)
  assert.ok(drifter.eyeLine * scale > eyeHeight)
  drifter.dispose()
})

test('every clip loops without a seam', () => {
  for (const clip of drifterClipNames) {
    const { duration } = drifterClipInfo[clip]
    const start = drifterPose(clip, 0), end = drifterPose(clip, duration)
    for (const name of drifterJoints) start.joints[name].forEach((value, axis) =>
      assert.ok(Math.abs(value - end.joints[name][axis]) < 1e-6, `${clip} ${name}[${axis}]`))
    start.lift.forEach((value, axis) => assert.ok(Math.abs(value - end.lift[axis]) < 1e-6, `${clip} lift`))
  }
})

test('grounded clips keep the body on the ground; contact poses touch where they should', () => {
  const drifter = createDrifter()
  const j = drifter.joints
  const at = (clip: (typeof drifterClipNames)[number], time: number) => { drifter.apply(drifterPose(clip, time)); drifter.object.updateMatrixWorld(true) }
  for (const clip of ['idle', 'walk', 'look', 'wave', 'kneel', 'sit'] as const) {
    for (let time = 0; time < drifterClipInfo[clip].duration; time += drifterClipInfo[clip].duration / 12) {
      at(clip, time)
      const floor = lowest(drifter.object)
      assert.ok(floor > -0.06 && floor < 0.08, `${clip} at ${time.toFixed(2)} s: lowest point ${floor.toFixed(3)}`)
    }
  }
  at('kneel', 0)
  assert.ok(Math.abs(lowest(j.ankleL)) < 0.03, 'kneel: left sole on the ground')
  assert.ok(Math.abs(lowest(j.kneeR, true)) < 0.03, 'kneel: right knee on the ground')
  at('sit', 0)
  assert.ok(Math.abs(lowest(drifter.object.getObjectByName('torso')!)) < 0.03, 'sit: seat on the ground')
  at('drift', 0)
  assert.ok(lowest(drifter.object) > 0.4, 'drift: floats')
  at('jump', 0)
  assert.ok(Math.abs(lowest(drifter.object)) < 0.08, 'jump: starts on the ground')
  at('jump', drifterClipInfo.jump.duration / 2)
  assert.ok(lowest(drifter.object) > 0.45, 'jump: clears the ground')
  at('jump', drifterClipInfo.jump.duration)
  assert.ok(Math.abs(lowest(drifter.object)) < 0.08, 'jump: lands on the ground')
  drifter.dispose()
})

test('the walk keeps a boot planted and its steps match the ground covered', () => {
  const drifter = createDrifter()
  for (const amount of [0.4, 1, 1.3]) {
    for (let i = 0; i < 24; i++) {
      drifter.apply(drifterPose('walk', i / 24, amount))
      drifter.object.updateMatrixWorld(true)
      const floor = Math.min(lowest(drifter.joints.ankleL), lowest(drifter.joints.ankleR))
      assert.ok(Math.abs(floor) < 0.035, `walk ${amount} at ${i}/24: lowest boot ${floor.toFixed(3)}`)
    }
    // While standing (heel strike at π/2 to toe-off at 3π/2) the ankle only moves backward.
    let last = Infinity
    for (let k = 0; k <= 12; k++) {
      const ahead = walkLeg(Math.PI / 2 + (k / 12) * Math.PI, amount).ahead
      assert.ok(ahead < last + 1e-9, `stance ankle moves back at ${amount}`)
      last = ahead
    }
  }
  assert.ok(walkStride(1) > 2 && walkStride(1) < 3, `stride ${walkStride(1)}`)
  drifter.dispose()
})

test('the shovel clears the torso while watching the sky and transitioning to and from sitting', () => {
  const drifter = createDrifter()
  const torso = drifter.object.getObjectByName('torso') as Mesh
  const vertices = torso.geometry.getAttribute('position')
  const rings = new Map<number, { y: number; x: number; z: number }>()
  for (let i = 0; i < vertices.count; i++) {
    const y = vertices.getY(i)
    const ring = rings.get(y) ?? { y, x: 0, z: 0 }
    ring.x = Math.max(ring.x, Math.abs(vertices.getX(i)))
    ring.z = Math.max(ring.z, Math.abs(vertices.getZ(i)))
    rings.set(y, ring)
  }
  const profile = [...rings.values()].sort((a, b) => a.y - b.y)
  const point = new Vector3()
  const check = (context: string) => {
    drifter.object.updateMatrixWorld(true)
    for (const name of ['shovel_handle', 'shovel_socket', 'shovel_blade']) {
      const mesh = drifter.object.getObjectByName(name) as Mesh
      const positions = mesh.geometry.getAttribute('position')
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i)
        torso.worldToLocal(mesh.localToWorld(point))
        const upper = profile.findIndex(ring => ring.y > point.y)
        if (upper <= 0) continue
        const a = profile[upper - 1], b = profile[upper]
        const t = (point.y - a.y) / (b.y - a.y)
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
        assert.ok((point.x / x) ** 2 + (point.z / z) ** 2 > 1.02, `${context}: ${name} intersects torso`)
      }
    }
  }
  try {
    for (let frame = 0; frame < 96; frame++) {
      drifter.apply(drifterPose('sit', drifterClipInfo.sit.duration * frame / 96))
      check(`sit frame ${frame}`)
    }
    for (const clip of ['idle', 'look', 'walk'] as const) {
      drifter.play(clip, 0)
      drifter.update(1 / 60, { speed: 3.7 })
      for (const next of ['sit', clip] as const) {
        drifter.play(next)
        for (let frame = 0; frame < 60; frame++) {
          drifter.update(1 / 60, { speed: 3.7 })
          check(`${clip} / ${next} frame ${frame}`)
        }
      }
    }
  } finally { drifter.dispose() }
})

test('the mixer cross-fades, walks with distance and blinks on its own', () => {
  const drifter = createDrifter()
  drifter.play('walk')
  for (let i = 0; i < 30; i++) drifter.update(1 / 60, { speed: 5 })
  assert.equal(drifter.clip, 'walk')
  const hip = drifter.joints.hipL.rotation.x
  drifter.update(0.1, { speed: 5 })
  assert.notEqual(drifter.joints.hipL.rotation.x, hip, 'legs move while walking')
  // At zero speed the walk has no stride left to show.
  for (let i = 0; i < 60; i++) drifter.update(1 / 60, { speed: 0 })
  assert.ok(Math.abs(drifter.joints.hipL.rotation.x) < 0.01)
  const eye = drifter.object.getObjectByName('eyeL')!
  let shut = false
  for (let i = 0; i < 60 * 8; i++) { drifter.update(1 / 60); if (eye.scale.y < 0.5) shut = true }
  assert.ok(shut, 'blinks within eight seconds')
  drifter.dispose()
})

test('on the surface the Drifter walks, idles, looks around, sits, and holds gestures until it moves', () => {
  let mind = restingMind()
  const run = (seconds: number, moving = false) => {
    let clip = ''
    for (let t = 0; t < seconds; t += 0.1) ({ mind, clip } = stepDrifterMind(mind, moving, 0.1))
    return clip
  }
  assert.equal(run(1, true), 'walk')
  assert.equal(run(1), 'idle')
  assert.equal(run(tuning.drifter.lookAfter), 'look')
  assert.equal(run(tuning.drifter.sitAfter), 'sit')
  assert.equal(stepDrifterMind(mind, false, 0.1, 'kneel').clip, 'kneel')
  ;({ mind } = stepDrifterMind(mind, false, 0.1, 'kneel'))
  assert.equal(run(30), 'kneel')
  assert.equal(run(0.1, true), 'walk')
  ;({ mind } = stepDrifterMind(mind, false, 0.1, 'wave'))
  assert.equal(run(5), 'idle', 'a wave ends by itself')
  ;({ mind } = stepDrifterMind(restingMind(), true, 0.1, 'jump'))
  assert.equal(mind.gesture, 'jump')
  assert.equal(stepDrifterMind(mind, true, 0.1).clip, 'jump', 'a jump keeps going while walking')
  assert.equal(stepDrifterMind(mind, true, drifterClipInfo.jump.duration).clip, 'walk')
})

test('the body stands on the ground normal', () => {
  const radial: [number, number, number] = [0, 1, 0]
  const near = (value: readonly number[], expected: readonly number[]) =>
    value.forEach((axis, index) => assert.ok(Math.abs(axis - expected[index]) < 1e-6, `${value} ~ ${expected}`))
  const slope = uprightDirection(radial, [0.4, 1, 0])
  near(slope, [0.4 / Math.hypot(0.4, 1), 1 / Math.hypot(0.4, 1), 0])
  near(uprightDirection(radial, [0, 0, 0]), radial)
  near(uprightDirection(radial, [0, -1, 0]), radial)
  near(uprightDirection(radial, [1, 0.05, 0]), radial)
})

test('baked clips cover every joint for export', () => {
  const drifter = createDrifter()
  const clips = bakeDrifterClips(drifter, 10)
  assert.deepEqual(clips.map((clip) => clip.name), [...drifterClipNames])
  for (const clip of clips) {
    for (const name of drifterJoints as readonly DrifterJoint[]) {
      assert.ok(clip.tracks.some((track) => track.name === `drifter_${name}.quaternion`), `${clip.name} ${name}`)
    }
    assert.ok(clip.validate(), `${clip.name} is valid`)
  }
  drifter.dispose()
})


test('cape wind keeps the shoulders pinned and the hem moves smoothly', () => {
  const drifter = createDrifter()
  const cape = drifter.object.getObjectByName('cape') as Mesh
  const positions = cape.geometry.getAttribute('position')
  const initial = Array.from(positions.array)
  for (let frame = 0; frame < 120; frame++) drifter.flutter(1 / 60, 2)
  assert.deepEqual(Array.from(positions.array).slice(0, 41 * 3), initial.slice(0, 41 * 3))
  assert.notDeepEqual(Array.from(positions.array).slice(-41 * 3), initial.slice(-41 * 3))
  const previous = Array.from(positions.array)
  drifter.flutter(1 / 60, 0)
  for (let i = 0; i < positions.array.length; i++) {
    assert.ok(Number.isFinite(positions.array[i]))
    assert.ok(Math.abs(positions.array[i] - previous[i]) < 0.02)
  }
  drifter.dispose()
})


test('cape clears both arms throughout all poses and wind phases', () => {
  const drifter = createDrifter()
  const cape = drifter.object.getObjectByName('cape') as Mesh
  const positions = cape.geometry.getAttribute('position')
  const point = new Vector3(), closest = new Vector3(), segment = new Line3()
  for (const clip of drifterClipNames) for (let frame = 0; frame < 24; frame++) {
    drifter.apply(drifterPose(clip, drifterClipInfo[clip].duration * frame / 24))
    drifter.flutter(1 / 30, clip === 'walk' ? 3.7 : 0)
    drifter.object.updateMatrixWorld(true)
    for (const side of ['L', 'R'] as const) {
      for (const [joint, length] of [[`shoulder${side}`, 0.6], [`elbow${side}`, 0.5], [`wrist${side}`, 0.3]] as const) {
        const arm = drifter.joints[joint]
        segment.start.set(0, 0, 0); segment.end.set(0, -length, 0)
        cape.worldToLocal(arm.localToWorld(segment.start))
        cape.worldToLocal(arm.localToWorld(segment.end))
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i)
          segment.closestPointToPoint(point, true, closest)
          assert.ok(point.distanceTo(closest) > 0.24, `${clip} frame ${frame}: cape touches ${joint}`)
        }
      }
    }
  }
  drifter.dispose()
})


test('custom colors are independent and do not recolor another contractor', () => {
  const appearance = { ...defaultAppearance, skin: '#c96a62', cape: '#7a9ba9', cuffs: '#93ab7d', boots: '#535452', shovel: '#edc652' }
  const custom = createDrifter(appearance), original = createDrifter()
  const colorOf = (model: ReturnType<typeof createDrifter>, name: string) => {
    const mesh = model.object.getObjectByName(name) as Mesh
    return (mesh.material as MeshStandardMaterial).color.getHexString()
  }
  assert.equal(colorOf(custom, 'helmet'), 'c96a62')
  assert.equal(colorOf(custom, 'cape'), '7a9ba9')
  assert.equal(colorOf(custom, 'shovel_socket'), '93ab7d')
  assert.equal(colorOf(custom, 'shovel_blade'), 'edc652')
  const boot = custom.joints.ankleL.children.find(child => child instanceof Mesh) as Mesh
  assert.equal((boot.material as MeshStandardMaterial).color.getHexString(), '535452')
  assert.equal(colorOf(original, 'helmet'), new Color(defaultAppearance.skin).getHexString())
  custom.dispose(); original.dispose()
})

test('every expression and badge builds with working animation and cape', () => {
  const expressions: Expression[] = ['calm', 'happy', 'curious', 'sleepy']
  const badges: Badge[] = ['rose', 'star', 'ship', 'rock']
  const eyes = new Set<string>()
  for (const expression of expressions) for (const badge of badges) {
    const model = createDrifter({ ...defaultAppearance, expression, badge })
    assert.ok(model.object.getObjectByName(badge))
    for (const other of badges.filter(value => value !== badge)) assert.equal(model.object.getObjectByName(other), undefined)
    const eye = model.object.getObjectByName('eyeL') as Mesh
    eyes.add(Array.from(eye.geometry.getAttribute('position').array).join(','))
    model.play('wave'); model.update(1 / 60)
    assert.ok(model.object.getObjectByName('cape'))
    model.dispose()
  }
  assert.equal(eyes.size, expressions.length, 'each expression changes the eyes')
})

test('contractor identity stores a trimmed name and a copy of the selected look', () => {
  const before = useContractor.getState()
  const draft = { ...defaultAppearance, badge: 'star' as const }
  try {
    useContractor.getState().save('  Luna  ', draft)
    draft.skin = '#000000'
    assert.equal(useContractor.getState().name, 'Luna')
    assert.equal(useContractor.getState().appearance.badge, 'star')
    assert.equal(useContractor.getState().appearance.skin, defaultAppearance.skin)
  } finally { useContractor.setState(before, true) }
})


test('the traveller has no oxygen tank and the star has a raised inset within its rim', () => {
  const model = createDrifter({ ...defaultAppearance, badge: 'star', cuffs: '#7a9ba9' })
  assert.equal(model.object.getObjectByName('backpack'), undefined)
  assert.equal(model.joints.pack.children.filter(child => child instanceof Mesh).length, 0)
  const rim = model.object.getObjectByName('badge_star') as Mesh
  const inset = model.object.getObjectByName('badge_star_inset') as Mesh
  rim.geometry.computeBoundingBox(); inset.geometry.computeBoundingBox()
  const rimSize = rim.geometry.boundingBox!.getSize(new Vector3())
  const insetSize = inset.geometry.boundingBox!.getSize(new Vector3())
  assert.ok(insetSize.x < rimSize.x && insetSize.y < rimSize.y)
  assert.ok(inset.position.z > rim.position.z)
  assert.notEqual((rim.material as MeshStandardMaterial).color.getHexString(), '7a9ba9', 'the badge keeps its gold finish independently of wristbands')
  for (const mesh of [rim, inset]) {
    assert.ok(Array.from(mesh.geometry.getAttribute('normal').array).every(Number.isFinite))
  }
  model.dispose()
})
