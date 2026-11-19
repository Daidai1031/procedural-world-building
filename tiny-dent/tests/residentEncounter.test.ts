import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { encounterCrewLists, encounterReasons, encounterWords, reduceEncounterCrew, sendEncounterGardener, sendEncounterLeveler } from '../src/systems/residentEncounter'
import { startAutopilot } from '../src/systems/autopilot'
import { tuning } from '../src/config/tuning'

test('dialogue only explains actual missing satisfaction, largest loss first', () => {
  const state = createRunStore('1380').getState()
  const resident = { ...state.residents[0], species: 'facet' as const, home: [1, 0, 0] as [number, number, number], homeValid: false }
  const reasons = encounterReasons(state, resident)
  assert.ok(reasons.length > 0)
  assert.ok(reasons.every(reason => reason.points < reason.of))
  assert.deepEqual(reasons.map(reason => reason.of - reason.points), reasons.map(reason => reason.of - reason.points).sort((a, b) => b - a))
  assert.ok(reasons.some(reason => reason.label === 'Plants'))
  assert.match(encounterWords(reasons.find(reason => reason.label === 'Plants')!), /plants/)
})

test('help adds and starts a planting robot at the selected home without enabling other crews', () => {
  const store = createRunStore('1380')
  const world = registryFor(store).world('1380')
  const before = store.getState()
  const resident = before.residents[0]
  assert.ok(resident)
  assert.equal(sendEncounterGardener(store, world, resident.creatureId), true)
  const after = store.getState()
  assert.equal(after.gardeners.length, before.gardeners.length + 1)
  assert.equal(after.autopilot.enabled, before.autopilot.enabled)
  assert.equal(after.autopilot.counts.gardener, after.gardeners.length)
  assert.equal(after.gardenerJob, 'plant')
  assert.equal(after.loadout.activeTool, 'auto')
  assert.equal(after.gardeners.at(-1)?.phase, 'scanning')
  assert.deepEqual(after.gardeners.at(-1)?.area?.center, resident.home ?? resident.position)
  assert.equal(sendEncounterGardener(store, world, 'departed-creature'), false)
  while (store.getState().gardeners.length < tuning.autopilot.maxPerKind) assert.equal(sendEncounterGardener(store, world, resident.creatureId), true)
  assert.equal(sendEncounterGardener(store, world, resident.creatureId), false)
  assert.equal(store.getState().gardeners.length, tuning.autopilot.maxPerKind)
})


test('noise response recalls only the selected kind and synchronizes autopilot, including the last robot', () => {
  const store = createRunStore('1380')
  const resident = store.getState().residents[0]
  store.setState(state => ({ autopilot: { ...state.autopilot, enabled: true, crew: { [state.robots[0].id]: { laps: 0, progress: 0, restUntil: 0, sectorStart: 0 } } } }))
  for (const kind of ['miner', 'gardener', 'rigger', 'builder'] as const) {
    const before = store.getState()
    const list = encounterCrewLists[kind]
    assert.equal(reduceEncounterCrew(store, resident.creatureId, kind), true)
    const after = store.getState()
    assert.equal(after[list].length, before[list].length - 1)
    assert.equal(after.autopilot.counts[kind], after[list].length)
    assert.equal(after.autopilot.enabled, true)
    assert.deepEqual(after.habitat.sources, before.habitat.sources)
    assert.equal(reduceEncounterCrew(store, resident.creatureId, kind), false)
  }
  assert.deepEqual(store.getState().autopilot.crew, {})
})

test('home response starts a Leveler locally without claiming the home is repaired', () => {
  const store = createRunStore('1380')
  const world = registryFor(store).world('1380')
  const resident = store.getState().residents[0]
  const before = store.getState()
  assert.equal(sendEncounterLeveler(store, world, resident.creatureId), true)
  const after = store.getState()
  assert.equal(after.builders.length, before.builders.length + 1)
  assert.equal(after.autopilot.counts.builder, after.builders.length)
  assert.equal(after.builders.at(-1)?.phase, 'scanning')
  assert.deepEqual(after.builders.at(-1)?.area?.center, resident.home ?? resident.position)
  assert.deepEqual(after.residents, before.residents)
  assert.equal(sendEncounterLeveler(store, world, 'missing'), false)
  while (store.getState().builders.length < tuning.autopilot.maxPerKind) assert.equal(sendEncounterLeveler(store, world, resident.creatureId), true)
  assert.equal(sendEncounterLeveler(store, world, resident.creatureId), false)
})


test('redeploying autopilot after recalling a robot keeps crew identities unique', () => {
  const store = createRunStore('1380')
  const world = registryFor(store).world('1380')
  const requested = { miner: 2, gardener: 0, rigger: 0, builder: 0 }
  startAutopilot(store, world, requested)
  const resident = store.getState().residents[0]
  const center = resident.home ?? resident.position
  store.setState(state => ({ robots: state.robots.map((robot, index) => ({ ...robot, phase: 'scanning', area: { center: index === 0 ? center : [10, 10, 10], radius: 1 } })) }))
  assert.equal(reduceEncounterCrew(store, resident.creatureId, 'miner'), true)
  assert.equal(store.getState().robots[0].id, 'miner-1')
  startAutopilot(store, world, requested)
  assert.equal(new Set(store.getState().robots.map(robot => robot.id)).size, 2)
})
