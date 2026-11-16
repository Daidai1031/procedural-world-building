import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, Mesh, MeshStandardMaterial, ShaderLib, type Material } from 'three'
import { createResidentKit } from '../src/render/models/residents'
import { makeEye, makeLegs, pebble, seg, type ClayFinish } from '../src/render/models/clayResidents'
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
  const fixed = new Set<string>(Object.values(palette.resident.clay))
  for (const color of paints) assert.ok(fixed.has(color) || color === '#72d7ad' || color === '#7a6f80', color)
})
