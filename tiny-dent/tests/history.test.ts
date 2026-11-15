import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tuning } from '../src/config/tuning'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { actorName, advanceClock, formatClock, pitAt, recordDig, recordFill, worldTick } from '../src/systems/history'
import { addStructure, plantKind, stepStructures } from '../src/systems/structures'
import { vegetation } from '../src/content/vegetation'
import { fieldCardFor, groundHit, pitCard } from '../src/systems/fieldVisit'
import type { Resident } from '../src/state/runState'
import { HALF } from '../src/systems/geometry'

const minute = tuning.clock.ticksPerMinute

test('D-082: the world clock starts on day 1 at the start hour and rolls over at midnight', () => {
  assert.equal(formatClock(0), 'Day 1 · 06:00')
  assert.equal(formatClock(minute * 75), 'Day 1 · 07:15')
  assert.equal(formatClock(minute * 18 * 60), 'Day 2 · 00:00')
  const store = createRunStore('history-clock')
  advanceClock(store); advanceClock(store)
  assert.equal(worldTick(store), 2)
  assert.equal(registryFor(store).clock.getState().tick, 2)
})

test('D-082: nearby digs make one pit with every digger; a fill is recorded once per hand and time', () => {
  const store = createRunStore('history-pits')
  recordDig(store, [1, 0, 0], 0.1, 'miner-0')
  for (let i = 0; i < minute * 3; i += 1) advanceClock(store)
  recordDig(store, [1.05, 0, 0], 0.1, 'player')
  recordDig(store, [0, 1, 0], 0.1, 'miner-1')
  const { pits } = store.getState()
  assert.equal(pits.length, 2)
  assert.deepEqual(pits[0].dugBy, ['miner-0', 'player'])
  assert.equal(pits[0].digs, 2)
  assert.equal(pits[0].firstAt, 0)
  assert.equal(pits[0].lastAt, minute * 3)
  recordFill(store, [1, 0, 0], 0.1, 'builder-0')
  advanceClock(store)
  recordFill(store, [1, 0, 0], 0.1, 'builder-0')
  recordFill(store, [5, 5, 5], 0.1, 'builder-0')
  const [pit, other] = store.getState().pits
  assert.equal(pit.fills.length, 1, 'the same Builder at the same pit within the repeat window is one fill')
  assert.equal(pit.fills[0].at, minute * 3 + 1)
  assert.equal(other.fills.length, 0)
  assert.equal(pitAt(store.getState().pits, [1.02, 0, 0])?.id, pit.id)
  assert.equal(pitAt(store.getState().pits, [3, 0, 0]), null)
  const card = pitCard(pit)
  assert.equal(card.title, 'Filled pit')
  assert.deepEqual(card.facts?.map(fact => fact.label), ['Dug', 'Dug by', 'Cuts', 'Filled'])
  assert.equal(card.facts?.[1].value, 'Miner 1, You, from orbit')
  assert.equal(card.facts?.[3].value, `Leveler 1 · ${formatClock(minute * 3 + 1)}`)
})

test('D-082: a plant notes who sowed it, when, and when it reached each later stage', () => {
  const store = createRunStore('history-plants')
  const world = registryFor(store).world('history-plants')
  for (let i = 0; i < 40; i += 1) advanceClock(store)
  addStructure(store, 'plant', [0, 1, 0], [0, 1, 0], 'gardener-0')
  const { growTicks, stages } = tuning.structures
  for (let i = 0; i < growTicks * (stages - 1); i += 1) {
    advanceClock(store)
    store.setState(state => ({ simTick: state.simTick + 1 }))
    stepStructures(world, store)
  }
  const plant = store.getState().structures.find(structure => structure.id === 'plant-0')!
  assert.equal(plant.by, 'gardener-0')
  assert.equal(plant.bornAt, 40)
  assert.deepEqual(plant.grownAt, [40 + growTicks, 40 + growTicks * 2])
  const card = fieldCardFor({ id: plant.id, kind: 'plant', position: plant.position, stage: 2, structure: plant }, 'history-plants')
  // D-087: the kicker names which of the material's plants it is.
  assert.equal(card.kicker, `Vegetation · ${vegetation[plantKind('history-plants', plant.id)].name} · plant 1`)
  assert.deepEqual(card.facts?.map(fact => fact.value), [formatClock(40), 'Gardener 1', formatClock(40 + growTicks), formatClock(40 + growTicks * 2)])
  assert.equal(actorName('plant-3'), 'Seeded by plant 4')
})

test('D-082: a resident card gives its number and its satisfaction; a visitor names its home planet', () => {
  const resident = createRunStore('history-residents').getState().residents[2]
  const native = fieldCardFor({ id: resident.id, kind: 'resident', position: resident.position, creature: { ...resident, comfort: 0.734 } }, 'history-residents')
  assert.deepEqual(native.facts, [{ label: 'Resident', value: 'No. 3' }, { label: 'Satisfaction', value: '73%' }])
  const visitor: Resident = { ...resident, id: resident.creatureId, origin: 'elsewhere', life: 'exploring' }
  const card = fieldCardFor({ id: visitor.id, kind: 'resident', position: visitor.position, creature: visitor }, 'history-residents', () => 'KX-500')
  assert.equal(card.facts?.[0].value, 'No. 3 of KX-500')
})

test('D-082: a ray finds the ground surface where density turns solid', () => {
  // A ball of radius 1 about the planet center; the field is read in grid coordinates and is negative inside.
  const ball = (x: number, y: number, z: number) => Math.hypot(x, y - HALF, z) - 1
  const hit = groundHit([0, 1.4, 0], [0, -1, 0], ball, 1.4)
  assert.ok(hit)
  assert.ok(Math.abs(hit.distance - 0.4) < 0.002)
  assert.ok(Math.abs(hit.point[1] - 1) < 0.002)
  assert.equal(groundHit([0, 1.4, 0], [0, 1, 0], ball, 1.4), null)
})
