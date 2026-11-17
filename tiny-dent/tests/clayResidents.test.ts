import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, Mesh, MeshStandardMaterial, ShaderLib, type Material } from 'three'
import { createResidentKit, createResidentModel } from '../src/render/models/residents'
import { makeEye, makeLegs, pebble, seg, type ClayFinish } from '../src/render/models/clayResidents'
import { buildClayRig, clayLook, createClayModel } from '../src/render/models/clayModels'
import { ACTIONS, capHop } from '../src/render/models/clayActions'
import type { ResidentPose } from '../src/render/models/residents'
import { clayKinds, residentGuide, type ClayKind } from '../src/content/residentGuide'
import { palette } from '../src/config/palette'

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps

// D-090: one material per colour and finish, shared like the HTML's matCache, with the HTML's roughness and metalness.
test('clay materials are cached per colour and finish and keep the HTML values', () => {
  const kit = createResidentKit()
  const body = kit.clay('#a59aac')
  assert.equal(kit.clay('#a59aac', 'body'), body, 'the same colour and finish give the same material')
  assert.notEqual(kit.clay('#a59aac', 'metal'), body)
  const expect: Record<ClayFinish, [number, number]> = { body: [0.62, 0], glossy: [0.62, 0], metal: [0.42, 0.18], ice: [0.3, 0] }
  for (const [kind, [roughness, metalness]] of Object.entries(expect) as [ClayFinish, [number, number]][]) {
    const material = kit.clay('#9aa0a8', kind) as MeshStandardMaterial
    assert.equal(material.roughness, roughness, kind)
    assert.equal(material.metalness, metalness, kind)
    assert.equal(material.transparent, false, `${kind} is opaque, as in the HTML's clay style`)
    assert.equal(material.vertexColors, false)
    assert.equal(material.flatShading, false)
  }
  kit.dispose()
})

test('the clay bump hooks into chunks this three.js still has', () => {
  // MeshStandardMaterial is drawn with the physical shader; the clay patch replaces these three includes.
  assert.ok(ShaderLib.physical.vertexShader.includes('#include <common>'))
  assert.ok(ShaderLib.physical.vertexShader.includes('#include <begin_vertex>'))
  assert.ok(ShaderLib.physical.fragmentShader.includes('#include <common>'))
  assert.ok(ShaderLib.physical.fragmentShader.includes('#include <normal_fragment_maps>'))
  const kit = createResidentKit()
  const shader = { vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }
  ;(kit.clay('#ffffff') as MeshStandardMaterial).onBeforeCompile(shader as never, undefined as never)
  assert.ok(shader.vertexShader.includes('vClay = position;'))
  assert.ok(shader.fragmentShader.includes('float hgt = sin(d * 120.0)'))
  assert.ok(shader.fragmentShader.includes('normal = normalize(abs(det) * normal'))
  kit.dispose()
})

test('the pebble body is seeded, rounded and flat underneath', () => {
  const a = pebble(0.42, 1.12, 0.86, 1, 11), b = pebble(0.42, 1.12, 0.86, 1, 11), c = pebble(0.42, 1.12, 0.86, 1, 12)
  assert.deepEqual(Array.from(a.attributes.position.array), Array.from(b.attributes.position.array))
  assert.notDeepEqual(Array.from(a.attributes.position.array), Array.from(c.attributes.position.array))
  a.computeBoundingBox()
  const box = a.boundingBox!
  // Width about 2 × 0.42 × 1.12, the flat underside near −0.55 r × 0.86 (plus noise and lumps).
  assert.ok(box.max.x - box.min.x > 0.85 && box.max.x - box.min.x < 1.05, `width ${box.max.x - box.min.x}`)
  assert.ok(box.min.y > -0.42 * 0.86 * 0.7 && box.min.y < -0.42 * 0.86 * 0.45, `underside ${box.min.y}`)
  assert.ok(a.attributes.normal, 'smooth normals')
  assert.equal(a.attributes.uv, undefined)
})

const paints: string[] = []
const kitPaint = () => {
  const kit = createResidentKit()
  return { kit, paint: (color: string, kind?: ClayFinish): Material => { paints.push(color); return kit.clay(color, kind) } }
}

