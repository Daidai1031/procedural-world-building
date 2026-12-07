import assert from 'node:assert/strict'
import test from 'node:test'
import { tuning } from '../src/config/tuning'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { startAutopilot } from '../src/systems/autopilot'
import { stepSimulation } from '../src/systems/simulation'
import { clearDepotGround, depotSpots, frameAt, onStationGround, smoothGround, warehouseCapacity, warehouseDisplay, warehouseGoods, warehouseHover, warehouseRoom, warehouseStealSpot, warehouseReady, warehouseSizeOf } from '../src/systems/depot'
import { onDepotGround } from '../src/systems/depotGround'
import { addStructure, isSowable, stepStructures, surfaceNormal } from '../src/systems/structures'
import { advanceClock, worldTick } from '../src/systems/history'
import { stepPoacher, summonPoacher, warehouseTarget } from '../src/systems/poacher'
import { setWitness } from '../src/systems/poacherWitness'
import { distance, HALF } from '../src/systems/geometry'
import { emptyInventory } from '../src/systems/inventory'
import { useTerrainTool } from '../src/tools/terrainTool'
import { spaceportSpot } from '../src/systems/trainArrival'
import type { PlanetWorld } from '../src/world/planet'

type Store = ReturnType<typeof createRunStore>

// An Auto crew with one Miner and one Rigger, run on the world clock as the game runs it.
function setup(seed: string, counts = { miner: 1, gardener: 0, rigger: 1, builder: 0 }) {
  const store = createRunStore(seed)
  const world = registryFor(store).world(seed)
  assert.equal(startAutopilot(store, world, counts), true)
  return { store, world }
}
const tick = (store: Store, world: PlanetWorld) => { advanceClock(store); stepSimulation(world, store) }
function until(store: Store, world: PlanetWorld, done: () => boolean, limit = 20000) {
  for (let i = 0; i < limit; i += 1) { if (done()) return i; tick(store, world) }
  throw new Error(`not reached in ${limit} ticks`)
}

test('a reserved station protects its terrain from manual brushes without blocking edits outside it', () => {
  const seed = '1380'
  const store = createRunStore(seed)
  const world = registryFor(store).world(seed)
  const spots = depotSpots(world, store.getState())
  store.setState({ depot: { ...spots, stationBuilt: false, warehouseBuilt: false, progress: 0, lastPickup: 0 } })
  const { station, frame } = spots
  const point = { x: station[0], y: station[1] + HALF, z: station[2] }
  const before = world.densityAt(point.x, point.y, point.z)
  const economy = store.getState().economy
  for (const mode of ['dig', 'add', 'flatten'] as const) {
    assert.equal(useTerrainTool(world, store, mode, point, 0.18, 'radial').changed, false, mode)
  }
  assert.deepEqual(store.getState().economy, economy)
  const edge = onStationGround(world, frame!, 4.3 * tuning.depot.stationScale, 0)
  assert.ok(useTerrainTool(world, store, 'dig', { x: edge[0], y: edge[1] + HALF, z: edge[2] }, 0.7, 'radial').removedSamples > 0)
  assert.equal(world.densityAt(point.x, point.y, point.z), before)
})

test('D-114: the station goes on the flattest open ground, level with it, the warehouse behind the cargo side', () => {
  for (const seed of ['depot-spots', '1380/signal-3']) {
    const store = createRunStore(seed)
    const world = registryFor(store).world(seed)
    const spots = depotSpots(world, store.getState())
    const frame = spots.frame!
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    // Up is the ground's, and it leans little from the radius (1380/signal-3 is a donut: its sides are walls).
    const radial = spots.station.map(v => v / Math.hypot(...spots.station))
    assert.ok(Math.acos(dot(frame.up, radial)) <= tuning.depot.maxTilt + 1e-9, `${seed}: level enough`)
    assert.ok(Math.abs(dot(frame.along, frame.up)) < 1e-9 && Math.abs(dot(frame.across, frame.up)) < 1e-9 && Math.abs(dot(frame.along, frame.across)) < 1e-9)
    // It is at least as flat as the seeded spaceport spot would have been.
    const seeded = frameAt(world, spaceportSpot(world, seed))
    const chosen = frameAt(world, spots.station)!
    if (seeded) assert.ok(chosen.spread <= seeded.spread + 1e-9, `${seed}: flatter than the seeded spot`)
    // The warehouse stands behind the robots' side of the rail.
    const apart = distance(spots.station, spots.warehouse)
    assert.ok(apart > 0.3 && apart < 0.6, `${seed}: clear of the pier (${apart.toFixed(2)} apart)`)
    assert.ok(dot([0, 1, 2].map(i => spots.warehouse[i] - spots.station[i]), frame.across) < -0.3, `${seed}: on the cargo side`)
  }
})

