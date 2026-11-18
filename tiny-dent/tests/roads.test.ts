import assert from 'node:assert/strict'
import test from 'node:test'
import { tuning } from '../src/config/tuning'
import { buildNav, findPath, nodeCountFor, type NavEdge, type NavGraph } from '../src/graph/surfaceGraph'
import { createRunStore } from '../src/state/runState'
import { registryFor } from '../src/state/planets'
import { placeBuilder, startBuilder } from '../src/systems/builder'
import { HALF, distance, scale, unit, type Vec3 } from '../src/systems/geometry'
import { addPatch } from '../src/systems/patches'
import { stepSimulation } from '../src/systems/simulation'
import { travelTo } from '../src/systems/signal'
import { edgeCost, edgeInfo, emptyNav, leavesHeat, navGraph, refreshTraffic, roadFactorOf, roadRoute, routeFor, serviceNodes, servicePairs, stepTraffic, edgeId } from '../src/systems/traffic'
import { planFootprints, shellRadius } from '../src/systems/footprints'
import { notifyGroundChanged } from '../src/systems/workSites'
import { groundPoint } from '../src/systems/structures'
import { planetConfig } from '../src/world/planet'
import { VOXEL_WORLD_SIZE } from '../src/world/voxels/voxelMath.js'

type Store = ReturnType<typeof createRunStore>
const SEED = '1380'
const radiusOf = (seed: string) => planetConfig(seed).radius * VOXEL_WORLD_SIZE

// A rock planet with a spaceport and two patches far apart: the spaceport goes to each patch and back.
function sites() {
  const store = createRunStore(SEED)
  const world = registryFor(store).world(SEED)
  const graph = navGraph(world, SEED)
  store.setState({ spaceport: true })
  const at = (direction: Vec3) => groundPoint(world, direction)
  addPatch(store, at([0, 1, 0]), 'soil')
  addPatch(store, at([0.9, -0.3, 0.3]), 'soil')
  return { store, world, graph }
}
// Advance only traffic, on the planet's own tick, so nothing else moves.
const traffic = (store: Store, world: ReturnType<typeof navWorld>, ticks: number) => {
  for (let i = 0; i < ticks; i += 1) { store.setState(s => ({ habitat: { ...s.habitat, tick: s.habitat.tick + 1 } })); stepTraffic(world, store) }
}
const navWorld = () => registryFor(createRunStore(SEED)).world(SEED)

test('RDS-01/08: the graph is deterministic, sized by the planet and covers it with passable ground', () => {
  const world = registryFor(createRunStore(SEED)).world(SEED)
  const a = buildNav(world, radiusOf(SEED)), b = buildNav(world, radiusOf(SEED))
  assert.equal(a.nodes.length, nodeCountFor(radiusOf(SEED)))
  assert.ok(a.nodes.length <= tuning.traffic.maxNodes)
  assert.deepEqual(a.nodes, b.nodes)
  assert.deepEqual(a.edges, b.edges)
  assert.ok(a.nodes.every(node => node.valid), 'an intact planet has ground everywhere')
  const passable = a.edges.filter(edge => edge.passable).length
  assert.ok(passable / a.edges.length > 0.9, `${passable}/${a.edges.length} edges passable`)
  assert.ok(a.around.every(list => list.length >= 3))
  assert.ok(nodeCountFor(0.17 * VOXEL_WORLD_SIZE) < nodeCountFor(0.38 * VOXEL_WORLD_SIZE))
})

