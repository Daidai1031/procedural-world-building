import assert from 'node:assert/strict'
import test from 'node:test'
import { tuning } from '../src/config/tuning'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { advanceClock, worldTick } from '../src/systems/history'
import { arrest, arrive, currentVisit, depart, emptyLedger, take, takenByPlanet, totalTaken } from '../src/systems/poacherLedger'
import { callSentinel, canCall, clearLine, pendingCatchNote, richestPlanet, seizePoacher, stepPoacher, stepPoacherWorld, undugSites } from '../src/systems/poacher'
import { HALF, distance } from '../src/systems/geometry'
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
  until(store, world, () => store.getState().poachers[0].phase === 'digging')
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
  until(store, world, () => store.getState().poachers[0].phase === 'digging')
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

test('POA-08: a Sentinel\'s line of sight follows the ground, so a hill hides him and the planet\'s roundness does not', () => {
  // A smooth ball of radius 2 (negative density is solid), with optional bumps of solid ground on it.
  const ball = (bumps: { at: [number, number, number]; r: number }[] = []) => ({
    densityAt: (x: number, y: number, z: number) => {
      const p: [number, number, number] = [x, y - HALF, z]
      let d = Math.hypot(...p) - 2
      for (const bump of bumps) d = Math.min(d, Math.hypot(p[0] - bump.at[0], p[1] - bump.at[1], p[2] - bump.at[2]) - bump.r)
      return d
    },
  }) as unknown as PlanetWorld
  const onBall = (angle: number): [number, number, number] => [2 * Math.sin(angle), 2 * Math.cos(angle), 0]
  const a = onBall(0), b = onBall(rules.sight / 2)
  assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - rules.sight) < 0.05, 'the two are about `sight` apart')
  assert.equal(clearLine(ball(), a, b), true, 'open ground at full sight distance is not hidden by the curve')
  const middle = onBall(rules.sight / 4)
  assert.equal(clearLine(ball([{ at: middle, r: rules.eyeHeight + 0.08 }]), a, b), false, 'a hill between them hides him')
  // The rim of his hole, right beside him, does not hide him.
  const rim = onBall(rules.sight / 2 - 0.05)
  assert.equal(clearLine(ball([{ at: rim, r: rules.eyeHeight + 0.04 }]), a, b), true, 'the ground at his feet is not a wall')
})

// Put Sentinels on the planet: residents `ids` become Nut Sentinels, at `where` (default: where they already are).
function makeSentinels(store: Store, count: number, where?: [number, number, number]) {
  store.setState(state => ({ residents: state.residents.map((r, i) => i < count
    ? { ...r, species: 'sentinel' as const, state: 'peeking' as const, life: 'native' as const, ...(where ? { position: where } : {}) } : r) }))
}
// The Drifter stays beside him the whole time, so the scene plays.
const watchedTick = (store: Store, world: PlanetWorld) => {
  const body = store.getState().poachers[0]
  if (body) setWitness(store, body.position)
  tickOnce(store, world)
}

test('Q14: a Sentinel at his side does not recognise him until he has started digging on this stay', () => {
  const store = createRunStore('poacher-q14')
  const world = registryFor(store).world('poacher-q14')
  appear(store)
  // A Sentinel that walks right beside him the whole time.
  const shadow = () => {
    const p = store.getState().poachers[0].position
    makeSentinels(store, 1, [p[0] * 1.02, p[1] * 1.02, p[2] * 1.02])
    setWitness(store, p)
  }
  let walked = 0
  while (store.getState().poachers[0].phase !== 'digging') {
    shadow(); tickOnce(store, world); walked += 1
    const now = store.getState().poachers[0]
    assert.equal(now.seizedBy, null, 'not before he digs')
    assert.ok(walked < 12000)
  }
  assert.ok(walked > rules.recognizeTicks, 'it had him in sight long enough to recognise him, had he been digging')
  for (let i = 0; i < rules.recognizeTicks + 2 && !store.getState().poachers[0].seizedBy; i += 1) { shadow(); tickOnce(store, world) }
  assert.equal(store.getState().poachers[0].seizedBy, 'patrol', 'caught at it')
})