test('every eye is a white ball, an ink pupil and the shared catch-light, with an optional iris', () => {
  const { kit, paint } = kitPaint()
  const parent = new Group()
  const plain = makeEye(paint, parent, 0.105, -0.15, 0.44, 0.38)
  const iris = makeEye(paint, parent, 0.17, 0, 0, 0, '#72d7ad')
  assert.deepEqual(plain.g.position.toArray(), [-0.15, 0.44, 0.38])
  assert.equal(plain.r, 0.105)
  assert.equal(plain.pupil.position.z, 0.105 * 0.42)
  assert.equal(plain.pupil.children.length, 2, 'pupil and catch-light')
  assert.equal(iris.pupil.children.length, 3, 'iris, pupil and catch-light')
  // The eye white is a sphere of radius r squashed to 0.6 in depth.
  const white = plain.lid.children.find(child => child instanceof Mesh) as Mesh
  const box = new Box3().setFromBufferAttribute(white.geometry.attributes.position as never)
  assert.ok(near(box.max.y, 0.105, 0.003) && near(box.max.z, 0.105 * 0.6, 0.003), `white ${box.max.y} ${box.max.z}`)
  assert.equal(((white.material as MeshStandardMaterial).color.getHexString()), 'fff8e9')
  kit.dispose()
})

test('legs hang from hips one leg length up and their feet reach the ground', () => {
  const { kit, paint } = kitPaint()
  const root = new Group()
  const legs = makeLegs(paint, root, '#7a6f80')
  assert.equal(legs.length, 2)
  assert.deepEqual(legs.map(leg => leg.position.toArray()), [[-0.17, 0.22, 0], [0.17, 0.22, 0]])
  root.updateMatrixWorld(true)
  const box = new Box3().setFromObject(root)
  // The foot is a flattened ball (0.085 × 0.6 tall) centred 0.01 above the end of the leg.
  assert.ok(near(box.min.y, 0.22 - 0.2 + 0.01 - 0.085 * 0.6, 0.004), `feet at ${box.min.y}`)
  assert.equal(legs[0].children.length, 2, 'a leg and a foot')
  assert.equal(seg(0.9), 29)
  kit.dispose()
})

test('the shared body uses only palette colours besides the species colours it is given', () => {
  const fixed = new Set<string>(Object.values(palette.resident.clay).flat())
  for (const color of paints) assert.ok(fixed.has(color) || color === '#72d7ad' || color === '#7a6f80', color)
})

// D-093: the five species, built as the HTML's BUILD builds them, from a look drawn like its reroll().
test('a body seed draws a variant, a palette colour, a size and a detail seed, as reroll() does', () => {
  for (const kind of clayKinds) {
    const seen = new Set<number>()
    for (let seed = 0; seed < 200; seed += 1) {
      const look = clayLook(kind, seed)
      assert.deepEqual(clayLook(kind, seed), look, 'deterministic')
      assert.ok([0, 1, 2].includes(look.variant))
      assert.ok(Number.isInteger(look.color) && look.color >= 0 && look.color < residentGuide[kind].palette.length)
      assert.ok(look.size >= 0.82 && look.size <= 1.18 && Math.abs(Math.round(look.size * 100) - look.size * 100) < 1e-9, `size ${look.size}`)
      assert.ok(Number.isInteger(look.seed) && look.seed >= 1 && look.seed <= 999)
      seen.add(look.variant)
    }
    assert.equal(seen.size, 3, `${kind} comes in all three variants`)
  }
})

