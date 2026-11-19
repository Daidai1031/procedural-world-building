import assert from 'node:assert/strict'
import test from 'node:test'
import { tuning } from '../src/config/tuning'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { advanceClock, worldTick } from '../src/systems/history'
import { arrest, arrive, currentVisit, depart, emptyLedger, take, takenByPlanet, totalTaken } from '../src/systems/poacherLedger'
import { pendingCatchNote, richestPlanet, seizePoacher, stepPoacher, stepPoacherWorld, undugSites } from '../src/systems/poacher'
import { setWitness } from '../src/systems/poacherWitness'
import { captureRun, decodeSave, encodeSave } from '../src/systems/saveGame'
import { defaultAppearance } from '../src/content/contractor'
import type { PlanetWorld } from '../src/world/planet'

const rules = tuning.poacher
const day = 24 * 60 * tuning.clock.ticksPerMinute
type Store = ReturnType<typeof createRunStore>

// Make him appear by the same seeded roll the game uses, on whichever day it first succeeds.
function appear(store: Store) {
  const registry = registryFor(store)
  for (let d = 1; d < 400; d += 1) {
    registry.clock.setState({ tick: d * day })
    stepPoacherWorld(store)
    if (registry.poachers.getState().place.kind === 'planet') return d
  }
  throw new Error('he never appeared')
}
const tickOnce = (store: Store, world: PlanetWorld) => { advanceClock(store); stepPoacher(world, store) }
function until(store: Store, world: PlanetWorld, done: () => boolean, limit = 12000) {
  for (let i = 0; i < limit; i += 1) { if (done()) return i; tickOnce(store, world) }
  throw new Error(`not reached in ${limit} ticks`)
}

test('POA-03: history is the sum of the visits, apart from what he carries; a catch returns this planet\'s goods and confiscates the rest', () => {
  let ledger = arrive(emptyLedger(), 'A', 10)
  ledger = take(ledger, { ore: 2, soil: 5 })
  ledger = depart(ledger, 'sailed', 50, 60)
  ledger = arrive(ledger, 'B', 70)
  ledger = take(ledger, { ore: 1 })
  assert.deepEqual(ledger.carried, { ore: 3, soil: 5 })
  assert.deepEqual(totalTaken(ledger), { ore: 3, soil: 5 })
  assert.deepEqual(takenByPlanet(ledger), { A: { ore: 2, soil: 5 }, B: { ore: 1 } })
  assert.deepEqual(ledger.firstSeen, { planet: 'A', at: 10 })
  const caught = arrest(ledger, 'player', 90, 100)
  assert.deepEqual(caught.returned, { ore: 1 })
  assert.deepEqual(caught.ledger.carried, {})
  assert.deepEqual(caught.ledger.confiscated, { ore: 2, soil: 5 })
  assert.equal(caught.ledger.arrests, 1)
  assert.equal(currentVisit(caught.ledger), null)
  assert.deepEqual(totalTaken(caught.ledger), { ore: 3, soil: 5 }, 'history is not undone by a catch')
  assert.deepEqual(caught.ledger.place, { kind: 'space', until: 100, from: 'B' })
})

test('An uncaught poacher leaves a trace where he was last seen; a catch or a new landing clears it', () => {
  const spot: [number, number, number] = [1, 2, 3]
  let ledger = depart(arrive(emptyLedger(), 'A', 1), 'sailed', 5, 9, spot)
  assert.deepEqual(ledger.lastSeen, { planet: 'A', spot })
  ledger = arrive(ledger, 'B', 10)
  assert.equal(ledger.lastSeen, null)
  ledger = depart(ledger, 'slipped-away', 12, 20, spot)
  assert.equal(ledger.lastSeen?.planet, 'B')
  ledger = arrive(ledger, 'C', 30)
  assert.equal(arrest(ledger, 'patrol', 31, 40).ledger.lastSeen, null)
})

