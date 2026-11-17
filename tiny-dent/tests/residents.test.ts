import test from 'node:test'
import assert from 'node:assert/strict'
import { tuning } from '../src/config/tuning'
import { createRunStore } from '../src/state/runState'
import { HALF, distance, unit, type Vec3 } from '../src/systems/geometry'
import { burrowOpen, disturbanceAt, homePreferenceScore, isValidHome, planetSpecies, plantCoverAt, recordDisturbance, residentHomeSites, spawnResidents, stepResidents, temperament, temperamentOf } from '../src/systems/residents'
import { residentSpecies, type ResidentKind } from '../src/content/residents'
import { clayKinds } from '../src/content/residentGuide'
import { speciesHabitat } from '../src/content/species'
import { surfaceKinds } from '../src/content/surfaces'
import { burrowSites, planetConfig, surfaceOf } from '../src/world/planet'
import { stepSimulation } from '../src/systems/simulation'
import { useTerrainTool } from '../src/tools/terrainTool'
import { PlanetWorld } from '../src/world/planet'
import { groundRadius } from '../src/systems/exploration'

const rules = tuning.residents
type Store = ReturnType<typeof createRunStore>
const run = (world: PlanetWorld, store: Store, ticks: number) => {
  for (let i = 0; i < ticks; i += 1) stepResidents(world, store)
}
const editPoint = (p: Vec3) => ({ x: p[0], y: p[1] + HALF, z: p[2] })

test('RES-01/T6: Ares-9 scatters residents, with one inside each open burrow', () => {
  const world = new PlanetWorld('1380')
  const residents = spawnResidents('1380')
  const burrows = burrowSites('1380').filter(burrow => burrowOpen(world, burrow))
  assert.deepEqual(residents, spawnResidents('1380'))
  assert.ok(residents.length >= 11 && residents.length <= Math.max(13, burrows.length))
  assert.ok(new Set(residents.map(resident => resident.size)).size > 1, 'one planet contains visibly different sizes')
  assert.ok(residents.every(resident => resident.size >= rules.size[0] && resident.size <= rules.size[1]))
  const inside = residents.filter(resident => resident.burrowId)
  assert.deepEqual(inside.map(resident => resident.burrowId).sort(), burrows.map(burrow => burrow.id).sort())
  assert.equal(new Set(inside.map(resident => resident.burrowId)).size, inside.length)
  const surface = residents.filter(resident => !resident.burrowId)
  assert.ok(surface.length >= 1, 'some residents start out on the surface')
  const occupied: Vec3[] = inside.map(resident => resident.home!)
  for (const resident of surface) {
    assert.equal(isValidHome(world, resident.home!, occupied), true)
    occupied.push(resident.home!)
  }
})

test('HAB-T0: surface homes require soil depth, slope, headroom, and spacing', () => {
  const sphere = { densityAt: (x: number, y: number, z: number) => Math.hypot(x, y - HALF, z) - 2 }
  const home: Vec3 = [0, 2, 0]
  assert.equal(isValidHome(sphere, home), true)
  assert.equal(isValidHome(sphere, home, [[0, 2, 0.2]]), false, 'spacing')
  const shallow = { densityAt: (x: number, y: number, z: number) => Math.abs(Math.hypot(x, y - HALF, z) - 2) - 0.2 }
  assert.equal(isValidHome(shallow, home), false, 'soil depth')
  const steep = { densityAt: (x: number, y: number) => (y - HALF - 2) + x * 2 }
  assert.equal(isValidHome(steep, home), false, 'slope')
  const blocked = { densityAt: (x: number, y: number, z: number) => {
    const radius = Math.hypot(x, y - HALF, z)
    return radius > 2.08 && radius < 2.16 ? -0.01 : radius - 2
  } }
  assert.equal(isValidHome(blocked, home), false, 'headroom')
})