test('D-114: the Rigger builds the station, then the warehouse, then goes back to antennas', () => {
  const { store, world } = setup('depot-build')
  assert.equal(warehouseReady(store.getState()), false)
  until(store, world, () => !!store.getState().depot?.stationBuilt)
  assert.equal(store.getState().depot!.warehouseBuilt, false, 'the station comes first')
  assert.equal(store.getState().riggers[0].job, 'warehouse')
  until(store, world, () => warehouseReady(store.getState()))
  const rigger = store.getState().riggers[0]
  assert.equal(rigger.job, null)
  assert.equal(rigger.phase, 'scanning', 'and returns to its own work')
})

test('D-114: before the warehouse stands, ore is sold the moment it is dug, as before', () => {
  const { store, world } = setup('depot-before', { miner: 1, gardener: 0, rigger: 0, builder: 0 })
  until(store, world, () => store.getState().economy.mineralsSold > 0)
  assert.equal(store.getState().economy.mineralStock, 0)
  assert.equal(store.getState().depot ?? null, null, 'no Rigger, no depot')
})

test('D-114: with a warehouse, a Miner carries each site back to it; ore waits there until the freight sells it', () => {
  const { store, world } = setup('depot-haul')
  until(store, world, () => warehouseReady(store.getState()))
  const before = store.getState()
  const sold = before.economy.mineralsSold, stock = before.economy.mineralStock, soil = Object.values(before.inventory).reduce((a, b) => a + b, 0)
  // The Miner flies to the warehouse after its next site.
  until(store, world, () => store.getState().robots[0].phase === 'hauling')
  const hold = store.getState().robots[0].hold!
  assert.ok(hold.ore > 0 || hold.material > 0, 'it carries what the site gave')
  until(store, world, () => store.getState().robots[0].phase === 'scanning' && (store.getState().robots[0].hold?.ore ?? 0) === 0)
  const after = store.getState()
  assert.ok(after.economy.mineralStock > stock, 'the ore is in the warehouse')
  assert.equal(after.economy.mineralsSold, sold, 'and not sold yet')
  assert.ok(Object.values(after.inventory).reduce((a, b) => a + b, 0) > soil, 'the material is in the warehouse too')
  // The company's freight takes it on its next call.
  until(store, world, () => store.getState().economy.mineralsSold > sold, tuning.depot.pickupEvery + 100)
  assert.equal(store.getState().economy.mineralStock, 0)
})

test('D-114: with nothing left in the ground, the Star Poacher goes to the warehouse and takes ore first, then material', () => {
  const store = createRunStore('depot-thief')
  const world = registryFor(store).world('depot-thief')
  // Nothing left to dig; a warehouse with ore and soil in it.
  store.setState(state => ({
    collectedIds: state.resourceClusters.map(cluster => cluster.id),
    depot: { ...depotSpots(world, store.getState()), stationBuilt: true, warehouseBuilt: true, progress: 0, lastPickup: 0 },
    economy: { ...state.economy, mineralStock: 5 },
    inventory: { ...state.inventory, soil: 80 },
  }))
  assert.equal(summonPoacher(store, 'depot-thief'), true)
  setWitness(store, null)
  const step = () => { advanceClock(store); stepPoacher(world, store) }
  for (let i = 0; i < 20000 && store.getState().poachers[0]?.targetId !== warehouseTarget; i += 1) step()
  assert.equal(store.getState().poachers[0].targetId, warehouseTarget)
  for (let i = 0; i < 20000 && store.getState().poachers[0] && store.getState().poachers[0].phase !== 'leaving'; i += 1) step()
  const state = store.getState()
  assert.equal(state.economy.mineralStock, 5 - tuning.poacher.carryLimit, 'he took as much ore as he carries')
  assert.equal(state.inventory.soil, 80 - tuning.poacher.warehouse.materialTake, 'and a load of the material it holds most of')
  const ledger = registryFor(store).poachers.getState()
  assert.equal(ledger.carried.ore, tuning.poacher.carryLimit)
  assert.equal(ledger.carried.soil, tuning.poacher.warehouse.materialTake)
})