test('RDS-02: A* returns a correct, repeatable path, matches an exhaustive search and respects its budget', () => {
  const { graph, store } = sites()
  const roads = new Set<string>()
  const price = (edge: (typeof graph.edges)[number]) => edgeCost(store.getState(), roads, edge)
  const from = 0, to = Math.floor(graph.nodes.length / 2)
  const star = findPath(graph, from, to, price, 1)!
  const exhaustive = findPath(graph, from, to, price, 0)!
  assert.ok(star && exhaustive)
  assert.ok(Math.abs(star.cost - exhaustive.cost) < 1e-9, 'an admissible estimate loses nothing')
  assert.ok(star.expanded <= exhaustive.expanded)
  assert.deepEqual(findPath(graph, from, to, price, 1), star)
  assert.equal(star.nodes[0], from)
  assert.equal(star.nodes.at(-1), to)
  let sum = 0
  for (let i = 0; i + 1 < star.nodes.length; i += 1) sum += price(graph.edges[graph.byId.get(`${Math.min(star.nodes[i], star.nodes[i + 1])}-${Math.max(star.nodes[i], star.nodes[i + 1])}`)!])
  assert.ok(Math.abs(sum - star.cost) < 1e-9)
  assert.equal(findPath(graph, from, to, price, 1, 3), null, 'a tiny budget gives up')
  assert.equal(findPath(graph, from, to, () => Infinity, 1), null, 'nothing walkable')
})

test('RDS-03: errands leave heat along the way, heat fades by a fixed factor, and the same inputs give the same heat', () => {
  const run = () => { const { store, world } = sites(); traffic(store, world, 2400); return store.getState().nav }
  const nav = run()
  assert.ok(nav.finished >= 3, `${nav.finished} errands finished`)
  assert.ok(Object.keys(nav.heat).length > 5)
  assert.ok(Math.max(...Object.values(nav.heat)) >= tuning.traffic.pathAt, 'repeated use makes a desire path')
  assert.ok(Object.keys(nav.uses).length >= Object.keys(nav.heat).length)
  assert.deepEqual(run().heat, nav.heat, 'repeatable')
  // Fading: with no errands left, heat falls by `decay` every interval and is gone below the floor.
  const { store, world } = sites()
  store.setState({ spaceport: false, patches: [], nav: { ...emptyNav(), heat: { '0-1': 10, '2-3': 0.052 } } })
  traffic(store, world, tuning.traffic.decayEvery * 10)
  const heat = store.getState().nav.heat
  assert.ok(Math.abs(heat['0-1'] - 10 * tuning.traffic.decay ** 10) < 1e-9)
  assert.equal(heat['2-3'], undefined)
})

test('RDS-07: only ground walkers leave heat; a hovering Miner at work makes none by itself', () => {
  assert.equal(leavesHeat('ground'), true)
  assert.equal(leavesHeat('air'), false)
  assert.equal(leavesHeat('burrow'), false)
  const store = createRunStore(SEED)
  const world = registryFor(store).world(SEED)
  // A mine is somewhere to go, but only for ground walkers: with no creatures there is nobody to send.
  store.setState(s => ({ residents: [], robots: s.robots.map(r => ({ ...r, phase: 'digging' as const })) }))
  traffic(store, world, 1000)
  assert.deepEqual(store.getState().nav.heat, {})
  const services = serviceNodes(navGraph(world, SEED), store.getState())
  assert.ok(services.some(s => s.kind === 'mine'))
  assert.equal(servicePairs(services).length, 0)
})

test('D-075 RDS-04/05: a well-walked edge wears into a road by itself, for nothing, and the edge gets cheaper', () => {
  const { store, world, graph } = sites()
  store.setState(s => ({ inventory: { ...s.inventory, soil: 40 } }))
  traffic(store, world, 2000)
  const state = store.getState()
  assert.ok(state.nav.roads.length >= 1, 'heavy traffic made a road')
  assert.equal(state.inventory.soil, 40, 'a road costs no material')
  for (const id of state.nav.roads) assert.ok((state.nav.uses[id] ?? 0) >= tuning.traffic.roadAt)
  assert.deepEqual([...state.nav.roads], [...state.nav.roads].sort())
  const road = edgeInfo(state, graph, state.nav.roads[0])!
  assert.equal(road.kind, 'road')
  assert.ok(Math.abs(road.cost - road.plainCost * roadFactorOf(SEED)) < 1e-9)
  assert.ok(road.cost < road.plainCost)
  // The route between the two ends is no dearer than before, and strictly cheaper where it uses the road.
  const e = graph.edges[graph.byId.get(road.id)!]
  const around = routeFor({ ...state, nav: { ...state.nav, roads: [] } }, graph, e.a, e.b)!
  const along = routeFor(state, graph, e.a, e.b)!
  assert.ok(along.cost < around.cost)
  assert.equal(roadFactorOf(SEED), tuning.roads.factor.rock)
  assert.ok(tuning.roads.factor.ice > tuning.roads.factor.rock, 'ice helps less')
})