test('each variant has the parts the guide describes', () => {
  const kit = createResidentKit()
  const rigOf = (kind: ClayKind, variant: number) => buildClayRig(kind, { variant, color: 0, size: 1, seed: 3 }, kit).rig
  // Facet Pebble: one, two or three leaves on the sprout (plus its stem).
  assert.deepEqual([0, 1, 2].map(v => rigOf('facet', v).sprout!.children.length - 1), [1, 2, 3])
  // Nut Sentinel: hex, square, nail.
  assert.deepEqual([0, 1, 2].map(v => { const r = rigOf('sentinel', v); return r.nail ? 'nail' : r.sides }), [6, 4, 'nail'])
  // Cap Cairn: three, two, five caps; the default three are red, blue, orange.
  assert.deepEqual([0, 1, 2].map(v => rigOf('cairn', v).wobble!.length), [3, 2, 5])
  const classic = rigOf('cairn', 0).wobble!
  const colors = classic.map(cap => ((cap.g.children[0] as Mesh).material as MeshStandardMaterial).color.getHexString())
  assert.deepEqual(colors, ['c4200e', '1a48bd', 'e29400'])
  // Every face of a cap, including the seam, is that cap's colour.
  for (const cap of classic) {
    const shell = ((cap.g.children[0] as Mesh).material as MeshStandardMaterial).color.getHexString()
    for (const child of cap.g.children) if (child instanceof Mesh) assert.equal(((child.material as MeshStandardMaterial).color.getHexString()), shell)
  }
  // Fluff: seven, two, eighteen loose ends.
  assert.deepEqual([0, 1, 2].map(v => rigOf('moss', v).ends!.length), [7, 2, 18])
  // Crystal Crown: five, five, three crystals; a puddle and sixteen puffs of vapour wait hidden.
  assert.deepEqual([0, 1, 2].map(v => rigOf('crystal', v).crystals!.length), [5, 5, 3])
  const crown = rigOf('crystal', 0)
  assert.equal(crown.puddle!.visible, false)
  assert.equal(crown.vapor!.length, 16)
  assert.ok(crown.vapor!.every(puff => !puff.m.visible))
  for (const kind of clayKinds) for (const v of [0, 1, 2]) {
    const rig = rigOf(kind, v)
    assert.equal(rig.legs.length, 2, `${kind} ${v} stands on two legs`)
    assert.ok(rig.eyes.length >= 1)
  }
  kit.dispose()
})

test('a clay model carries its own size and stands on the ground with its eyes forward', () => {
  const kit = createResidentKit()
  for (const kind of clayKinds) {
    const seed = 1380
    const look = clayLook(kind, seed)
    const model = createResidentModel(kind, seed, kit)
    assert.equal(model.object.children[0].scale.x, look.size, `${kind} is drawn at its own size`)
    model.object.updateMatrixWorld(true)
    // Only what shows: the crown's vapour waits, invisible, around its middle.
    const box = new Box3()
    model.object.traverseVisible(child => { if (child instanceof Mesh) box.expandByObject(child, false) })
    // Feet reach the ground, a few hundredths below the origin at most (a hidden crown puddle sits on it).
    assert.ok(box.min.y > -0.08 && box.min.y < 0.03, `${kind} feet at ${box.min.y}`)
    // The nut's hidden top is below its eye line: hiding screws it three quarters of its height into the ground.
    assert.ok(model.eyeLine > 0 && model.top > 0, `${kind} eyes and top above the origin`)
    assert.equal(model.stalkPeek, false)
    model.dispose()
  }
  kit.dispose()
})

// D-095: the HTML's loop on the game's pose: hiding is its gesture with the eyes shut, sitting tucks the legs and lowers
// the body, walking is a gait, actions run by id for their duration and put everything back, fright plays the startle.
const step = (model: ReturnType<typeof createClayModel>, pose: Partial<ResidentPose>, seconds: number, frames = 60, gait = 1) => {
  const target = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0, ...pose }
  let time = seconds
  for (let i = 0; i < frames; i += 1) { time += 1 / 60; model.update(target, time, 1 / 60, gait) }
  model.object.updateMatrixWorld(true)
  return time
}
const legScale = (model: ReturnType<typeof createClayModel>) => Math.max(...model.rig.legs.map(leg => leg.scale.y))
const jumpOf = (model: ReturnType<typeof createClayModel>) => model.object.children[0].children[0] as Group