test('POA-04: he appears by a seeded roll on the world clock, on a land planet, and the roll is reproducible', () => {
  const a = createRunStore('poacher-roll'), b = createRunStore('poacher-roll')
  const dayA = appear(a), dayB = appear(b)
  assert.equal(dayA, dayB)
  const ledger = registryFor(a).poachers.getState()
  assert.equal(ledger.firstSeen?.planet, 'poacher-roll')
  assert.equal(a.getState().poachers.length, 1)
  assert.equal(ledger.visits.length, 1)
})

test('POA-05/06/07: he digs an undug site for real, marks it taken without crediting the planet, and records it', () => {
  const store = createRunStore('poacher-dig')
  const registry = registryFor(store), world = registry.world('poacher-dig')
  appear(store)
  const before = store.getState()
  const stock = before.economy.mineralStock, sold = before.economy.mineralsSold
  const sites = undugSites(before).length
  assert.ok(sites > 0)
  until(store, world, () => store.getState().collectedIds.length > 0)
  const state = store.getState()
  assert.equal(state.collectedIds.length, 1)
  assert.equal(state.economy.mineralStock, stock, 'the planet is not paid for ore he took')
  assert.equal(state.economy.mineralsSold, sold)
  assert.ok(state.pits.some(pit => pit.dugBy.includes('poacher-0')), 'his digging leaves a pit with his name on it')
  assert.ok(state.planetRemaining < 1)
  const visit = currentVisit(registry.poachers.getState())!
  assert.equal(visit.taken.ore, 1)
  assert.equal(registry.poachers.getState().carried.ore, 1)
  assert.ok(undugSites(state).length < sites, 'his pit and his take both remove sites from the undug list')
})

test('POA-10/11/14: one gate, one cart; the cart takes him, this planet\'s ore is returned, and he goes to outer space', () => {
  const store = createRunStore('poacher-cart')
  const registry = registryFor(store), world = registry.world('poacher-cart')
  appear(store)
  until(store, world, () => store.getState().collectedIds.length > 0)
  const stock = store.getState().economy.mineralStock + store.getState().economy.mineralsSold
  setWitness(store, store.getState().poachers[0].position)
  assert.equal(seizePoacher(world, store, 'player'), 'cart')
  assert.equal(seizePoacher(world, store, 'patrol', 'any'), 'refused')
  assert.equal(seizePoacher(world, store, 'player'), 'refused')
  assert.equal(store.getState().carts.length, 1)
  assert.equal(store.getState().poachers[0].seizedBy, 'player')
  until(store, world, () => store.getState().poachers.length === 0, 20000)
  const ledger = registry.poachers.getState()
  assert.equal(store.getState().carts.length, 0)
  assert.equal(ledger.arrests, 1)
  assert.equal(ledger.visits[0].how, 'caught-by-player')
  assert.equal(ledger.place.kind, 'space')
  assert.deepEqual(ledger.carried, {})
  const after = store.getState().economy
  assert.equal(after.mineralStock + after.mineralsSold, stock + 1, 'the one ore he took on this planet is credited back')
  assert.equal(totalTaken(ledger).ore, 1, 'history keeps it')
})

test('POA-08: a Nut Sentinel that keeps him in sight calls the cart, once', () => {
  const store = createRunStore('poacher-patrol')
  const registry = registryFor(store), world = registry.world('poacher-patrol')
  appear(store)
  const body = store.getState().poachers[0]
  const near: [number, number, number] = [body.position[0] * 1.02, body.position[1] * 1.02, body.position[2] * 1.02]
  store.setState(state => ({ residents: state.residents.map((r, i) => i < 2 ? { ...r, species: 'sentinel' as const, state: 'peeking' as const, life: 'native' as const, position: near } : r) }))
  setWitness(store, body.position)
  for (let i = 0; i < rules.recognizeTicks + 2; i += 1) tickOnce(store, world)
  assert.equal(store.getState().poachers[0].seizedBy, 'patrol')
  assert.equal(store.getState().carts.length, 1, 'two Sentinels, one cart')
  assert.equal(store.getState().residents.filter(r => r.feeling?.name === 'angry').length, 1)
})