test('D-075: residents on foot wear the ground they cross, and enough of them make a road', () => {
  const { store, world, graph } = sites()
  store.setState({ spaceport: false, patches: [] })
  const route = findPath(graph, 0, graph.nodes.findIndex(n => distance(n.pos, graph.nodes[0].pos) > 1.2), edge => edge.len, 1)!
  assert.ok(route.nodes.length > 3)
  const resident = store.getState().residents[0]
  const walk = () => {
    for (const node of route.nodes) {
      store.setState(s => ({ residents: s.residents.map((r, i) => i === 0 ? { ...r, state: 'moving' as const, position: graph.nodes[node].pos } : r) }))
      traffic(store, world, 1)
    }
    store.setState(s => ({ residents: s.residents.map((r, i) => i === 0 ? { ...r, state: 'peeking' as const } : r) }))
    traffic(store, world, 1)
  }
  walk()
  const first = store.getState().nav
  assert.equal(Object.keys(first.heat).length, route.nodes.length - 1, 'one crossing per edge, none for standing still')
  assert.equal(first.roads.length, 0)
  for (let i = 0; i < tuning.traffic.roadAt; i += 1) walk()
  const nav = store.getState().nav
  assert.equal(nav.roads.length, route.nodes.length - 1, 'every edge of the walk became a road')
  assert.ok(resident.species)
})

test('D-075: a resident follows a close worn road and ignores one that is far or a long way round', () => {
  const { store, world, graph } = sites()
  const a = 0, b = graph.nodes.findIndex(n => distance(n.pos, graph.nodes[0].pos) > 1.5 && distance(n.pos, graph.nodes[0].pos) < 2.2)
  const way = findPath(graph, a, b, edge => edge.len, 1)!
  const from = graph.nodes[a].pos, to = graph.nodes[b].pos
  store.setState(s => ({ nav: { ...s.nav, roads: [] } }))
  assert.equal(roadRoute(world, store.getState(), from, to), null, 'no road, so the straight walk')
  const roads = way.nodes.slice(1).map((n, i) => edgeId(way.nodes[i], n)).sort()
  store.setState(s => ({ nav: { ...s.nav, roads } }))
  const via = roadRoute(world, store.getState(), from, to)!
  assert.deepEqual(via, way.nodes.map(n => graph.nodes[n].pos), 'it walks the road node by node')
  // Standing far from the road, it does not detour to it.
  const far = graph.nodes.findIndex(n => distance(n.pos, from) > 2.6 && distance(n.pos, to) > 2.6)
  assert.equal(roadRoute(world, store.getState(), graph.nodes[far].pos, to), null)
  assert.equal(roadRoute(world, store.getState(), from, from), null)
})

