import { systemPlanets } from '../src/systems/system'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRunStore } from '../src/state/runState'
import { broadcast, distantPlanets, travelTo, visiblePlanetCount } from '../src/systems/signal'
import { tuning } from '../src/config/tuning'
import { registryFor } from '../src/state/planets'
import { stepBackgroundPlanets } from '../src/systems/simulation'
import { pauseRobot, setWorkArea, startRobot, surfaceRadius } from '../src/systems/miner'

test('crews keep mining off planet, sharing funds without advancing transport twice', () => {
  const store = createRunStore('1380')
  const registry = registryFor(store)
  const world = registry.world('1380')
  const mineral = store.getState().resourceClusters.find(c => c.category === 'mineral')!
  const length = Math.hypot(...mineral.position)
  const direction = mineral.position.map(v => v / length) as [number, number, number]
  const reach = surfaceRadius(world.densityAt, direction)
  setWorkArea(store, 'miner-0', { center: direction.map(v => v * reach) as [number, number, number], radius: tuning.miner.area.max })
  startRobot(store, 'miner-0')
  const funds = store.getState().metrics.capital
  travelTo(store, '1380/signal-1')
  assert.equal(store.getState().loadout.activeTool, 'auto')
  for (let i = 0; i < 6000 && !registry.snapshot('1380')!.robots[0].collectedMinerals; i++) stepBackgroundPlanets(store)
  const home = registry.snapshot('1380')!
  assert.ok(home.robots[0].collectedMinerals > 0)
  assert.ok(home.simTick > 0)
  assert.ok(world.planetRemaining < 1)
  assert.equal(store.getState().simTick, 0, 'visible planet is not stepped by the background runner')
  assert.equal(registry.logistics.getState().tick, 0)
  assert.ok(home.economy.electricitySpent > 0)
  assert.ok(Math.abs(store.getState().metrics.capital - (funds + home.economy.revenue - home.economy.electricitySpent)) < 1e-8)
  const capital = store.getState().metrics.capital
  travelTo(store, '1380')
  assert.equal(store.getState().simTick, home.simTick)
  assert.equal(store.getState().robots[0].collectedMinerals, home.robots[0].collectedMinerals)
  assert.equal(store.getState().metrics.capital, capital)
  assert.equal(world.dirtyChunkCount, 0, 'returning refreshes terrain edited in the background')

  pauseRobot(store, 'miner-0')
  const paused = store.getState().robots[0]
  travelTo(store, '1380/signal-1')
  stepBackgroundPlanets(store)
  assert.deepEqual(registry.snapshot('1380')!.robots[0], paused)
  const tick = registry.snapshot('1380')!.simTick
  store.setState(state => ({ economy: { ...state.economy, bankrupt: true } }))
  stepBackgroundPlanets(store)
  assert.equal(registry.snapshot('1380')!.simTick, tick)
})

const antenna = (id: string) => ({ id, kind: 'antenna' as const, position: [0, 2, 0] as [number, number, number], normal: [0, 1, 0] as [number, number, number], bornTick: 0 })

test('broadcasting needs an antenna and adds exposure per antenna', () => {
  const store = createRunStore('signal')
  assert.equal(broadcast(store), false)
  store.setState({ structures: [antenna('a'), antenna('b')] })
  assert.equal(broadcast(store), true)
  assert.deepEqual(store.getState().signal, { hasBroadcast: true, broadcastCount: 1, exposureScore: 2 })
  assert.equal(store.getState().hidden.cosmicExposure, 2)
})

test('distant planets appear only after enough broadcasts, up to a limit', () => {
  const { planetsAfter, maxPlanets } = tuning.signal
  assert.equal(visiblePlanetCount(planetsAfter - 1), 0)
  assert.equal(visiblePlanetCount(planetsAfter), 1)
  assert.equal(visiblePlanetCount(planetsAfter + 100), maxPlanets)
  const planets = distantPlanets('home')
  assert.equal(planets.length, maxPlanets)
  assert.deepEqual(planets, distantPlanets('home'))
  assert.equal(new Set(planets.map(p => p.seed)).size, maxPlanets)
})