test('D-114: he waits while a robot works at the warehouse (not one parked there), and prefers ground that is still undug', () => {
  const store = createRunStore('depot-wait')
  const world = registryFor(store).world('depot-wait')
  const depot = { ...depotSpots(world, store.getState()), stationBuilt: true, warehouseBuilt: true, progress: 0, lastPickup: 0 }
  store.setState(state => ({ depot, economy: { ...state.economy, mineralStock: 4 } }))
  assert.equal(summonPoacher(store, 'depot-wait'), true)
  setWitness(store, null)
  const step = () => { advanceClock(store); stepPoacher(world, store) }
  // Undug ground is left: he goes for it, not for the warehouse.
  for (let i = 0; i < 400 && !store.getState().poachers[0].targetId; i += 1) step()
  assert.notEqual(store.getState().poachers[0].targetId, warehouseTarget)
  // Take the ground away and put a robot to work at the warehouse: he waits beside it and steals nothing.
  store.setState(state => ({
    collectedIds: state.resourceClusters.map(cluster => cluster.id),
    robots: state.robots.map(robot => ({ ...robot, position: depot.warehouse, phase: 'unloading' as const })),
    poachers: state.poachers.map(body => ({ ...body, phase: 'seeking' as const, targetId: null, path: [], phaseTicks: 0 })),
  }))
  for (let i = 0; i < 20000 && store.getState().poachers[0].phase !== 'lurking'; i += 1) step()
  for (let i = 0; i < 300; i += 1) step()
  assert.equal(store.getState().poachers[0].phase, 'lurking')
  assert.equal(store.getState().economy.mineralStock, 4, 'nothing taken while watched')
  // The robot stays but has nothing to do (parked there with the ground empty): it does not look, so he steals.
  store.setState(state => ({ robots: state.robots.map(robot => ({ ...robot, phase: 'stopped' as const })) }))
  for (let i = 0; i < 200 && store.getState().poachers[0]?.phase !== 'leaving'; i += 1) step()
  assert.ok(warehouseGoods(store.getState()).ore < 4)
})

test('D-114: nothing grows on the station\'s ground: what stood there is cleared, and neither sowing nor spreading puts plants back', () => {
  const store = createRunStore('depot-clear')
  const world = registryFor(store).world('depot-clear')
  const spots = depotSpots(world, store.getState())
  const frame = spots.frame!
  const on = (x: number, z: number) => onStationGround(world, frame, x, z)
  // A plant on the platform, one on the ramp's foot, and one well away from the station.
  for (const point of [on(0, 0.15), on(0, 0.6), on(0, 1.4)]) addStructure(store, 'plant', point, surfaceNormal(world, point))
  store.setState({ depot: { ...spots, stationBuilt: false, warehouseBuilt: false, progress: 0, lastPickup: 0 } })
  clearDepotGround(store)
  const left = store.getState().structures
  assert.equal(left.length, 1, 'only the plant away from the station is left')
  assert.equal(onDepotGround(store.getState().depot, left[0].position), false)
  // No sowing there, but beside it as before.
  const depot = store.getState().depot
  assert.equal(isSowable(world, [], 'plant', on(0.2, 0.1), surfaceNormal(world, on(0.2, 0.1)), depot), false)
  assert.equal(isSowable(world, [], 'antenna', spots.warehouse, surfaceNormal(world, spots.warehouse), depot), false)
  // A mature plant just past the end of the pier spreads for a long time, never onto it.
  const edge = on(0.62, 0.1)
  store.setState({ structures: [{ ...left[0], id: 'plant-edge', position: edge, normal: surfaceNormal(world, edge), bornTick: -100000 }] })
  for (let tick = 0; tick < 6000; tick += 1) { store.setState(state => ({ simTick: state.simTick + 1 })); stepStructures(world, store) }
  const grown = store.getState().structures.filter(s => s.kind === 'plant')
  assert.ok(grown.length > 1, 'it does spread')
  assert.ok(grown.every(plant => !onDepotGround(store.getState().depot, plant.position, 0)), 'but none onto the station')
})