test('RDS-06: a cut across a route blocks only nearby edges, walkers turn around and go another way, and the log says why', () => {
  const { store, world, graph } = sites()
  traffic(store, world, 600)
  const nav0 = store.getState().nav
  assert.ok(nav0.trips.length > 0)
  const trip = nav0.trips[0]
  const ahead = trip.nodes.slice(trip.at)
  assert.ok(ahead.length > 4)
  const mid = graph.nodes[ahead[Math.floor(ahead.length / 2)]].pos
  const farNode = graph.nodes.findIndex(node => distance(node.pos, mid) > 3.2)
  const farBefore = JSON.stringify(graph.nodes[farNode])
  const edgesBefore = graph.edges.filter(edge => edge.passable).length
  // Dig a deep pit there, then tell the planet.
  world.edit('dig', { x: mid[0], y: mid[1] + HALF, z: mid[2] }, 0.9, 'radial')
  notifyGroundChanged(store, mid, 0.9, world)
  const blocked = graph.edges.filter(edge => !edge.passable).length
  assert.ok(blocked > 0 && graph.edges.filter(edge => edge.passable).length < edgesBefore, 'the pit blocks edges')
  assert.equal(JSON.stringify(graph.nodes[farNode]), farBefore, 'far ground was not re-read')
  const after = store.getState().nav
  const same = after.trips.find(t => t.id === trip.id)
  assert.ok(same, 'the walker found another way')
  assert.ok(same!.rerouted >= 1)
  assert.ok(after.reroutes.length >= 1)
  assert.equal(after.reroutes[0].why, 'blocked')
  // Nothing still walks through a blocked edge.
  for (const t of after.trips) for (let i = t.at; i + 1 < t.nodes.length; i += 1) {
    const e = graph.edges[graph.byId.get(`${Math.min(t.nodes[i], t.nodes[i + 1])}-${Math.max(t.nodes[i], t.nodes[i + 1])}`)!]
    assert.equal(e.passable, true)
  }
  // A road across the pit stays on the books but is marked blocked.
  const id = after.reroutes[0].edge
  store.setState(s => ({ nav: { ...s.nav, roads: [id] } }))
  assert.equal(edgeInfo(store.getState(), graph, id)!.blocked, true)
  assert.equal(edgeCost(store.getState(), new Set([id]), graph.edges[graph.byId.get(id)!]), Infinity)
  // Filling it back reopens the way.
  world.edit('add', { x: mid[0], y: mid[1] + HALF, z: mid[2] }, 1.1, 'radial')
  refreshTraffic(world, store, mid, 1.1)
  assert.ok(graph.edges.filter(edge => !edge.passable).length < blocked)
})

test('RDS-T: heat, roads and walkers stay with the planet across a switch', () => {
  const { store, world } = sites()
  traffic(store, world, 2000)
  store.setState(s => ({ nav: { ...s.nav, roads: ['0-1'] } }))
  const nav = store.getState().nav
  travelTo(store, 'home/signal-1')
  assert.deepEqual(store.getState().nav, emptyNav())
  travelTo(store, SEED)
  assert.deepEqual(store.getState().nav, nav)
})