test('plant cover rises around dense plants and ignores antennas', () => {
  const p: Vec3 = [0, 2, 0]
  const structure = (kind: 'plant' | 'antenna', position: Vec3, index: number) => ({
    id: `${kind}-${index}`, kind, position, normal: [0, 1, 0] as Vec3, bornTick: 0,
  })
  const antennaOnly = [structure('antenna', p, 0)]
  const sparse = [structure('plant', [0.1, 2, 0], 0)]
  const dense = Array.from({ length: 8 }, (_, index) => structure('plant', [index * 0.04, 2, 0], index))
  assert.equal(plantCoverAt(antennaOnly, p), 0)
  assert.ok(plantCoverAt(sparse, p) > 0)
  assert.ok(plantCoverAt(dense, p) > plantCoverAt(sparse, p))
  assert.equal(plantCoverAt(dense, p), 1)
  assert.equal(plantCoverAt(dense, [4, 2, 0]), 0)
})

test('RES-T1: brief Miner noise hides a resident and quiet brings it back to the same home', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const home = store.getState().residents[0].home!
  recordDisturbance(store, home, 'robot', false)
  recordDisturbance(store, home, 'robot', false)
  stepSimulation(world, store)
  assert.equal(store.getState().residents[0].state, 'hiding')
  run(world, store, 400)
  const resident = store.getState().residents[0]
  assert.equal(resident.state, 'peeking')
  assert.deepEqual(resident.home, home)
})

test('RES-T2: sustained Miner noise moves a resident away from the work', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const start = store.getState().residents[0]
  for (let tick = 0; tick < rules.fleeTicks + 20; tick += 1) {
    recordDisturbance(store, start.home!, 'robot', false)
    stepResidents(world, store)
  }
  const moving = store.getState().residents[0]
  assert.notEqual(moving.burrowId, start.burrowId)
  assert.ok(moving.home === null || distance(moving.home, start.home!) >= rules.minHomeSpacing)
  const ids = store.getState().residents.map(resident => resident.burrowId).filter((id): id is string => !!id)
  assert.equal(new Set(ids).size, ids.length, 'a burrow still holds at most one resident')
  if (moving.home && !moving.burrowId) {
    const claimed = store.getState().residents.slice(1).flatMap(resident => resident.home ? [resident.home] : [])
    assert.equal(isValidHome(world, moving.home, claimed), true)
    assert.ok(disturbanceAt(store.getState().habitat, moving.home) < rules.quietLevel)
  }
})

test('D-054: calm burrow residents shift inside the tunnel, and one hole is never shared', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const burrowed = store.getState().residents.find(resident => resident.burrowId)!
  const before = burrowed.position
  run(world, store, rules.quietTicks + 40)
  const after = store.getState().residents.find(resident => resident.id === burrowed.id)!
  assert.equal(after.burrowId, burrowed.burrowId)
  assert.equal(after.state, 'peeking')
  assert.ok(distance(after.position, before) > 0.05, 'a burrow resident does not stay frozen')
  store.setState(state => ({ residents: state.residents.map(resident => ({ ...resident, burrowId: null, home: resident.home, state: 'peeking' as const, path: [], nextWander: 0, disturbedTicks: 0 })) }))
  stepResidents(world, store)
  const ids = store.getState().residents.map(resident => resident.burrowId).filter((id): id is string => !!id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(ids.length >= 1)
  assert.ok(ids.length < store.getState().residents.length, 'shy residents leave someone outside when holes are full')
})

test('RES-T2/D-051: a nearby companion can make a slightly farther home preferable', () => {
  const origin: Vec3 = [0, 0, 0]
  const nearer: Vec3 = [1, 0, 0]
  const grouped: Vec3 = [1.5, 0, 0]
  const companion: Vec3 = [1.5, 0.8, 0]
  assert.ok(distance(grouped, companion) <= rules.companionRadius)
  assert.ok(distance(nearer, companion) > rules.companionRadius)
  assert.ok(homePreferenceScore(grouped, origin, [companion]) > homePreferenceScore(nearer, origin, [companion]))
})

test('RES-T3: no available home enters searching and stops after the retry limit', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const sites = [...residentHomeSites(world, '1380'), ...burrowSites('1380').map(burrow => burrow.pocket)]
  const resident = store.getState().residents[0]
  store.setState({ residents: [{ ...resident, home: null, burrowId: null, state: 'searching', homeValid: false, searchRetries: 0, nextCheck: 0 }] })
  for (let tick = 0; tick < rules.searchRetryTicks * (rules.maxSearchRetries + 2); tick += 1) {
    store.setState(state => ({ habitat: { ...state.habitat,
      sources: sites.map(position => ({ position, level: rules.disturbance.cap })) } }))
    stepResidents(world, store)
  }
  const searching = store.getState().residents[0]
  assert.equal(searching.state, 'searching')
  assert.equal(searching.home, null)
  assert.equal(searching.searchRetries, rules.maxSearchRetries)
})

