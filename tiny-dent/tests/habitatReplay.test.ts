import test from 'node:test'
import assert from 'node:assert/strict'
import { buildReplay, defaultSettings, replayAt, stageAt } from '../src/chapters/habitatReplay'
import { PlanetWorld, planetConfig } from '../src/world/planet'
import { generateResourceClusters } from '../src/world/resourceClusters'
import { distance } from '../src/systems/geometry'
import { tuning } from '../src/config/tuning'

const replay = buildReplay(defaultSettings)

test('same configuration reproduces every terrain snapshot, chosen site, plant and landing', () => {
  assert.deepEqual(buildReplay(defaultSettings), replay)
  assert.ok(replay.mines.length >= 3)
  assert.ok(replay.structures.length > 0)
  assert.ok(replay.visits.length > 0)
})

test('rewinding after observing the end has no future data; projections cannot mutate the cache', () => {
  const before = structuredClone(replay)
  const end = replayAt(replay, 600)
  assert.equal(end.visits.length, replay.visits.length)
  for (const t of [590, 480, 410, 280, 160, 80, 0]) {
    const state = replayAt(replay, t)
    assert.ok(state.visits.every(v => v.time <= t))
    assert.ok(state.plants.every(p => p.plantedAt! <= t))
    assert.ok(state.mines.every(m => m.time <= t))
    assert.equal([...state.cells.values()].reduce((s, c) => s + c.count, 0), state.visits.length)
  }
  const seed = replayAt(replay, 0)
  assert.equal(seed.visits.length, 0)
  assert.equal(seed.cells.size, 0)
  assert.equal(seed.creatures.length, 0)
  assert.equal(seed.mines.length, 0)
  assert.equal(seed.plants.length, 0)
  assert.deepEqual(replay, before)
})

test('survey, target and crater share one buried deposit, and no unseen deposit is mined', () => {
  for (const mine of replay.mines) {
    const deposit = replay.clusters.find(c => c.id === mine.id)!
    assert.deepEqual(mine.position, deposit.position)
    assert.ok(distance(deposit.position, replay.origin) <= replay.scanRadius)
    assert.ok(replay.detected.some(c => c.id === mine.id))
  }
})

test('Builder picks the largest eligible measured residual and accounts for fill stock', () => {
  assert.equal(replay.chosen, replay.ranked[0])
  const chosen = replay.candidates.find(c => c.id === replay.chosen)!
  for (const id of replay.ranked) assert.ok(chosen.before.roughness >= replay.candidates.find(c => c.id === id)!.before.roughness)
  assert.ok(chosen.after.roughness < chosen.before.roughness)
  assert.ok(Math.hypot(...chosen.filled!.lowPosition) > Math.hypot(...chosen.before.lowPosition))
  assert.equal(chosen.beforeReason, 'Slope exceeds game planting limit')
  assert.equal(chosen.plantedAt, 410, 'the repaired disc is the first planted site in the default study')
  assert.ok(replay.grading.some(g => g.kind === 'Fill' && g.added > 0))
  assert.ok(replay.stock >= 0)
  assert.equal(replay.stock, replay.initialStock + replay.grading.reduce((s, g) => s + g.removed - g.added, 0))
  assert.ok(replay.mines.length > 1, 'other crater locations remain in the cached terrain')
})

test('candidate measurements and plant IDs persist; planting obeys the game slope limit', () => {
  for (const structure of replay.structures) {
    const candidate = replay.candidates.find(c => c.id === structure.id)!
    assert.equal(candidate.reason, 'Selected')
    assert.ok(candidate.after.slope <= tuning.gardener.plantMaxSlope)
    assert.equal(candidate.plantedAt, structure.bornTick)
    assert.ok(Number.isFinite(candidate.before.roughness))
  }
  assert.ok(replay.candidates.some(c => c.reason !== 'Selected'))
})

test('heat is the mean of actual prefix visits, with distinct current positions and footprints', () => {
  const state = replayAt(replay, 540)
  assert.equal(state.creatures.length, 3)
  assert.ok(state.visits.length > state.creatures.length)
  for (const [id, cell] of state.cells) {
    const visits = state.visits.filter(v => v.cell === id)
    assert.equal(cell.count, visits.length)
    assert.ok(Math.abs(cell.mean - visits.reduce((s, v) => s + v.score, 0) / visits.length) < 1e-12)
    assert.ok(cell.mean >= 0 && cell.mean <= 1)
  }
  assert.ok(state.cells.size < replay.candidates.length, 'unvisited ground has no fabricated score')
})

test('single controls change the intended initial conditions independently', () => {
  const material = buildReplay({ ...defaultSettings, material: 1 })
  assert.equal(material.config.surface, 'metal')
  assert.deepEqual(material.frames[0], replay.frames[0])
  assert.deepEqual(material.clusters, replay.clusters)
  const resources = buildReplay({ ...defaultSettings, resources: 2 })
  assert.equal(resources.clusters.length, 28)
  assert.deepEqual(resources.frames[0].positions, replay.frames[0].positions)
  assert.deepEqual(resources.frames[0].normals, replay.frames[0].normals)
  assert.deepEqual(resources.clusters.slice(0, replay.clusters.length), replay.clusters)
  const size = buildReplay({ ...defaultSettings, size: .17 })
  assert.notDeepEqual(size.frames[0].positions, replay.frames[0].positions)
  assert.equal(size.config.shape, replay.config.shape)
  assert.equal(size.config.surface, replay.config.surface)
  const shape = buildReplay({ ...defaultSettings, shape: 1 })
  assert.equal(shape.config.shape, 'cube')
  assert.notDeepEqual(shape.frames[0].positions, replay.frames[0].positions)
})

test('zero resources does not manufacture mines or grading; no visits before arrival', () => {
  const empty = buildReplay({ ...defaultSettings, resources: 0 })
  assert.equal(empty.clusters.length, 0)
  assert.equal(empty.mines.length, 0)
  assert.equal(empty.chosen, undefined)
  assert.equal(empty.grading.length, 0)
  assert.equal(replayAt(empty, 480).cells.size, 0)
  assert.equal(stageAt(0), 0)
  assert.equal(stageAt(600), 6)
})

test('a mined thin Nail has a real no-plant outcome without fabricated fallback vegetation', () => {
  const thin = buildReplay({ ...defaultSettings, seed: '0', size: .17, shape: 5, resources: 2 })
  assert.equal(thin.structures.length, 0)
  assert.equal(replayAt(thin, 600).plants.length, 0)
  assert.ok(thin.candidates.every(c => c.reason !== 'Selected'))
})

test('chapter overrides do not alter the normal game generation defaults', () => {
  const config = planetConfig('1380')
  const clusters = generateResourceClusters('1380')
  const world = new PlanetWorld('1380')
  buildReplay({ ...defaultSettings, size: .17, shape: 3, material: 4, resources: 0 })
  assert.deepEqual(planetConfig('1380'), config)
  assert.deepEqual(generateResourceClusters('1380'), clusters)
  assert.deepEqual(new PlanetWorld('1380').exportEdits(), world.exportEdits())
})