test('cap shells have a covered lid and a hollow underside without overlapping seam discs', () => {
  const kit = createResidentKit()
  for (const variant of [0, 1, 2]) {
    const { rig } = buildClayRig('cairn', { variant, color: 0, size: 1, seed: 3 }, kit)
    for (const cp of rig.wobble!) {
      const meshes = cp.g.children.filter(child => child instanceof Mesh) as Mesh[]
      assert.equal(meshes.length, 1, 'one continuous shell per cap')
      const p = meshes[0].geometry.attributes.position
      const normal = meshes[0].geometry.attributes.normal
      for (let i = 0; i < p.count; i++) {
        if (Math.hypot(p.getX(i), p.getZ(i)) < cp.r * 0.8) {
          assert.ok(p.getY(i) > cp.h - 0.03, 'only the lid spans the centre; the bottom stays open')
        }
        if (Math.hypot(p.getX(i), p.getZ(i)) > cp.r * 0.99 && p.getY(i) > cp.h * 0.3 && p.getY(i) < cp.h * 0.7) {
          assert.ok(normal.getX(i) * p.getX(i) + normal.getZ(i) * p.getZ(i) > 0, 'outer wall faces outward')
        }
      }
      assert.ok(Array.from(meshes[0].geometry.attributes.normal.array).every(Number.isFinite))
    }
  }
  kit.dispose()
})

test('hopping caps separate at every seam and settle in order without stretching the shells', () => {
  const kit = createResidentKit()
  for (const variant of [0, 1, 2]) {
    const { rig } = buildClayRig('cairn', { variant, color: 0, size: 1, seed: 3 }, kit)
    const caps = rig.wobble!
    capHop(rig, 0.5)
    assert.ok(rig.act.position.y > 0.4)
    for (let i = 1; i < caps.length; i++) {
      assert.ok(caps[i].g.position.y - caps[i - 1].g.position.y - caps[i - 1].h > 0.09, 'visible air between caps at the apex')
      assert.deepEqual(caps[i].g.scale.toArray(), [1, 1, 1])
    }
    capHop(rig, 0.82)
    assert.equal(rig.act.position.y, 0, 'feet have landed while upper caps still settle')
    assert.ok(caps.at(-1)!.g.position.y > caps.at(-1)!.rest.y)
    capHop(rig, 1)
    for (const cp of caps) {
      assert.ok(cp.g.position.distanceTo(cp.rest) < 1e-8)
      assert.ok(Math.abs(cp.g.rotation.z) < 1e-8)
    }
    assert.equal(rig.body.position.y, rig.by)
  }
  kit.dispose()
})

test('interrupting a cap jump restores the stack before the next action', () => {
  const kit = createResidentKit()
  const model = createClayModel('cairn', 2, kit)
  model.play('excited')
  step(model, {}, 0, 96)
  assert.ok(model.rig.top!.g.position.y > model.rig.top!.rest.y + 0.05)
  model.play('sad')
  for (const cp of model.rig.wobble!) assert.ok(cp.g.position.distanceTo(cp.rest) < 1e-8)
  assert.deepEqual(model.rig.act.scale.toArray(), [1, 1, 1])
  model.dispose()
  kit.dispose()
})

test('hiding plays the HTML gesture with the eyes shut; sitting tucks the legs and lowers the body with the eyes open', () => {
  const kit = createResidentKit()
  const pebble = createClayModel('facet', 1, kit)
  step(pebble, {}, 0, 120)
  assert.ok(legScale(pebble) > 0.99, 'standing: legs out')
  assert.ok(pebble.rig.eyes[0].lid.scale.y > 0.9, 'standing: eyes open')
  step(pebble, { shut: 1 }, 2, 240)
  assert.ok(legScale(pebble) < 0.05, 'hidden: legs in')
  assert.ok(Math.abs(pebble.rig.body.position.y - (0.06 - 0.2)) < 0.01, `hidden: body down the HTML's 0.2 (${pebble.rig.body.position.y})`)
  assert.equal(pebble.rig.eyes[0].lid.scale.y, 0.06, 'hidden: eyes shut')
  assert.ok(pebble.rig.sprout!.scale.x < 0.52, 'hidden: the sprout pulled in')
  step(pebble, { tuck: 1 }, 6, 240)
  assert.ok(legScale(pebble) < 0.05, 'sitting: legs in')
  assert.ok(Math.abs(jumpOf(pebble).position.y + 0.2) < 0.01, `sitting: down one leg length (${jumpOf(pebble).position.y})`)
  assert.ok(pebble.rig.eyes[0].lid.scale.y > 0.9, 'sitting: eyes open')
  const cairn = createClayModel('cairn', 1, kit)
  step(cairn, { shut: 1 }, 0, 240)
  const caps = cairn.rig.wobble!
  assert.ok(caps[1].g.position.distanceTo(caps[1].rest) > 0.2, 'hidden cairn: the caps slumped into a pile')
  const crown = createClayModel('crystal', 1, kit)
  step(crown, { shut: 1 }, 0, 400)
  assert.ok(crown.rig.body.scale.x < 0.05, 'hidden crown: mist, the body gone')
  step(crown, {}, 7, 400)
  assert.ok(crown.rig.body.scale.x > 0.95, 'back: the body condensed again')
  for (const model of [pebble, cairn, crown]) model.dispose()
  kit.dispose()
})

