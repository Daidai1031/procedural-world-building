import assert from 'node:assert/strict'
import test from 'node:test'
import episodes from '../cinematic/data/episodes.json'
import { beats, count, duration, frameAt, order, planetOverrides, playStart, ringAt, span } from '../src/cinematic/planets/timeline'
import { planetConfig } from '../src/world/planet'

// D-127: the B04 sequence, five planets and five crews.
const shipped = (episodes as { id: string; seed: string; actions: { counts: Record<string, number> }[] }[])
// What the sequence shows: the episode, with its planet replaced where the sequence says so.
const episodeOf = (id: (typeof order)[number]) => ({ ...shipped.find(e => e.id === id)!, ...planetOverrides[id] })

test('CIN-31: the five planets differ in material and shape, and each has its own crew', () => {
  const configs = order.map(id => planetConfig(episodeOf(id).seed))
  assert.equal(new Set(configs.map(c => c.surface)).size, count, 'five materials')
  assert.equal(new Set(configs.map(c => c.shape)).size, count, 'five shapes')
  // The tetrahedron is among them, and the home planet is the only sphere.
  assert.ok(configs.some(c => c.shape === 'tetra'))
  assert.equal(configs.filter(c => c.shape === 'sphere').length, 1)
  assert.ok(configs.every(c => c.shape !== 'apple'), 'no apple, which reads as a second sphere')
  const crews = order.map(id => episodeOf(id).actions[0].counts)
  assert.ok(crews.every(c => Object.values(c).length === 4))
  // One balanced crew; each of the others leans on a different robot.
  const lean = crews.map(c => { const v = Object.values(c); return Math.max(...v) - Math.min(...v) <= 1 ? 'balanced' : Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] })
  assert.equal(new Set(lean).size, count)
  assert.ok(lean.includes('balanced') && lean.includes('builder') && lean.includes('gardener') && lean.includes('miner') && lean.includes('rigger'))
})

test('CIN-31: the planets stand on a ring seen as one row: the one in turn in the middle, the next two to its right, the rest wrapped to its left', () => {
  for (let f = 0; f < count; f++) {
    const slots = ringAt(f)
    assert.ok(slots.every(sl => sl.y === slots[0].y), 'one row')
    assert.deepEqual([slots[f].x, slots[f].dim], [50, 0])
    const at = (offset: number) => slots[(f + offset + count) % count]
    assert.ok(at(1).x > 50 && at(2).x > at(1).x, 'the next two come to its right, in order')
    assert.ok(at(-1).x < 50 && at(-2).x < at(-1).x, 'the others wrap round to its left')
    for (const o of [-2, -1, 1, 2]) assert.ok(at(o).scale < slots[f].scale * 0.6 && at(o).dim > 0.8, 'smaller and faded')
    assert.ok(at(-2).scale <= at(-1).scale && at(2).scale <= at(1).scale)
  }
})

test('CIN-31: the ring turns one place left a turn, and the planet that wraps round does so unseen', () => {
  for (let i = 1; i < count; i++) {
    let before = ringAt(i - 1)
    for (let k = 1; k <= 200; k++) {
      const now = ringAt(i - 1 + k / 200)
      now.forEach((slot, j) => {
        if (Math.abs(slot.x - before[j].x) > 25) assert.ok(slot.alpha < 0.1 && before[j].alpha < 0.1, 'a jump from one end to the other happens at no opacity')
        else assert.ok(slot.x <= before[j].x + 1e-9, 'every other planet only moves left')
      })
      before = now
    }
  }
})

test('CIN-31: the sequence opens on the home planet close, runs in order, and ends in a row as the runs left them', () => {
  assert.equal(episodeOf(order[0]).seed, '1380', 'the home planet opens it, where B03 ends')
  assert.ok(frameAt(0).slots[0].scale > ringAt(0)[0].scale * 2, 'close at the start')
  assert.ok(Math.abs(frameAt(beats.open).slots[0].scale - ringAt(0)[0].scale) < 1e-9, 'pulled back to its place')
  assert.ok(frameAt(0).ticks[0] === 0 && frameAt(0.5).ticks[0] > 0, 'its run is already playing while it pulls back')
  const last = order.map(() => 0)
  for (let t = 0; t <= duration; t += 1 / 30) {
    const f = frameAt(t)
    f.ticks.forEach((tick, i) => { assert.ok(tick >= last[i], 'a planet never goes back (planet ' + i + ', t = ' + t.toFixed(2) + ')'); last[i] = tick })
    if (f.stage === 'play') f.ticks.forEach((tick, i) => { if (i < f.featured!) assert.equal(tick, span); if (i > f.featured!) assert.equal(tick, 0) })
  }
  // Planet i is in the middle through the middle of its run, and the turns to it and from it never rest: the row is moving across each join.
  order.forEach((_, i) => assert.equal(frameAt(playStart(i) + beats.play / 2).slots[i].x, 50, 'planet ' + i + ' is in the middle mid-run'))
  for (let i = 1; i < count; i++) {
    const before = frameAt(playStart(i) - beats.glide / 2 + 0.05).slots[i].x, after = frameAt(playStart(i) + beats.glide / 2 - 0.05).slots[i].x
    assert.ok(before > after, 'the turn to planet ' + i + ' is under way at its join')
  }
  assert.deepEqual(frameAt(0).ticks, order.map(() => 0))
  assert.deepEqual(frameAt(duration).ticks, order.map(() => span))
  // The last run over, the ring is not regrouped: it stays where it stood and fades away whole.
  assert.deepEqual(frameAt(duration).slots.map(s => s.x), ringAt(count - 1).map(s => s.x))
  assert.ok(frameAt(duration).slots.every(s => s.alpha < 1e-6))
  assert.ok(beats.open <= 1.5 && beats.glide <= 1 && duration > 28 && duration < 36, 'no waiting between runs: ' + duration.toFixed(1) + ' s')
})
