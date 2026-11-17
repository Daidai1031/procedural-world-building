import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, BufferGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { createTrainModel } from '../src/render/models/train'
import { palette } from '../src/config/palette'

test('trains have a readable, deterministic silhouette and distinguish passengers from cargo', () => {
  const passenger = createTrainModel(true)
  const again = createTrainModel(true)
  const cargo = createTrainModel(false)
  const size = new Box3().setFromObject(passenger.object).getSize(new Vector3())
  assert.ok(size.z > size.x * 3 && size.z > size.y * 3, 'a long train, rather than a point marker')
  assert.deepEqual(new Box3().setFromObject(again.object), new Box3().setFromObject(passenger.object))
  const finishes = new Set([palette.robot.body, palette.robot.graphite, palette.system.rail, palette.light.sky].map(c => c.toLowerCase()))
  let windows = 0, freightWindows = 0
  for (const [model, isPassenger] of [[passenger, true], [cargo, false]] as const) {
    model.object.traverse(child => {
      if (!(child instanceof Mesh)) return
      assert.ok(child.geometry.attributes.position.count < 100, 'each part remains cheap to draw')
      const material = child.material as MeshStandardMaterial
      assert.ok(finishes.has(`#${material.color.getHexString()}`))
      if (material.emissiveIntensity > 0 && material.emissive.getHex() !== 0) {
        if (isPassenger) windows += 1
        else freightWindows += 1
      }
    })
  }
  assert.ok(windows > freightWindows, 'passenger windows distinguish the carriage from freight crates')
  for (const model of [passenger, again, cargo]) model.dispose()
})

test('removing a train disposes each shared geometry and material once', () => {
  const model = createTrainModel(true)
  const geometry = new Set<BufferGeometry>(), materials = new Set<MeshStandardMaterial>()
  model.object.traverse(child => {
    if (!(child instanceof Mesh)) return
    geometry.add(child.geometry)
    materials.add(child.material as MeshStandardMaterial)
  })
  let disposedGeometry = 0, disposedMaterials = 0
  geometry.forEach(g => g.addEventListener('dispose', () => { disposedGeometry += 1 }))
  materials.forEach(m => m.addEventListener('dispose', () => { disposedMaterials += 1 }))
  model.dispose()
  assert.equal(disposedGeometry, geometry.size)
  assert.equal(disposedMaterials, materials.size)
})