test('each species walks with its own gait from the HTML formulas', () => {
  const kit = createResidentKit()
  const hexSeed = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(seed => clayLook('sentinel', seed).variant === 0)!
  const nut = createClayModel('sentinel', hexSeed, kit)
  assert.equal(nut.look.variant, 0)
  step(nut, { walk: 1 }, 0, 90)
  assert.ok(Math.abs(jumpOf(nut).rotation.y + Math.PI / 2) < 0.05, 'the nut turns its rim along the way')
  assert.ok(Math.abs(nut.rig.spin!.rotation.z) > 0.5, 'and rolls')
  assert.ok(legScale(nut) < 0.05, 'legs tucked while rolling')
  step(nut, {}, 2, 180)
  assert.ok(Math.abs(nut.rig.spin!.rotation.z % (Math.PI * 2)) < 0.05, 'stopped: upright again, bolt on top')
  const fluff = createClayModel('moss', 1, kit)
  step(fluff, { walk: 1 }, 0, 90)
  assert.ok(Math.abs(fluff.rig.act.rotation.z) > 0.5, 'the fluff rolls')
  assert.ok(Math.abs(jumpOf(fluff).rotation.y + Math.PI / 2) < 0.05)
  const cairn = createClayModel('cairn', 1, kit)
  let peak = 0
  const target = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 1 }
  for (let i = 0; i < 120; i += 1) { cairn.update(target, i / 60, 1 / 60, 1); peak = Math.max(peak, cairn.rig.act.position.y) }
  assert.ok(peak > 0.4, `the cairn hops (${peak})`)
  const crown = createClayModel('crystal', 1, kit)
  step(crown, { walk: 1 }, 0, 120)
  assert.ok(legScale(crown) < 0.05 && Math.abs(jumpOf(crown).position.y + 0.2) < 0.02, 'the crown glides, legs in, on the ground')
  const pebble = createClayModel('facet', 1, kit)
  step(pebble, { walk: 1 }, 0, 7)
  assert.ok(Math.abs(pebble.rig.legs[0].rotation.x) > 0.05, 'the pebble steps')
  for (const model of [nut, fluff, cairn, pebble, crown]) model.dispose()
  kit.dispose()
})

test('actions run for the HTML duration, change the body meanwhile, and put it back; fright plays the startle', () => {
  const kit = createResidentKit()
  for (const kind of clayKinds) {
    const model = createClayModel(kind, 2, kit)
    for (const { id } of residentGuide[kind].actions) {
      if (id === 'hide') continue
      const dur = ACTIONS[kind][id].dur
      model.play(id)
      assert.equal(model.action(), id)
      step(model, {}, 0, Math.round(dur * 60 * 0.5))
      assert.equal(model.action(), id, `${kind} ${id} still running at half its ${dur} s`)
      step(model, {}, dur * 0.5, Math.round(dur * 60 * 0.6))
      assert.equal(model.action(), null, `${kind} ${id} ended`)
      assert.deepEqual(model.rig.act.position.toArray(), [0, 0, 0], `${kind} ${id} put the act group back`)
      assert.deepEqual(model.rig.act.scale.toArray(), [1, 1, 1])
    }
    // A rise in shake plays the species' startle: the nut gets angry, the crown turns to mist, the rest hide.
    model.update({ tuck: 0, shut: 0, peek: 0, shake: 1, walk: 0 }, 20, 1 / 60, 1)
    const startle = residentGuide[kind].startle
    if (startle === 'hide') {
      step(model, { shake: 1 }, 20, 120)
      assert.ok(legScale(model) < 0.1, `${kind} hid when startled`)
    } else {
      assert.equal(model.action(), startle, `${kind} plays ${startle} when startled`)
    }
    model.dispose()
  }
  kit.dispose()
})