test('RES-T4: digging support under a hidden resident ejects it onto the new surface', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const index = store.getState().residents.findIndex(resident => !resident.burrowId)
  const home = store.getState().residents[index].home!
  store.setState(state => ({ residents: state.residents.map((resident, residentIndex) => residentIndex === index
    ? { ...resident, state: 'hiding', position: [home[0], home[1], home[2]] as Vec3 } : resident) }))
  const result = useTerrainTool(world, store, 'dig', editPoint(home), 0.45, 'radial')
  assert.equal(result.changed, true)
  const resident = store.getState().residents[index]
  assert.equal(resident.state, 'searching')
  assert.equal(resident.home, null)
  const surface = groundRadius(world, unit(resident.position))
  assert.ok(Math.abs(Math.hypot(...resident.position) - (surface + rules.surfaceLift)) < 0.02)
})

test('RES-T5: added terrain over a hidden resident carries it up to the new surface', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const index = store.getState().residents.findIndex(resident => !resident.burrowId)
  const before = store.getState().residents[index]
  const oldRadius = Math.hypot(...before.home!)
  store.setState(state => ({ residents: state.residents.map((resident, residentIndex) => residentIndex === index
    ? { ...resident, state: 'hiding' } : resident) }))
  const result = useTerrainTool(world, store, 'add', editPoint(before.home!), 0.38, 'radial')
  assert.equal(result.changed, true)
  const resident = store.getState().residents[index]
  assert.ok(resident.home)
  assert.ok(Math.hypot(...resident.home!) > oldRadius)
  assert.equal(resident.state, 'hiding')
  assert.ok(Math.hypot(...resident.position) > Math.hypot(...before.position))
})

test('only the five fine-tuned residents spawn, with repeatable independent planet draws', () => {
  assert.equal(planetSpecies('1380'), 'facet')
  assert.deepEqual([...rules.activeKinds].sort(), [...clayKinds].sort())
  const all = new Set<string>()
  for (const home of ['1380', 'a', 'b', 'c', 'd', 'e']) {
    for (const parent of [home, `${home}/signal-2`]) {
      const children = [1, 2, 3, 4, 5].map(i => planetSpecies(`${parent}/signal-${i}`))
      assert.deepEqual(children, [1, 2, 3, 4, 5].map(i => planetSpecies(`${parent}/signal-${i}`)))
      assert.ok(children.every(kind => clayKinds.includes(kind as typeof clayKinds[number])))
      children.forEach(species => all.add(species))
    }
  }
  assert.deepEqual([...all].sort(), [...clayKinds].sort())
  for (let parent = 0; parent < 100; parent += 1) for (let i = 1; i <= 5; i += 1) {
    const seed = `active-${parent}/signal-${i}`
    assert.ok(rules.activeKinds.includes(planetSpecies(seed)), seed)
  }
  for (const seed of ['1380', ...[1, 2, 3, 4, 5].map(i => `1380/signal-${i}`)]) {
    assert.ok(spawnResidents(seed).every(resident => rules.activeKinds.includes(resident.species)), seed)
  }
  assert.equal(planetSpecies('d/signal-3'), planetSpecies('d/signal-3'))
})

