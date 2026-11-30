import assert from 'node:assert/strict'
import test from 'node:test'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { tuning } from '../src/config/tuning'
import { travelTo } from '../src/systems/signal'
import { buildRoute, closeRoute, logisticsOf, materialTotal, planetState, ship, stepLogistics } from '../src/systems/logistics'
import { stepAutoFreight } from '../src/systems/autoFreight'
import { finishStation } from './fixtures/station'

const A = 'home', B = 'home/signal-1'
function network() {
  const store = createRunStore(A)
  store.setState(s => ({ metrics: { ...s.metrics, capital: 10000 } }))
  finishStation(store)
  store.setState(s => ({ depot: { ...s.depot!, warehouseBuilt: true }, inventory: { ...s.inventory, plastic: 80 } }))
  travelTo(store, B)
  finishStation(store)
  store.setState(s => ({ depot: { ...s.depot!, warehouseBuilt: true }, residents: [{ ...s.residents[0], request: 'plastic', home: [0, 2, 0] }] }))
  return store
}

test('one activation runs requested freight, accounts for inbound stock and delivers exactly once', () => {
  const store = network()
  const total = materialTotal(store, 'plastic')
  assert.ok(buildRoute(store, A).ok)
  logisticsOf(store).setState({ autoDispatch: false })
  for (let i = 0; i < tuning.diaspora.checkEvery; i++) stepLogistics(store)
  assert.equal(logisticsOf(store).getState().shipments.length, 0)
  logisticsOf(store).setState({ autoDispatch: true })
  for (let i = 0; i < tuning.diaspora.checkEvery; i++) stepLogistics(store)
  const sent = logisticsOf(store).getState().shipments[0]
  assert.equal(sent.from, A)
  assert.deepEqual(sent.cargo, [{ material: 'plastic', amount: tuning.patches.cost }])
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments.length, 1)
  while (logisticsOf(store).getState().tick <= sent.arriveTick + tuning.diaspora.checkEvery) stepLogistics(store)
  assert.equal(store.getState().inventory.plastic, tuning.patches.cost)
  assert.equal(logisticsOf(store).getState().shipments.length, 1)
  assert.equal(materialTotal(store, 'plastic'), total)
})

test('a purchased legacy port cannot bypass construction; pause and resume charge construction only once', () => {
  const store = network()
  store.setState(s => ({ spaceport: true, depot: { ...s.depot!, stationBuilt: false } }))
  const before = store.getState().metrics.capital
  assert.equal(buildRoute(store, A).ok, false)
  assert.equal(store.getState().metrics.capital, before)
  store.setState(s => ({ depot: { ...s.depot!, stationBuilt: true } }))
  const opened = buildRoute(store, A)
  assert.ok(opened.ok)
  // Older saves can contain a closed copy preceding the currently open route.
  logisticsOf(store).setState(s => ({ routes: [{ ...opened.value, id: 'legacy-closed', status: 'closed' }, ...s.routes] }))
  assert.equal(buildRoute(store, A).ok, false)
  logisticsOf(store).setState(s => ({ routes: s.routes.filter(r => r.id !== 'legacy-closed') }))
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments.length, 1)
  closeRoute(store, opened.value.id)
  const paid = store.getState().metrics.capital
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments.filter(s => s.status === 'transit').length, 0)
  const resumed = buildRoute(store, A)
  assert.ok(resumed.ok)
  assert.equal(resumed.value.id, opened.value.id)
  assert.equal(store.getState().metrics.capital, paid)
  assert.equal(logisticsOf(store).getState().routes.length, 1)
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments.filter(s => s.status === 'transit').length, 1)
  store.setState(s => ({ depot: { ...s.depot!, stationBuilt: false } }))
  assert.equal(ship(store, A, [{ material: 'plastic', amount: 1 }]).ok, false)
})

test('freight waits for warehouses and funds, preserves local demand, then retries automatically', () => {
  const store = network()
  assert.ok(buildRoute(store, A).ok)
  store.setState(s => ({ depot: { ...s.depot!, warehouseBuilt: false } }))
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments.length, 0)
  store.setState(s => ({ depot: { ...s.depot!, warehouseBuilt: true }, metrics: { ...s.metrics, capital: 0 } }))
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments.length, 0)
  registryFor(store).patchSnapshot(A, s => ({ inventory: { ...s.inventory, plastic: 30 }, residents: [{ ...s.residents[0], request: 'plastic', home: [0, 2, 0] }] }))
  store.setState(s => ({ metrics: { ...s.metrics, capital: 1000 } }))
  stepAutoFreight(store)
  assert.equal(logisticsOf(store).getState().shipments[0].cargo[0].amount, 6)
  assert.equal(planetState(store, A)!.inventory.plastic, 24)
})