test('D-118: the warehouse is built small, on its own levelled pad, which nothing digs afterwards; older saves read small', () => {
  const { store, world } = setup('depot-build')
  until(store, world, () => !!store.getState().depot?.warehouseBuilt)
  const depot = store.getState().depot!
  assert.equal(warehouseSizeOf(depot), 'small')
  assert.equal(warehouseSizeOf({}), 'small', 'a save from before D-118')
  const frame = depot.warehouseFrame!
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  assert.ok(Math.abs(dot(frame.along, frame.up)) < 1e-9 && Math.abs(dot(frame.across, frame.up)) < 1e-9)
  // The pad of both sizes (docs/boards/warehouse.html, model units) is level to within a pad's thickness.
  const s = tuning.depot.warehouseScale, ground = smoothGround(world)
  const heights = [[-1.2, -1.4], [1.2, -1.4], [-0.86, 0.86], [0.86, -0.86], [2.08, -0.59], [2.08, 0.49], [0, 0]].map(([x, z]) => {
    const p = onStationGround(ground, frame, -x * s, z * s)
    return dot([0, 1, 2].map(i => p[i] - frame.origin[i]), frame.up)
  })
  assert.ok(Math.max(...heights) - Math.min(...heights) < 0.03, `level: ${heights.map(h => h.toFixed(3)).join(' ')}`)
  // A save from before D-118 (no frame of its own, ground not levelled) gets both the next time the depot steps.
  const { store: old, world: oldWorld } = setup('depot-old-save')
  until(old, oldWorld, () => !!old.getState().depot?.stationBuilt)
  const { warehouseFrame: _frame, warehouseSize: _size, ...before } = old.getState().depot!
  old.setState({ depot: { ...before, warehouseBuilt: true, progress: 0 } })
  tick(old, oldWorld)
  assert.ok(old.getState().depot!.warehouseFrame, 'the old save gets its frame')
  assert.equal(warehouseSizeOf(old.getState().depot!), 'small')
  // The player's brush leaves it alone.
  const middle = { x: frame.origin[0], y: frame.origin[1] + HALF, z: frame.origin[2] }
  assert.equal(useTerrainTool(world, store, 'dig', middle, 0.12, 'radial').changed, false)
})

test('D-118: the warehouse shows its ore against its own capacity, and its materials in three steps', () => {
  const { smallCapacity, largeCapacity, materialShown } = tuning.depot
  const at = (size: 'small' | 'large' | undefined, ore: number, materials: number) => {
    const store = createRunStore('depot-display')
    store.setState(now => ({ depot: { station: [0, 1, 0], warehouse: [0, 1, 0.1], stationBuilt: true, warehouseBuilt: true, warehouseSize: size, progress: 0, lastPickup: 0 },
      economy: { ...now.economy, mineralStock: ore }, inventory: { ...emptyInventory(), soil: materials } }))
    return warehouseDisplay(store.getState())
  }
  assert.equal(at('small', smallCapacity / 2, 0).ore01, 0.5)
  assert.equal(at(undefined, smallCapacity * 2, 0).ore01, 1, 'an older save is small, and full stays full')
  assert.equal(at('large', smallCapacity, 0).ore01, smallCapacity / largeCapacity)
  assert.deepEqual([0, 1, 0.33, 0.34, 0.66, 0.67, 2].map(k => at('small', 0, k === 1 ? 1 : Math.round(k * materialShown)).materialSlots), [0, 1, 1, 2, 2, 3, 3])
})