test('each species occurs on matching materials 60% of the time and each other material 10%', () => {
  const counts = Object.fromEntries(surfaceKinds.map(surface => [surface,
    Object.fromEntries(clayKinds.map(kind => [kind, 0]))])) as Record<string, Record<string, number>>
  const sampleCount = 50000
  let repeatedSibling = false, repeatedParent = false
  for (let i = 0; i < sampleCount; i += 1) {
    const parent = `distribution-${Math.floor(i / 5)}/signal-2`
    const seed = `${parent}/signal-${i % 5 + 1}`
    const kind = planetSpecies(seed)
    counts[planetConfig(seed).surface][kind] += 1
    if (i % 5 > 0 && kind === planetSpecies(`${parent}/signal-${i % 5}`)) repeatedSibling = true
    if (kind === planetSpecies(parent)) repeatedParent = true
  }
  assert.ok(repeatedSibling, 'siblings can share species so their material probabilities stay independent')
  assert.ok(repeatedParent, 'a discovered planet can share its parent\'s species')
  for (const surface of surfaceKinds) {
    const total = Object.values(counts[surface]).reduce((sum, count) => sum + count, 0)
    assert.ok(Math.abs(total / sampleCount - 0.2) < 0.015, `${surface}: ${total} of ${sampleCount}`)
    for (const kind of clayKinds) {
      const expected = speciesHabitat[kind].home === surface ? 0.6 : 0.1
      assert.ok(Math.abs(counts[surface][kind] / total - expected) < 0.02,
        `${kind} on ${surface}: ${counts[surface][kind]} of ${total}, expected ${expected}`)
    }
  }
  for (const kind of clayKinds) {
    const total = surfaceKinds.reduce((sum, surface) => sum + counts[surface][kind], 0)
    for (const surface of surfaceKinds) {
      const expected = speciesHabitat[kind].home === surface ? 0.6 : 0.1
      assert.ok(Math.abs(counts[surface][kind] / total - expected) < 0.02,
        `${kind}'s material distribution on ${surface}: ${counts[surface][kind]} of ${total}, expected ${expected}`)
    }
  }
})

test('retired Glassfin cannot spawn even when ocean generation is re-enabled', () => {
  const chance = tuning.water.chance
  Object.assign(tuning.water, { chance: 1 })
  try {
    const ocean = Array.from({ length: 100 }, (_, i) => `active-ocean-${i}/signal-1`).find(seed => planetConfig(seed).water > 0)
    assert.ok(ocean, 'the scenario must include an ocean')
    assert.ok(rules.activeKinds.includes(planetSpecies(ocean)))
    assert.deepEqual(spawnResidents(ocean), [])
  } finally {
    Object.assign(tuning.water, { chance })
  }
})

test('D-059: temperaments bend the shared rules in each species\' direction', () => {
  const t = Object.fromEntries((Object.keys(residentSpecies) as ResidentKind[]).map(kind => [kind, temperament(kind)]))
  for (const each of Object.values(t)) {
    assert.ok(each.retreatLevel > rules.quietLevel, `${each.species} can still be calm without hiding`)
    assert.ok(each.speed > 0 && each.quietTicks > 0 && each.fleeTicks > 0 && each.wanderEvery > 0)
  }
  assert.equal(t.facet.retreatLevel, rules.retreatLevel, 'the Facet Pebble is the baseline')
  assert.ok(t.shard.wanderEvery < t.facet.wanderEvery && t.facet.wanderEvery < t.moss.wanderEvery, 'shards are restless, moss caps homebodies')
  assert.ok(t.hermit.companionBonus < 0 && t.cairn.companionBonus > t.facet.companionBonus, 'hermits avoid company, cairns seek it')
  assert.ok(t.crystal.retreatLevel < t.facet.retreatLevel && t.slab.retreatLevel > t.facet.retreatLevel, 'crystals are skittish, slabs stoic')
  assert.ok(homePreferenceScore([1.5, 0, 0], [0, 0, 0], [[1.5, 0.8, 0]], t.hermit.companionBonus)
    < homePreferenceScore([1, 0, 0], [0, 0, 0], [[1.5, 0.8, 0]], t.hermit.companionBonus), 'a hermit takes the lonelier home')
})

test('D-059: the same noise hides a skittish species but not a stoic one', () => {
  const find = (species: ResidentKind) => {
    for (let home = 0; home < 500; home += 1) for (let i = 1; i <= 5; i += 1) {
      const seed = `${home}/signal-${i}`
      if (planetSpecies(seed) === species && surfaceOf(seed).noise === 1 && spawnResidents(seed).some(resident => !resident.burrowId)) return seed
    }
    throw new Error(`no planet for ${species}`)
  }
  const stateAfterNoise = (seed: string) => {
    const world = new PlanetWorld(seed)
    const store = createRunStore(seed)
    const resident = store.getState().residents.find(each => !each.burrowId)!
    assert.equal(resident.state, 'peeking')
    recordDisturbance(store, resident.home!, 'robot', false)
    recordDisturbance(store, resident.home!, 'robot', false)
    stepResidents(world, store)
    return store.getState().residents.find(each => each.id === resident.id)!.state
  }
  assert.equal(stateAfterNoise(find('crystal')), 'hiding')
  assert.equal(stateAfterNoise(find('sentinel')), 'peeking')
})

