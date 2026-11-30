import { finishStation } from './fixtures/station'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { buildRoute, cancelShipment, closeRoute, creatureIds, logisticsOf, planetState, shipFrom, stepLogistics } from '../src/systems/logistics'
import { destinationScore, setTravelCaps, stepDepartures, travelCounts } from '../src/systems/diaspora'
import { travelTo } from '../src/systems/signal'
import { tuning } from '../src/config/tuning'
import type { ResidentKind } from '../src/content/residents'
import { arrivalSpot } from '../src/systems/residents'
import { scale, unit } from '../src/systems/geometry'
import { deposit } from '../src/systems/inventory'

const A = 'home', B = 'home/signal-1', C = 'home/signal-2'
type Store = ReturnType<typeof createRunStore>
function network(extra = false) {
  const store = createRunStore(A)
  store.setState(s => ({ metrics: { ...s.metrics, capital: 10000 } }))
  finishStation(store)
  for (const seed of extra ? [B, C] : [B]) {
    travelTo(store, seed)
    finishStation(store)
    assert.ok(buildRoute(store, A).ok)
    store.setState({ residents: [] })
  }
  travelTo(store, A)
  return store
}
function locals(store: Store, count: number, species: ResidentKind = 'facet') {
  const seed = store.getState().seed
  const sample = createRunStore(seed).getState().residents[0]
  store.setState({ residents: Array.from({ length: count }, (_, i) => ({ ...sample,
    id: `local-${i}`, creatureId: `${seed}#local-${i}`, origin: seed, species, life: 'native',
    comfort: 0, home: null, homeValid: false, position: [i * 0.1, 2, 0], passport: [],
  })) })
}
function open(store: Store, caps = 8) {
  travelTo(store, B)
  setTravelCaps(store, { openness: caps })
  travelTo(store, A)
  setTravelCaps(store, { outward: caps })
}
const trains = (store: Store) => logisticsOf(store).getState().shipments.filter(s => s.status === 'transit')
const until = (store: Store, tick: number) => { while (logisticsOf(store).getState().tick < tick) stepLogistics(store) }

test('a route automatically carries eligible residents with the new default limits', () => {
  const store = network()
  const defaults = createRunStore('defaults').getState()
  registryFor(store).patchSnapshot(B, () => ({ openness: defaults.openness, outward: defaults.outward }))
  store.setState({ openness: defaults.openness, outward: defaults.outward })
  locals(store, 2)
  until(store, tuning.diaspora.checkEvery)
  assert.equal(trains(store).length, 1)
  assert.equal(trains(store)[0].to, B)
  assert.equal(travelCounts(store, B).visitors, 1)
})

test('DIA-04: three least satisfied Cairns prefer a world with other species', () => {
  const store = network(true)
  locals(store, 4, 'cairn')
  store.setState(s => ({ residents: [...s.residents].reverse().map((r, i) => ({ ...r, comfort: i * 0.01 })) }))
  const expected = store.getState().residents.slice(0, 3).map(r => r.creatureId)
  open(store, 3)
  travelTo(store, C)
  locals(store, 1, 'facet')
  setTravelCaps(store, { openness: 3 })
  travelTo(store, A)
  stepDepartures(store)
  assert.equal(trains(store)[0]?.to, C)
  assert.deepEqual(trains(store)[0].passengers.map(r => r.creatureId), expected)
  assert.equal(store.getState().residents.length, 1)
})

test('LOG/DIA: an off-screen origin loses only its shipped stock, and cancel restores it once', () => {
  const store = network()
  deposit(store, 'soil', 5)
  const tick = store.getState().habitat.tick
  travelTo(store, B)
  const money = store.getState().metrics.capital
  const sent = shipFrom(store, A, B, [{ material: 'soil', amount: 3 }])
  assert.ok(sent.ok)
  assert.equal(planetState(store, A)!.inventory.soil, 2)
  assert.equal(planetState(store, A)!.habitat.tick, tick)
  assert.equal(planetState(store, B)!.inventory.soil, 0)
  assert.ok(cancelShipment(store, sent.value.id))
  assert.equal(cancelShipment(store, sent.value.id), false)
  assert.equal(planetState(store, A)!.inventory.soil, 5)
  assert.equal(store.getState().metrics.capital, money)
})