test('travelling starts a fresh planet and keeps only the funds', () => {
  const store = createRunStore('home')
  store.setState(s => ({ metrics: { ...s.metrics, capital: 37 }, structures: [antenna('a')], economy: { ...s.economy, mineralStock: 4 } }))
  broadcast(store)
  travelTo(store, 'home/signal-1')
  const state = store.getState()
  assert.equal(state.seed, 'home/signal-1')
  assert.equal(state.metrics.capital, 37)
  assert.equal(state.structures.length, 0)
  assert.equal(state.economy.mineralStock, 0)
  assert.equal(state.signal.broadcastCount, 0)
})

test('PLN-T1: edits, stock and structures survive a visit elsewhere, and funds are shared', async () => {
  const { registryFor } = await import('../src/state/planets')
  const store = createRunStore('home')
  const registry = registryFor(store)
  const home = registry.world('home')
  const density = home.densityAt(0, 5, 0)
  const point = { x: 0, y: 5, z: 0 }
  home.edit('dig', point, 1.5, 'radial')
  const edited = home.densityAt(0, 5, 0)
  assert.notEqual(edited, density)
  store.setState(s => ({ structures: [antenna('a')], inventory: { ...s.inventory, soil: 7 }, metrics: { ...s.metrics, capital: 11 }, collectedIds: ['x'], simTick: 99 }))
  travelTo(store, 'home/signal-1')
  assert.equal(store.getState().structures.length, 0)
  store.setState(s => ({ metrics: { ...s.metrics, capital: 25 } }))
  travelTo(store, 'home')
  const back = store.getState()
  assert.equal(registry.world('home'), home)
  assert.equal(home.densityAt(0, 5, 0), edited)
  assert.equal(back.structures.length, 1)
  assert.equal(back.inventory.soil, 7)
  assert.deepEqual(back.collectedIds, ['x'])
  assert.equal(back.simTick, 99)
  assert.equal(back.metrics.capital, 25)
  travelTo(store, 'home/signal-1')
  travelTo(store, 'home')
  assert.equal(store.getState().inventory.soil, 7)
  assert.deepEqual(registry.list.getState().planets.map(p => p.seed), ['home', 'home/signal-1'])
})

test('PLN-T2: home keeps its values; signal planets vary size, relief and abundance independently', async () => {
  const { planetConfig } = await import('../src/world/planet')
  const { generateResourceClusters } = await import('../src/world/resourceClusters')
  assert.deepEqual(planetConfig('home'), tuning.planets.home)
  const { shapeDistance } = await import('../src/world/planet')
  const configs = Array.from({ length: 40 }, (_, i) => planetConfig(`home/signal-${i + 1}`))
  for (const key of ['radius', 'relief', 'minerals', 'residents'] as const) {
    const values = configs.map(c => c[key])
    const [min, max] = tuning.planets[key]
    assert.ok(values.every(v => v >= min && v <= max), key)
    assert.ok(Math.max(...values) - Math.min(...values) > (max - min) * 0.5, `${key} spreads across its range`)
  }
  // D-056: all three solids appear, only spheres carry relief, and some spheres are exactly smooth.
  assert.deepEqual([...new Set(configs.map(c => c.shape))].sort(), [...tuning.planets.shapes].sort())
  assert.ok(configs.filter(c => c.shape !== 'sphere').every(c => c.relief === 0))
  assert.ok(configs.some(c => c.shape === 'sphere' && c.relief === 0) && configs.some(c => c.shape === 'sphere' && c.relief > 0.1))
  // Every solid stays inside the voxel world at the largest size and is solid at the center, empty far away.
  for (const shape of tuning.planets.shapes) {
    const size = tuning.planets.radius[1] * 6
    assert.ok(shape === 'donut' ? shapeDistance(shape, size, size * tuning.planets.donut.major, 0, 0) < 0 : shapeDistance(shape, size, 0, 0, 0) < 0, shape)
    for (let i = 0; i < 600; i += 1) {
      const y = 1 - (2 * i + 1) / 600, ring = Math.sqrt(1 - y * y), angle = i * 2.39996
      assert.ok(shapeDistance(shape, size, Math.cos(angle) * ring * 2.9, y * 2.9, Math.sin(angle) * ring * 2.9) > 0, shape + ' stays inside the voxel world')
    }
  }
  // The donut has a hole through its middle; the apple has a bite out of its surface.
  assert.ok(shapeDistance('donut', 2, 0, 0, 0) > 0 && shapeDistance('apple', 2, 3.5, 0, 0) > 0)
  assert.ok(shapeDistance('apple', 2, ...([0.2, 0.25, 0.95].map(v => v * 2.2) as [number, number, number])) > 0, 'the bite is empty')
  // Independence: a large planet is not automatically rich, and vice versa.
  assert.ok(configs.some(c => c.radius > 0.3 && c.minerals < 1) && configs.some(c => c.radius < 0.28 && c.minerals > 1.2))
  const rich = configs.findIndex(c => c.minerals > 1.5), poor = configs.findIndex(c => c.minerals < 0.7)
  const minerals = (i: number) => generateResourceClusters(`home/signal-${i + 1}`).filter(c => c.category === 'mineral').length
  assert.ok(minerals(rich) > minerals(poor))
  assert.deepEqual(planetConfig('home/signal-3'), planetConfig('home/signal-3'))
})