test('RES-T6: residents never claim homes inside the spacing limit', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const homes = store.getState().residents.flatMap(resident => resident.home ? [resident.home] : [])
  for (let i = 0; i < homes.length; i += 1) for (let j = i + 1; j < homes.length; j += 1) {
    assert.ok(distance(homes[i], homes[j]) >= rules.minHomeSpacing)
  }
  assert.ok(residentHomeSites(world, '1380').length > homes.length, 'free homes exist for relocation')
})

test('D-083: a resident with nowhere to go climbs out of its burrow along the tunnel instead of being lifted through rock', () => {
  const world = new PlanetWorld('1380')
  const store = createRunStore('1380')
  const start = store.getState().residents.find(resident => resident.burrowId)!
  const burrow = burrowSites('1380').find(item => item.id === start.burrowId)!
  // Every place it could go is far too loud, so the search finds nothing.
  const loud = [...burrowSites('1380').map(item => item.pocket), ...residentHomeSites(world, '1380')].map(position => ({ position, level: 1e6 }))
  store.setState(state => ({ habitat: { ...state.habitat, sources: loud },
    residents: state.residents.map(resident => resident.id === start.id ? { ...resident, disturbedTicks: 1e6 } : resident) }))
  const before = store.getState().residents.find(resident => resident.id === start.id)!.position
  stepResidents(world, store)
  const lost = store.getState().residents.find(resident => resident.id === start.id)!
  assert.equal(lost.state, 'searching')
  assert.deepEqual(lost.position, before, 'it does not jump anywhere')
  const mouth = lost.path.at(-1)!
  assert.ok(distance(unit(mouth), unit(burrow.mouth)) < 1e-9, 'the walk ends at its own burrow mouth')
  const speed = temperamentOf(lost.species).speed
  let at = lost.position
  for (let i = 0; i < 400; i += 1) {
    stepResidents(world, store)
    const now = store.getState().residents.find(resident => resident.id === start.id)!
    assert.ok(distance(at, now.position) <= speed + 1e-9, `one step at a time: tick ${i} moved ${distance(at, now.position)} as ${now.state} with ${now.path.length} left, speed ${speed}`)
    at = now.position
  }
  assert.ok(distance(at, mouth) < 1e-9)
})

// D-095: the Nut Sentinel stands its ground: noise never sends it into hiding, and after `fleeTicks` of it, it goes on
// strike where it stands (hides in place) instead of leaving, coming back out once it is quiet again.
test('D-095: a Sentinel does not hide from noise, strikes in place after enough of it, and never leaves', () => {
  const seed = Array.from({ length: 500 }, (_, i) => `sentinel-strike-${i}/signal-1`).find(seed =>
    planetSpecies(seed) === 'sentinel' && surfaceOf(seed).noise === 1 && spawnResidents(seed).some(resident => !resident.burrowId))
  assert.ok(seed, 'a Sentinel planet with a surface resident must be available')
  const world = new PlanetWorld(seed)
  const store = createRunStore(seed)
  const start = store.getState().residents.find(resident => resident.home && !resident.burrowId)!
  const index = store.getState().residents.indexOf(start)
  const nature = temperamentOf('sentinel')
  assert.equal(nature.stand, true)
  for (let tick = 0; tick < nature.fleeTicks - 1; tick += 1) {
    recordDisturbance(store, start.home!, 'manual', false)
    stepResidents(world, store)
    assert.equal(store.getState().residents[index].state, 'peeking', `still standing at tick ${tick}`)
  }
  for (let tick = 0; tick < 3; tick += 1) { recordDisturbance(store, start.home!, 'manual', false); stepResidents(world, store) }
  const striking = store.getState().residents[index]
  assert.equal(striking.state, 'hiding')
  assert.deepEqual(striking.home, start.home, 'it did not leave')
  assert.equal(striking.path.length, 0)
  for (let tick = 0; tick < 600; tick += 1) stepResidents(world, store)
  const back = store.getState().residents[index]
  assert.equal(back.state, 'peeking')
  assert.deepEqual(back.home, start.home)
})