test('Calling a Sentinel: the nearest one walks to him, holds him for the cart, and walks home', () => {
  const store = createRunStore('poacher-call')
  const registry = registryFor(store), world = registry.world('poacher-call')
  appear(store)
  makeSentinels(store, 2)
  const before = store.getState().residents.slice(0, 2).map(r => ({ id: r.id, position: r.position, state: r.state }))
  const body = store.getState().poachers[0]
  assert.equal(canCall(store.getState(), body.position), true)
  assert.equal(callSentinel(world, store), 'coming')
  assert.equal(callSentinel(world, store), 'refused', 'one call at a time')
  const deputy = store.getState().deputy!
  assert.ok(before.some(r => r.id === deputy.residentId))
  assert.equal(store.getState().residents.find(r => r.id === deputy.residentId)!.onDuty, true)
  assert.equal(store.getState().carts.length, 0, 'no cart until it has him')

  // It catches him: the catch is the player's (they called it), through the one gate, with one cart.
  for (let i = 0; i < 20000 && !store.getState().poachers[0]?.seizedBy; i += 1) watchedTick(store, world)
  assert.equal(store.getState().poachers[0].seizedBy, 'player')
  assert.equal(store.getState().carts.length, 1)
  assert.equal(store.getState().carts[0].sentinel, false, 'a Sentinel already holds him; the cart brings no other')
  assert.equal(store.getState().deputy!.phase, 'holding')
  const held = store.getState()
  assert.ok(distance(held.poachers[0].position, held.residents.find(r => r.id === deputy.residentId)!.position) < 0.3)

  // The cart takes him; the Sentinel goes home and is itself again.
  for (let i = 0; i < 20000 && store.getState().poachers.length; i += 1) watchedTick(store, world)
  assert.equal(registry.poachers.getState().visits[0].how, 'caught-by-player')
  for (let i = 0; i < 20000 && store.getState().deputy; i += 1) tickOnce(store, world)
  assert.equal(store.getState().deputy, null)
  const home = store.getState().residents.find(r => r.id === deputy.residentId)!
  const was = before.find(r => r.id === deputy.residentId)!
  assert.equal(home.onDuty, false)
  assert.deepEqual(home.position, was.position)
  assert.equal(home.state, was.state)
})

test('Calling a Sentinel where none lives: the cart brings one', () => {
  const store = createRunStore('poacher-call-cart')
  const registry = registryFor(store), world = registry.world('poacher-call-cart')
  appear(store)
  assert.equal(store.getState().residents.some(r => r.species === 'sentinel'), false)
  setWitness(store, store.getState().poachers[0].position)
  assert.equal(callSentinel(world, store), 'cart')
  assert.equal(store.getState().carts[0].sentinel, true)
  assert.equal(store.getState().deputy, null)
  for (let i = 0; i < 20000 && store.getState().poachers.length; i += 1) watchedTick(store, world)
  assert.equal(registry.poachers.getState().arrests, 1)
})

test('A called Sentinel keeps coming while the Drifter is away, holds him where he stands, and the catch plays when the Drifter comes', () => {
  const store = createRunStore('poacher-call-wait')
  const registry = registryFor(store), world = registry.world('poacher-call-wait')
  appear(store)
  makeSentinels(store, 1)
  assert.equal(callSentinel(world, store), 'coming')
  const id = store.getState().deputy!.residentId
  setWitness(store, null)
  for (let i = 0; i < 20000 && !store.getState().poachers[0].pending; i += 1) tickOnce(store, world)
  let now = store.getState()
  assert.equal(now.poachers[0].pending, id, 'it reached him and holds him')
  assert.equal(now.poachers[0].seizedBy, null)
  assert.equal(now.carts.length, 0, 'no cart into the background')
  assert.match(pendingCatchNote(store, seed => seed) ?? '', /Land there to watch/)
  const frozen = now.poachers[0].position
  for (let i = 0; i < 200; i += 1) tickOnce(store, world)
  assert.deepEqual(store.getState().poachers[0].position, frozen, 'he stands still while it holds him')
  // The Drifter arrives: the catch plays, as the player's, held by the Sentinel they called.
  setWitness(store, frozen)
  tickOnce(store, world)
  now = store.getState()
  assert.equal(now.poachers[0].seizedBy, 'player')
  assert.equal(now.poachers[0].captorId, id)
  assert.equal(now.carts.length, 1)
  assert.equal(now.deputy!.caught, true)
  for (let i = 0; i < 20000 && store.getState().poachers.length; i += 1) watchedTick(store, world)
  assert.equal(registry.poachers.getState().visits[0].how, 'caught-by-player')
})

test('A called Sentinel goes home if someone else catches him first', () => {
  const store = createRunStore('poacher-call-other')
  const world = registryFor(store).world('poacher-call-other')
  appear(store)
  makeSentinels(store, 1)
  assert.equal(callSentinel(world, store), 'coming')
  setWitness(store, store.getState().poachers[0].position)
  assert.equal(seizePoacher(world, store, 'patrol', 'someone-else'), 'cart')
  tickOnce(store, world)
  assert.equal(store.getState().deputy!.phase, 'going-home')
})