test('D-118: a Miner unloads hovering where docs/boards/warehouse.html puts it, over the small warehouse hatch', () => {
  const { store, world } = setup('depot-build')
  until(store, world, () => !!store.getState().depot?.warehouseBuilt)
  until(store, world, () => store.getState().robots.some(robot => robot.phase === 'unloading'), 40000)
  const depot = store.getState().depot!
  const robot = store.getState().robots.find(r => r.phase === 'unloading')!
  assert.ok(distance(robot.position, warehouseHover(world, depot)) < 1e-9)
  // 2.79 model units above the pad and 0.55 behind its middle (toward the back wall), at 0.15 world units each.
  const f = depot.warehouseFrame!, d = [0, 1, 2].map(i => robot.position[i] - f.origin[i])
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  assert.ok(Math.abs(dot(d, f.up) - 2.79 * 0.15) < 1e-9 && Math.abs(dot(d, f.across) + 0.55 * 0.15) < 1e-9)
  for (let i = 0; i < tuning.depot.unloadTicks - 2; i += 1) tick(store, world)
  assert.equal(store.getState().robots.find(r => r.id === robot.id)!.phase, 'unloading', 'it stays for the page 1.6 seconds')
})

// D-118, step 5: a warehouse standing, its Miners and Riggers set as each test needs.
function standing(seed: string) {
  const { store, world } = setup(seed)
  until(store, world, () => !!store.getState().depot?.warehouseBuilt)
  // No freight call in the middle of a test.
  store.setState(now => ({ depot: { ...now.depot!, lastPickup: worldTick(store) } }))
  return { store, world }
}
const pauseMiners = (store: Store) => store.setState(now => ({ robots: now.robots.map(r => ({ ...r, phase: 'paused' as const })) }))
const fill = (store: Store, ore: number) => store.setState(now => ({ economy: { ...now.economy, mineralStock: ore } }))

test('D-118: only a full small warehouse calls a Rigger, who expands it into the large one with what it held intact', () => {
  const { store, world } = standing('depot-expand')
  pauseMiners(store)
  fill(store, tuning.depot.smallCapacity - 1)
  for (let i = 0; i < 60; i += 1) tick(store, world)
  assert.ok(!store.getState().depot!.expandPending, 'not full: nothing happens')
  assert.ok(!store.getState().riggers.some(r => r.job === 'expand'))
  fill(store, tuning.depot.smallCapacity)
  const inventory = store.getState().inventory
  tick(store, world)
  assert.equal(store.getState().depot!.expandPending, true)
  until(store, world, () => store.getState().riggers.some(r => r.job === 'expand'), 200)
  assert.equal(warehouseRoom(store.getState()), 0)
  until(store, world, () => warehouseSizeOf(store.getState().depot!) === 'large')
  const depot = store.getState().depot!
  assert.equal(depot.expandPending, false)
  assert.equal(store.getState().economy.mineralStock, tuning.depot.smallCapacity, 'the ore is all still there')
  assert.deepEqual(store.getState().inventory, inventory, 'and the materials')
  assert.equal(warehouseCapacity(depot), tuning.depot.largeCapacity)
  assert.equal(warehouseRoom(store.getState()), tuning.depot.largeCapacity - tuning.depot.smallCapacity)
  assert.ok(store.getState().riggers.every(r => !r.job), 'the Rigger goes back to its antennas')
})

test('D-118: a Miner with ore and no room waits beside the warehouse, keeps it, and unloads once it is expanded', () => {
  const { store, world } = standing('depot-build')
  // The Rigger is taken away for a while, so the Miner has to wait.
  const riggers = store.getState().riggers
  store.setState({ riggers: [] })
  fill(store, tuning.depot.smallCapacity)
  until(store, world, () => store.getState().robots.some(r => r.phase === 'waiting'), 40000)
  const waiting = store.getState().robots.find(r => r.phase === 'waiting')!
  const carried = waiting.hold!.ore
  assert.ok(carried > 0)
  for (let i = 0; i < 300; i += 1) tick(store, world)
  const still = store.getState().robots.find(r => r.id === waiting.id)!
  assert.equal(still.phase, 'waiting')
  assert.equal(still.hold!.ore, carried, 'it keeps its ore')
  assert.equal(store.getState().economy.mineralStock, tuning.depot.smallCapacity, 'none is sold or lost')
  store.setState({ riggers })
  until(store, world, () => store.getState().economy.mineralStock > tuning.depot.smallCapacity, 40000)
  assert.equal(warehouseSizeOf(store.getState().depot!), 'large')
})

