import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, BufferGeometry, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three'
import { createTrainModel } from '../src/render/models/train'
import { palette } from '../src/config/palette'
import { stationPassengerAt, stationPassengers, stationVisitAt } from '../src/cinematic/stationVisit'
import { readFileSync } from 'node:fs'
import { EpisodeSim } from '../src/cinematic/sim/episodeSim'
import { cameraPose, easeOf, type Episode, type Shot } from '../src/cinematic/model'
import { depotFrame } from '../src/systems/depot'
import { VOXEL_WORLD_SIZE } from '../src/world/voxels/voxelMath.js'

test('the surface station camera keeps boarding passengers in frame and stays outside the terrain', () => {
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-08-station.json', import.meta.url), 'utf8'))
  const episodes: Episode[] = JSON.parse(readFileSync(new URL('../cinematic/data/episodes.json', import.meta.url), 'utf8'))
  const sim = new EpisodeSim(episodes.find(e => e.id === shot.episode)!)
  sim.seek(shot.script.sim.from)
  assert.ok(sim.store.getState().depot?.stationBuilt)
  const station = depotFrame(sim.world, sim.store.getState().depot!)
  const basis = new Matrix4().makeBasis(new Vector3(...station.along).negate(), new Vector3(...station.up), new Vector3(...station.across))
    .setPosition(...station.origin)
  const camera = new PerspectiveCamera(42, 16 / 9, 0.01, 60)
  camera.up.set(...shot.script.camera.up!)
  for (let t = 0; t <= shot.duration; t += 0.25) {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    camera.position.set(...view.position); camera.lookAt(...view.lookAt); camera.updateMatrixWorld(true)
    assert.ok(sim.world.densityAt(view.position[0], view.position[1] + VOXEL_WORLD_SIZE / 2, view.position[2]) >= 0)
    stationPassengers.forEach((_, index) => {
      const passenger = stationPassengerAt(index, t)
      if (!passenger.visible) return
      for (const height of [0, 0.16]) {
        const point = new Vector3(...passenger.position).add(new Vector3(0, height, 0)).applyMatrix4(basis).project(camera)
        assert.ok(Math.abs(point.x) < 0.9 && Math.abs(point.y) < 0.9 && point.z > -1 && point.z < 1, `passenger ${index} at ${t}s stays in frame`)
      }
    })
  }
})

test('the station shot stops before opening, unloads before boarding, and closes before departure', () => {
  const shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-08-station.json', import.meta.url), 'utf8'))
  assert.ok(shot.script.stationVisit)
  assert.ok(shot.script.camera.up, 'the surface camera stands upright on this planet')
  assert.equal(stationVisitAt(0).doors, 0)
  assert.equal(stationVisitAt(3).along, stationVisitAt(9).along, 'train stays docked during passenger exchange')
  const off = stationPassengers.filter(p => p.direction === 'off'), on = stationPassengers.filter(p => p.direction === 'on')
  assert.ok(Math.max(...off.map(p => p.at + p.seconds)) < Math.min(...on.map(p => p.at)), 'alighting goes first')
  stationPassengers.forEach((p, index) => {
    assert.equal(stationVisitAt(p.at).doors, 1)
    assert.equal(stationVisitAt(p.at + p.seconds).doors, 1)
    const before = stationPassengerAt(index, 0), after = stationPassengerAt(index, 9)
    assert.equal(before.visible, p.direction === 'on')
    assert.equal(after.visible, p.direction === 'off')
    assert.ok(p.direction === 'off' ? after.position[2] > before.position[2] : after.position[2] < before.position[2])
    assert.deepEqual(stationPassengerAt(index, p.at + 0.4), stationPassengerAt(index, p.at + 0.4), 'scrubbing samples the same path')
  })
  assert.equal(stationVisitAt(9.2).doors, 0)
  assert.ok(stationVisitAt(shot.duration).along > stationVisitAt(9.2).along + 2, 'train leaves after everyone boards')
})

test('the cinematic passenger doors open and close without accumulating offsets', () => {
  const model = createTrainModel(true, { openingDoors: true })
  const doors = model.object.children.filter(node => node.name === 'passenger-door')
  assert.equal(doors.length, 8)
  const closed = doors.map(door => door.position.z)
  model.setDoors(1)
  assert.ok(doors.every((door, i) => Math.abs(door.position.z - closed[i]) > 0.15))
  model.setDoors(0)
  assert.deepEqual(doors.map(door => door.position.z), closed)
  model.dispose()
})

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
