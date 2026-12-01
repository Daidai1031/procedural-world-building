import assert from 'node:assert/strict'
import test from 'node:test'
import { tuning } from '../src/config/tuning'
import { SEED, base, configsNeeded, duration, frameAt, segments, variables, worldKey } from '../src/cinematic/planetgen/timeline'

const sample = (from: number, to: number) => Array.from({ length: Math.round((to - from) * 30) }, (_, i) => frameAt(from + i / 30))

test('CIN-17: each variable sweeps its real range while the others stay at the base planet', () => {
  const { radius, relief, minerals, shapes, surfaces } = tuning.planets
  const span = (id: string) => { const s = segments.find(x => x.id === id)!; return sample(s.start, s.end) }
  const size = span('size').map(f => f.config.radius)
  assert.equal(Math.min(...size), radius[0]); assert.equal(Math.max(...size), radius[1])
  const rough = span('relief').map(f => f.config.relief)
  assert.equal(Math.min(...rough), relief[0]); assert.equal(Math.max(...rough), relief[1])
  assert.deepEqual([...new Set(span('shape').map(f => f.config.shape))], shapes)
  assert.deepEqual([...new Set(span('material').map(f => f.config.surface))], surfaces)
  const ore = span('resources').map(f => f.config.minerals)
  assert.ok(Math.abs(Math.min(...ore) - minerals[0]) < 0.01 && Math.abs(Math.max(...ore) - minerals[1]) < 0.01)
  for (const f of span('shape')) if (f.config.shape !== 'sphere') assert.equal(f.config.relief, 0, 'only spheres carry relief')
  for (const f of span('material')) assert.equal(worldKey(f.seed, { ...f.config, surface: base.surface }), worldKey(SEED, base))
})

test('CIN-17: variables come in one at a time, in order, and every planet shown is built first', () => {
  let shown = 0
  for (const f of sample(0, duration)) { assert.ok(f.shown.length >= shown); shown = f.shown.length; if (f.active) assert.equal(f.shown[f.shown.length - 1], f.active) }
  assert.deepEqual(frameAt(duration - 0.01).shown, variables)
  const built = new Set(configsNeeded().map(n => worldKey(n.seed, n.config)))
  for (const f of sample(0, duration)) assert.ok(built.has(worldKey(f.seed, f.config)), worldKey(f.seed, f.config))
})


test('CIN-17: the sequence opens on a fade: the planet first, then the left column, then the code', () => {
  const at = (t: number) => frameAt(t).appear
  assert.deepEqual(at(0), { planet: 0, left: 0, code: 0 })
  const mid = at(0.3)
  assert.ok(mid.planet > mid.left && mid.left >= mid.code, 'staggered')
  assert.deepEqual(at(2.5), { planet: 1, left: 1, code: 1 })
})