test('D-118: a full large warehouse is never expanded; Miners wait for the freight', () => {
  const { store, world } = standing('depot-build')
  store.setState(now => ({ depot: { ...now.depot!, warehouseSize: 'large' } }))
  fill(store, tuning.depot.largeCapacity)
  for (let i = 0; i < 600; i += 1) tick(store, world)
  const depot = store.getState().depot!
  assert.ok(!depot.expandPending)
  assert.equal(warehouseSizeOf(depot), 'large')
  assert.ok(!store.getState().riggers.some(r => r.job === 'expand'))
  assert.ok(store.getState().economy.mineralStock <= tuning.depot.largeCapacity, 'no Miner puts in more than there is room for')
})

test('D-118: he steals where docs/boards/warehouse.html has him: behind the small one by its flap, beside the large one lever', () => {
  for (const size of ['small', 'large'] as const) {
    const store = createRunStore('depot-thief')
    const world = registryFor(store).world('depot-thief')
    store.setState(state => ({
      collectedIds: state.resourceClusters.map(cluster => cluster.id),
      depot: { ...depotSpots(world, store.getState()), stationBuilt: true, warehouseBuilt: true, warehouseSize: size, progress: 0, lastPickup: 0 },
      economy: { ...state.economy, mineralStock: 5 },
    }))
    assert.equal(summonPoacher(store, 'depot-thief'), true)
    setWitness(store, null)
    const step = () => { advanceClock(store); stepPoacher(world, store) }
    for (let i = 0; i < 40000 && store.getState().poachers[0]?.phase !== 'stealing'; i += 1) step()
    const body = store.getState().poachers[0]
    assert.equal(body.phase, 'stealing', size)
    const depot = store.getState().depot!, spot = warehouseStealSpot(world, depot), frame = depot.warehouseFrame!
    // On the ground there as he stands everywhere (the game's own ground, along the radius), so within a little.
    assert.ok(distance(body.position, spot.stand) < 0.03, `${size}: at the page's stand (${distance(body.position, spot.stand).toFixed(4)} off)`)
    const d = [0, 1, 2].map(i => body.position[i] - frame.origin[i])
    const z = (d[0] * frame.across[0] + d[1] * frame.across[1] + d[2] * frame.across[2]) / tuning.depot.warehouseScale
    const x = -(d[0] * frame.along[0] + d[1] * frame.along[1] + d[2] * frame.along[2]) / tuning.depot.warehouseScale
    const want = size === 'small' ? [-0.43, -1.62] : [0.62, 1.0]
    assert.ok(Math.hypot(x - want[0], z - want[1]) < 0.15, `${size}: plan (${x.toFixed(2)}, ${z.toFixed(2)})`)
    if (size === 'small') assert.ok(z < -1.2, `behind the back wall (z ${z.toFixed(2)})`)
    else assert.ok(Math.abs(z - 1.0) < 0.15, `by the chute (z ${z.toFixed(2)})`)
    for (let i = 0; i < tuning.poacher.warehouse.stealTicks - 2; i += 1) step()
    assert.equal(store.getState().poachers[0].phase, 'stealing', `${size}: the page's 3.6 seconds`)
  }
})

test('D-118: the freight still sells all the ore at once, and records how much it took for the warehouse to show', () => {
  const { store, world } = standing('depot-expand')
  pauseMiners(store)
  fill(store, 7)
  store.setState(now => ({ depot: { ...now.depot!, lastPickup: worldTick(store) - tuning.depot.pickupEvery } }))
  tick(store, world)
  assert.equal(store.getState().economy.mineralStock, 0)
  assert.equal(store.getState().depot!.freightLoad, 7)
})

