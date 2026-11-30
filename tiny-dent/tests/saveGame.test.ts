import assert from 'node:assert/strict'
import test from 'node:test'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { travelTo } from '../src/systems/signal'
import { captureRun, decodeSave, encodeSave, pack, unpack, summarize } from '../src/systems/saveGame'
import { loadRun, useSession } from '../src/state/session'
import { worldKey } from '../src/systems/cloudSave'
import { defaultAppearance } from '../src/content/contractor'

function played() {
  const store = createRunStore('save-test')
  const registry = registryFor(store)
  return { store, registry }
}

test('old travel defaults migrate on every planet; newly chosen zero limits survive saving', () => {
  const { store, registry } = played()
  store.setState({ travelDefaults: undefined, openness: 0, outward: 0 })
  travelTo(store, 'save-test/other')
  store.setState({ travelDefaults: undefined, openness: 3, outward: 0 })
  const file = captureRun(registry, store, 'Ada', defaultAppearance)
  loadRun(file, 'visitor')
  const restored = useSession.getState().store
  assert.equal(restored.getState().openness, 3)
  assert.equal(restored.getState().outward, 4)
  assert.equal(registryFor(restored).snapshot('save-test')!.openness, 4)
  restored.setState({ openness: 0, outward: 0 })
  const saved = unpack(pack(captureRun(registryFor(restored), restored, 'Ada', defaultAppearance)))
  loadRun(saved, 'visitor')
  assert.equal(useSession.getState().store.getState().openness, 0)
  assert.equal(useSession.getState().store.getState().outward, 0)
})

test('a world keeps its edits, planets and clock through a save', async () => {
  const { store, registry } = played()
  const world = registry.world('save-test')
  const before = world.planetRemaining
  travelTo(store, 'save-test/other')
  registry.clock.setState({ tick: 77 })
  const file = captureRun(registry, store, 'Ada', defaultAppearance)
  assert.equal(file.planets.length, 2)
  const back = await decodeSave(await encodeSave(file))
  assert.deepEqual(back.planets.map(p => p.seed).sort(), ['save-test', 'save-test/other'])
  assert.equal(back.tick, 77)
  assert.equal(back.activeSeed, 'save-test/other')
  assert.equal(summarize(back).planets, 2)
  assert.equal(before, registry.world('save-test').planetRemaining)
})

test('terrain edits survive the binary round trip exactly', () => {
  const { store, registry } = played()
  const world = registry.world('save-test')
  const edits = { density: [5, -0.25, 10, 0.5, 3, -1.5], wear: [7, 200, 2, 17], excavated: 4, chips: 2 }
  world.importEdits(edits)
  const file = captureRun(registry, store, 'Ada', defaultAppearance)
  const back = unpack(pack(file))
  const entry = back.planets.find(p => p.seed === 'save-test')!
  assert.deepEqual(entry.edits, world.exportEdits())
  assert.equal(entry.edits!.excavated, 4)
})

test('loading builds the same world for the same name', async () => {
  const { store, registry } = played()
  registry.world('save-test').importEdits({ density: [100, -2], wear: [], excavated: 1, chips: 0 })
  const file = await decodeSave(await encodeSave(captureRun(registry, store, 'Ada', defaultAppearance)))
  loadRun(file, null)
  const loaded = useSession.getState()
  assert.equal(loaded.store.getState().seed, 'save-test')
  assert.equal(registryFor(loaded.store).world('save-test').exportEdits().density.length, 2)
  assert.equal(loaded.visiting, null)
})

test('the same name always maps to the same key, and different names do not', () => {
  assert.equal(worldKey('  Ada '), worldKey('ada'))
  assert.notEqual(worldKey('a/b'), worldKey('a_b'))
  assert.ok(!worldKey('a/b').includes('/'))
})