test('DIA-03: identical starting states produce identical bookings', () => {
  const book = () => {
    const store = network()
    locals(store, 3)
    open(store)
    until(store, tuning.diaspora.checkEvery)
    return trains(store)
  }
  assert.deepEqual(book(), book())
})

test('DIA-01/02: caps default to four, persist, clamp to whole 0–8, and reducing them expels nobody', () => {
  const store = network()
  locals(store, 2)
  const fresh = createRunStore('defaults')
  assert.equal(fresh.getState().openness, 4)
  assert.equal(fresh.getState().outward, 4)
  stepDepartures(store)
  assert.equal(trains(store).length, 0)
  open(store)
  setTravelCaps(store, { outward: 99, openness: -2 })
  assert.equal(store.getState().outward, 8)
  assert.equal(store.getState().openness, 0)
  travelTo(store, B)
  travelTo(store, A)
  assert.equal(store.getState().outward, 8)
  stepDepartures(store)
  assert.equal(trains(store).length, 1)
  assert.deepEqual(travelCounts(store, A), { visitors: 0, away: 1 })
  assert.deepEqual(travelCounts(store, B), { visitors: 1, away: 0 })
  setTravelCaps(store, { outward: 0 })
  assert.equal(store.getState().residents.length, 1)
  assert.equal(trains(store).length, 1)
  const sent = trains(store)[0]
  const money = store.getState().metrics.capital
  assert.ok(cancelShipment(store, sent.id))
  assert.equal(store.getState().metrics.capital, money + tuning.migration.seatFee)
  assert.deepEqual(travelCounts(store, A), { visitors: 0, away: 0 })
  assert.deepEqual(travelCounts(store, B), { visitors: 0, away: 0 })
  assert.equal(new Set(creatureIds(store)).size, 2)
})

test('DIA-03: one departure per check, the loneliest pebble goes first, and background booking does not step its world', () => {
  const store = network()
  locals(store, 3)
  store.setState(s => ({ residents: s.residents.map((r, i) => ({ ...r, position: i === 2 ? [0, -2, 0] : [i * 0.1, 2, 0] })) }))
  open(store)
  const before = store.getState()
  travelTo(store, B)
  stepDepartures(store)
  assert.equal(trains(store).length, 1)
  assert.equal(trains(store)[0].passengers[0].creatureId, `${A}#local-2`)
  const after = planetState(store, A)!
  assert.equal(after.habitat.tick, before.habitat.tick)
  assert.equal(after.simTick, before.simTick)
  assert.deepEqual(after.structures, before.structures)
  assert.equal(after.residents.length, 2)
})

test('DIA-02/03: two origins cannot reserve the last visitor seat twice', () => {
  const store = network(true)
  locals(store, 1)
  open(store, 1)
  travelTo(store, C)
  locals(store, 1)
  setTravelCaps(store, { outward: 1 })
  travelTo(store, A)
  stepDepartures(store)
  assert.equal(trains(store).length, 1)
  assert.equal(travelCounts(store, B).visitors, 1)
  assert.equal(planetState(store, C)!.residents.length, 1)
})