// The target scenario of the brief, start to finish: plastic and a Cairn ride a train to a metal planet; the Cairn asks for plastic;
// a Builder lays a patch; walkers between the spaceport and the patch wear a path; it wears into a road by itself; the player cuts across the road and the walkers go around; and everything is still there after a planet switch.
test('RDS-T: the whole loop, from a shipped Cairn to a road that is cut and walked around', async () => {
  const { buildRoute, buildSpaceport, routeQuote, ship, stepLogistics } = await import('../src/systems/logistics')
  const { planetSpecies } = await import('../src/systems/residents')
  const { deposit } = await import('../src/systems/inventory')
  const find = (kind: 'plastic' | 'metal', species: string) => {
    for (let parent = 0; parent < 800; parent += 1) for (let index = 1; index <= 5; index += 1) {
      const seed = `m${parent}/signal-${index}`
      if (planetConfig(seed).surface === kind && planetConfig(seed).shape === 'sphere' && planetConfig(seed).water === 0 && planetSpecies(seed) === species) return seed
    }
    throw new Error('no planet')
  }
  const P = find('plastic', 'cairn'), M = find('metal', 'sentinel')
  const store = createRunStore(P)
  store.setState(s => ({ metrics: { ...s.metrics, capital: 100000 }, inventory: { ...s.inventory, plastic: 60 } }))
  buildSpaceport(store)
  travelTo(store, M)
  buildSpaceport(store)
  assert.ok(buildRoute(store, P).ok)
  travelTo(store, P)
  const cairn = [...store.getState().residents].sort((a, b) => a.creatureId < b.creatureId ? -1 : 1)[0]
  assert.ok(ship(store, M, [{ material: 'plastic', amount: 40 }], [cairn.creatureId]).ok)
  for (let i = 0; i < routeQuote(P, M).travelTicks; i += 1) stepLogistics(store)
  travelTo(store, M)
  const world = registryFor(store).world(M)
  const step = (n: number) => { for (let i = 0; i < n; i += 1) stepSimulation(world, store) }
  const mine = () => store.getState().residents.find(r => r.creatureId === cairn.creatureId)!
  for (let i = 0; i < 3000 && !mine().request; i += 1) step(1)
  assert.equal(mine().request, 'plastic', 'the Cairn dislikes bare metal and asks')
  const spot = groundPoint(world, [mine().home![0], mine().home![1], mine().home![2]].map(v => v / Math.hypot(...mine().home!)) as Vec3)
  placeBuilder(store, world, 'builder-0', spot, 2.4)
  startBuilder(store, 'builder-0')
  step(800)
  assert.equal(store.getState().patches.length, 1, 'a Builder spent the delivered plastic on a patch')
  // Walkers between the spaceport and the patch (and the Cairn's colony) wear a path.
  deposit(store, 'scrap', 60)
  step(3500)
  const graph = navGraph(world, M)
  const nav = store.getState().nav
  assert.ok(nav.finished >= 5, `${nav.finished} errands`)
  assert.ok(Math.max(...Object.values(nav.heat)) >= tuning.traffic.pathAt, 'a desire path shows')
  // Heavy traffic wears a road with no Builder and no material.
  const scrapBeforeRoads = store.getState().inventory.scrap
  step(2500)
  const roads = store.getState().nav.roads
  assert.ok(roads.length >= 1, 'a road wore in')
  assert.equal(store.getState().inventory.scrap, scrapBeforeRoads, 'roads do not spend construction material')
  // Cut across it: the road is marked blocked and walkers find another way.
  const edge = graph.edges[graph.byId.get(roads[0])!]
  world.edit('dig', { x: edge.mid[0], y: edge.mid[1] + HALF, z: edge.mid[2] }, 1.5, 'radial')
  notifyGroundChanged(store, edge.mid, 1.5, world)
  assert.equal(edgeInfo(store.getState(), graph, roads[0])!.blocked, true)
  step(300)
  for (const trip of store.getState().nav.trips) for (let i = trip.at; i + 1 < trip.nodes.length; i += 1) {
    assert.equal(graph.edges[graph.byId.get(`${Math.min(trip.nodes[i], trip.nodes[i + 1])}-${Math.max(trip.nodes[i], trip.nodes[i + 1])}`)!].passable, true)
  }
  // Everything survives a planet switch.
  const saved = { nav: store.getState().nav, patches: store.getState().patches, passport: mine().passport, id: mine().creatureId }
  travelTo(store, P)
  travelTo(store, M)
  assert.deepEqual(store.getState().nav, saved.nav)
  assert.deepEqual(store.getState().patches, saved.patches)
  assert.deepEqual(mine().passport, saved.passport)
})