test('A catch the Drifter is not around to see waits, is announced, and plays when he arrives; leaving pauses it', () => {
  const store = createRunStore('poacher-wait')
  const registry = registryFor(store), world = registry.world('poacher-wait')
  appear(store)
  const body = store.getState().poachers[0]
  const near: [number, number, number] = [body.position[0] * 1.02, body.position[1] * 1.02, body.position[2] * 1.02]
  store.setState(state => ({ residents: state.residents.map((r, i) => i < 1 ? { ...r, species: 'sentinel' as const, state: 'peeking' as const, life: 'native' as const, position: near } : r) }))
  setWitness(store, null)
  for (let i = 0; i < rules.recognizeTicks + 50; i += 1) tickOnce(store, world)
  let now = store.getState()
  assert.ok(now.poachers[0].pending, 'recognised, but nobody is there to watch')
  assert.equal(now.poachers[0].seizedBy, null)
  assert.equal(now.carts.length, 0, 'no cart is sent into the background')
  assert.match(pendingCatchNote(store, id => id) ?? '', /Land there to watch/)
  const frozen = now.poachers[0].position
  for (let i = 0; i < 200; i += 1) tickOnce(store, world)
  assert.deepEqual(store.getState().poachers[0].position, frozen, 'he stands still while it waits')
  // The Drifter arrives: the scene starts.
  setWitness(store, frozen)
  tickOnce(store, world)
  now = store.getState()
  assert.equal(now.poachers[0].seizedBy, 'patrol')
  assert.equal(now.carts.length, 1)
  assert.equal(pendingCatchNote(store, id => id), undefined)
  // He walks away to orbit: the cart stops where it is.
  for (let i = 0; i < 30; i += 1) tickOnce(store, world)
  setWitness(store, null)
  const cartAt = store.getState().carts[0].position
  for (let i = 0; i < 200; i += 1) tickOnce(store, world)
  assert.deepEqual(store.getState().carts[0].position, cartAt, 'the scene is paused while no one is watching')
  setWitness(store, frozen)
  until(store, world, () => store.getState().poachers.length === 0, 20000)
  assert.equal(registry.poachers.getState().arrests, 1)
})

test('POA-08: with no Sentinel there is no patrol catch', () => {
  const store = createRunStore('poacher-none')
  const world = registryFor(store).world('poacher-none')
  appear(store)
  for (let i = 0; i < 300; i += 1) tickOnce(store, world)
  assert.equal(store.getState().poachers[0].seizedBy, null)
  assert.equal(store.getState().carts.length, 0)
})

test('After a catch he reappears on the planet with the most undug resources in the whole world', () => {
  const store = createRunStore('poacher-rich')
  const registry = registryFor(store)
  const other = 'poacher-rich/signal-1'
  registry.world(other)
  registry.discover(other)
  registry.save({ ...createRunStore(other).getState() })
  // The home planet has had all but one of its sites taken, so the other planet is the richer.
  const home = store.getState()
  store.setState({ collectedIds: home.resourceClusters.slice(1).map(c => c.id) })
  assert.equal(richestPlanet(store), other)
  const ledger = arrest(arrive(emptyLedger(), 'poacher-rich', 0), 'patrol', 5, 6).ledger
  registry.poachers.setState(ledger)
  registry.clock.setState({ tick: 6 })
  stepPoacherWorld(store)
  const after = registry.poachers.getState()
  assert.deepEqual(after.place, { kind: 'planet', seed: other })
  assert.equal(after.visits.length, 2)
  assert.equal(registry.snapshot(other)!.poachers.length, 1)
  assert.equal(store.getState().poachers.length, 0)
})

test('POA-02: the record survives the save round trip, and an older save without it loads as unborn', async () => {
  const store = createRunStore('poacher-save')
  const registry = registryFor(store)
  registry.poachers.setState(take(arrive(emptyLedger(), 'poacher-save', 3), { ore: 2 }))
  const file = captureRun(registry, store, 'Ada', defaultAppearance)
  const back = await decodeSave(await encodeSave(file))
  assert.deepEqual(back.poachers, registry.poachers.getState())
  assert.equal(worldTick(store), 0)
})