test('SYS: the overview lists visited planets and unvisited signal planets once, near their sender', async () => {
  const { systemPlanets, planetPosition } = await import('../src/systems/system')
  const store = createRunStore('home')
  store.setState({ signal: { hasBroadcast: true, broadcastCount: 50, exposureScore: 50 } })
  let planets = systemPlanets(store)
  assert.equal(planets.filter(p => p.visited).length, 1)
  assert.equal(planets.length, 1 + tuning.signal.maxPlanets)
  travelTo(store, 'home/signal-1')
  planets = systemPlanets(store)
  assert.equal(new Set(planets.map(p => p.seed)).size, planets.length)
  assert.equal(planets.find(p => p.active)?.seed, 'home/signal-1')
  assert.equal(planets.filter(p => p.visited).length, 2)
  const [x, y, z] = planetPosition('home/signal-1')
  const reach = Math.hypot(x, y, z)
  assert.ok(reach > 5 && reach < 12)
})


test('the whole system caps at ten worlds including home and unvisited responses', () => {
  const store = createRunStore('capped')
  const registry = registryFor(store)
  store.setState({ signal: { hasBroadcast: true, broadcastCount: 100, exposureScore: 100 } })
  const first = systemPlanets(store)
  assert.equal(first.length, 6)
  registry.save({ ...store.getState(), seed: 'capped/signal-1' })
  const full = systemPlanets(store)
  assert.equal(full.length, 10)
  assert.ok(registry.atCapacity)
  assert.ok(full.some(planet => planet.seed === 'capped'))
  assert.ok(full.some(planet => !planet.visited), 'unvisited discoveries count toward the cap')
  registry.save({ ...store.getState(), seed: 'capped/signal-2' })
  assert.deepEqual(systemPlanets(store).map(planet => planet.seed).sort(), full.map(planet => planet.seed).sort(), 'later signals never displace admitted planets')
  const before = store.getState()
  travelTo(store, 'capped/signal-1/signal-5')
  assert.equal(store.getState(), before, 'an eleventh planet cannot be visited')
  assert.throws(() => registry.world('overflow'), /Planet limit/)
  registry.save({ ...store.getState(), seed: 'overflow' })
  assert.equal(registry.snapshot('overflow'), undefined)
  travelTo(store, 'capped/signal-1')
  assert.equal(store.getState().seed, 'capped/signal-1', 'known planets remain reachable at the cap')
  travelTo(store, 'capped')
  assert.equal(store.getState().seed, 'capped')
  assert.equal(systemPlanets(store).length, 10)
})