test('footprints are dents in the ground, and a print on top of another deepens it', () => {
  const shell = 2
  const world = { densityAt: (x: number, y: number, z: number) => Math.hypot(x, y - HALF, z) - shell }
  const place = (dir: Vec3) => {
    const pos = scale(unit(dir), shell)
    return { dir: unit(pos), pos, valid: true }
  }
  const nodes = [place([0, 1, 0]), place([0.4, 1, 0])]
  const span = distance(nodes[0].pos, nodes[1].pos)
  const edge = (id: string): NavEdge => ({
    id, a: 0, b: 1, len: span, slope: 0, passable: true,
    mid: scale(unit(nodes[0].pos.map((value, axis) => value + nodes[1].pos[axis]) as Vec3), shell),
  })
  const graph: NavGraph = { nodes, edges: [edge('a'), edge('b')], around: [[], []], byId: new Map() }
  const piled = planFootprints(world, graph, graph.edges)
  const single = planFootprints(world, graph, [graph.edges[0]])
  assert.equal(piled.length, single.length)
  assert.ok(piled.every(print => print.overlaps >= 1))
  assert.ok(piled.every(print => print.depth > single[0].depth))
  for (const print of [...single, ...piled]) {
    const ground = shellRadius(world.densityAt, unit(print.center))
    const center = Math.hypot(...print.center)
    assert.ok(center < ground - 0.007, `center ${center.toFixed(4)} should sit below ${ground.toFixed(4)}`)
    assert.ok(center > ground - 0.04, `center ${center.toFixed(4)} sank through ${ground.toFixed(4)}`)
    for (const vertex of print.rim) {
      const at = shellRadius(world.densityAt, unit(vertex))
      const gap = Math.hypot(...vertex) - at
      assert.ok(gap > 0 && gap < 0.008, `rim floats by ${gap.toFixed(4)}`)
    }
    // What the dent gave up is heaped beside it: higher than the lip, and settling back to the ground at the skirt.
    const lip = Math.max(...print.rim.map(v => Math.hypot(...v) - shellRadius(world.densityAt, unit(v))))
    for (const vertex of print.ridge) {
      const gap = Math.hypot(...vertex) - shellRadius(world.densityAt, unit(vertex))
      assert.ok(gap > lip && gap < print.depth + 0.004, `ridge ${gap.toFixed(4)} should stand above the lip ${lip.toFixed(4)}`)
    }
    for (const vertex of print.skirt) {
      const gap = Math.hypot(...vertex) - shellRadius(world.densityAt, unit(vertex))
      assert.ok(gap > 0 && gap < 0.008, `skirt floats by ${gap.toFixed(4)}`)
    }
    assert.ok(Math.hypot(...print.floor) > ground, 'the floor is drawn on top of the ground')
  }
})

test('a print sits on the mesh that is drawn, not on the field the mesh came from', () => {
  // The field says the ground is at radius 2; the chunk mesh (coarser, as a far chunk is) is a flat plane at y = 2.03.
  const shell = 2, plane = 2.03
  const world = {
    densityAt: (x: number, y: number, z: number) => Math.hypot(x, y - HALF, z) - shell,
    chunks: [{ mesh: { positions: new Float32Array([-1, plane + HALF, -1, 1, plane + HALF, -1, 0, plane + HALF, 1.5]) } }],
  }
  const place = (dir: Vec3) => { const pos = scale(unit(dir), shell); return { dir: unit(pos), pos, valid: true } }
  const nodes = [place([0, 1, 0]), place([0.2, 1, 0])]
  const span = distance(nodes[0].pos, nodes[1].pos)
  const graph: NavGraph = {
    nodes, around: [[], []], byId: new Map(),
    edges: [{ id: 'a', a: 0, b: 1, len: span, slope: 0, passable: true, mid: scale(unit(nodes[0].pos.map((v, i) => v + nodes[1].pos[i]) as Vec3), shell) }],
  }
  const prints = planFootprints(world, graph, graph.edges)
  assert.ok(prints.length > 0)
  for (const print of prints) for (const vertex of [...print.rim, ...print.ridge, ...print.skirt]) {
    assert.ok(Math.abs(vertex[1] - plane) < 0.02, `vertex at height ${vertex[1].toFixed(4)} should sit on the mesh at ${plane}, not the field at ${shell}`)
  }
})