test('DIA-04: Cairns need three seats, travel together and return together for free if there is nobody to meet', () => {
  const store = network()
  locals(store, 3, 'cairn')
  open(store, 2)
  stepDepartures(store)
  assert.equal(trains(store).length, 0)
  open(store, 3)
  stepDepartures(store)
  const sent = trains(store)[0]
  assert.ok(sent)
  assert.equal(sent.passengers.length, 3)
  assert.equal(new Set(sent.passengers.map(r => r.travelGroup)).size, 1)
  assert.equal(travelCounts(store, B).visitors, 3)
  until(store, sent.arriveTick)
  assert.equal(planetState(store, B)!.residents.length, 3)
  assert.equal(travelCounts(store, A).away, 3)
  // Lowering either border does not prevent returning home.
  setTravelCaps(store, { openness: 0, outward: 0 })
  travelTo(store, B)
  setTravelCaps(store, { openness: 0, outward: 0 })
  const money = store.getState().metrics.capital
  until(store, sent.arriveTick + tuning.diaspora.cooldownTicks + tuning.diaspora.checkEvery)
  const back = trains(store)[0]
  assert.ok(back)
  assert.equal(back.to, A)
  assert.equal(back.fee, 0)
  assert.equal(back.passengers.length, 3)
  until(store, back.arriveTick)
  assert.equal(store.getState().metrics.capital, money)
  assert.equal(planetState(store, A)!.residents.length, 3)
  assert.ok(planetState(store, A)!.residents.every(r => !r.travelGroup))
  assert.deepEqual(travelCounts(store, A), { visitors: 0, away: 0 })
  assert.deepEqual(travelCounts(store, B), { visitors: 0, away: 0 })
  assert.equal(new Set(creatureIds(store)).size, 3)
})

test('DIA-03/05: content locals and legacy species stay, and Sentinels refuse another Sentinel', () => {
  const store = network()
  open(store)
  for (const species of ['slab', 'hermit', 'periscope', 'shard'] as const) {
    locals(store, 1, species)
    stepDepartures(store)
    assert.equal(trains(store).length, 0)
  }
  locals(store, 1)
  store.setState(s => ({ residents: s.residents.map(r => ({ ...r, comfort: 1 })) }))
  stepDepartures(store)
  assert.equal(trains(store).length, 0)
  locals(store, 1, 'sentinel')
  const native = store.getState().residents[0]
  travelTo(store, B)
  locals(store, 1, 'sentinel')
  travelTo(store, A)
  assert.equal(destinationScore(store, store.getState(), planetState(store, B)!, native), null)
  stepDepartures(store)
  assert.equal(trains(store).length, 0)
})

test('DIA-05: Fluffs refuse noisy ground, Crystal Crowns require quieter and shadier ground', () => {
  const store = network()
  locals(store, 1, 'crystal')
  const resident = store.getState().residents[0]
  const destination = planetState(store, B)!
  assert.equal(destinationScore(store, store.getState(), destination, resident), null, 'already quiet at home')
  locals(store, 1, 'moss')
  const fluff = store.getState().residents[0]
  const world = registryFor(store).world(B)
  const noisy = { ...destination, habitat: { ...destination.habitat, sources: Array.from({ length: tuning.diaspora.probeSites }, (_, i) => {
    const p = arrivalSpot(world, 'moss:travel', i)
    return { position: scale(unit(p), Math.hypot(...p) - tuning.residents.surfaceLift), level: 2 }
  }) } }
  assert.equal(destinationScore(store, store.getState(), noisy, fluff), null)
})

test('DIA-03: missing funds and a closed route leave every resident in place', () => {
  const store = network()
  locals(store, 1)
  open(store)
  store.setState(s => ({ metrics: { ...s.metrics, capital: 0 } }))
  stepDepartures(store)
  assert.equal(trains(store).length, 0)
  assert.equal(store.getState().residents.length, 1)
  assert.match(logisticsOf(store).getState().travelNotes[A], /funds/i)
  store.setState(s => ({ metrics: { ...s.metrics, capital: 100 } }))
  closeRoute(store, logisticsOf(store).getState().routes[0].id)
  stepDepartures(store)
  assert.equal(trains(store).length, 0)
  assert.equal(store.getState().residents.length, 1)
  const before = store.getState().metrics.capital
  const bad = shipFrom(store, 'unvisited', B, [], ['nobody'])
  assert.equal(bad.ok, false)
  assert.equal(store.getState().metrics.capital, before)
})

test('DIA-05: an inbound Sentinel reserves the destination against a second Sentinel', () => {
  const store = network()
  locals(store, 2, 'sentinel')
  const source = store.getState()
  const [first, second] = source.residents
  const sent = shipFrom(store, A, B, [], [first.creatureId])
  assert.ok(sent.ok)
  assert.equal(planetState(store, B)!.residents.length, 0)
  assert.equal(destinationScore(store, source, planetState(store, B)!, second), null)
})
