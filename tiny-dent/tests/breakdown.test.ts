import assert from 'node:assert/strict'
import test from 'node:test'
import { duration as b01 } from '../src/cinematic/planetgen/timeline'
import { residentSeconds } from '../src/cinematic/crewwork/timeline'
import { duration as b04 } from '../src/cinematic/planets/timeline'
import { closeSeconds, closing, layout, partAt, partInfo, titleAlpha, titleBeats } from '../src/cinematic/breakdown/timeline'

// D-128: the technical breakdown, the four sequences on one clock.
const b02 = 41.5
const { parts, duration } = layout({ b01, b02, b03: residentSeconds, b04 })

test('CIN-32: the title page leads, then the four parts follow one another without a gap, in order', () => {
  assert.deepEqual(parts.map(p => p.id), [1, 2, 3, 4])
  assert.deepEqual(parts.map(p => p.name), partInfo.map(p => p.name))
  assert.equal(parts[0].start, titleBeats.hold, 'B01 starts as the title page goes')
  for (let i = 1; i < parts.length; i++) assert.equal(parts[i].start, parts[i - 1].end, 'part ' + parts[i].id + ' starts where the one before ends')
  assert.equal(duration, parts[3].end + closeSeconds)
  assert.ok(Math.abs(parts[0].end - parts[0].start - b01) < 1e-9 && Math.abs(parts[3].end - parts[3].start - b04) < 1e-9)
})

test('CIN-32: the progress bar knows the part on show and how far through it is', () => {
  assert.equal(partAt(parts, 0).index, -1, 'the title page is no part')
  assert.equal(partAt(parts, parts[0].start).index, 0)
  for (const part of parts) {
    const mid = (part.start + part.end) / 2
    const at = partAt(parts, mid)
    assert.equal(at.part.id, part.id)
    assert.ok(Math.abs(at.progress - 0.5) < 1e-9)
  }
  assert.equal(partAt(parts, duration).progress, 1)
  assert.equal(partAt(parts, duration).index, 3)
})

test('CIN-32: the title page holds full, then fades away as the first planet comes in', () => {
  assert.equal(titleAlpha(0), 1)
  assert.equal(titleAlpha(titleBeats.hold - titleBeats.fade - 0.01), 1)
  assert.equal(titleAlpha(titleBeats.hold), 0)
  let last = 1
  for (let t = titleBeats.hold - titleBeats.fade; t <= titleBeats.hold; t += 0.05) { const a = titleAlpha(t); assert.ok(a <= last + 1e-9); last = a }
  // Its pieces are all in before it fades: the title, the stem and rail, the four cards.
  const cardsIn = titleBeats.plan + 3 * titleBeats.cardGap + titleBeats.card
  assert.ok(cardsIn < titleBeats.hold - titleBeats.fade, 'the plan is complete before it fades (' + cardsIn.toFixed(2) + ' s)')
})

test('CIN-32: the whole is about two minutes, the length the storyboard gives the technical part', () => {
  assert.ok(duration > 100 && duration < 140, duration.toFixed(1) + ' s')
})

test('CIN-32: after the last part the frame goes to black, and the next title comes up out of the dark', () => {
  const end = parts[3].end
  assert.deepEqual(closing(end, end), { black: 0, title: 0 })
  assert.ok(closing(end, end + 0.45).black > 0 && closing(end, end + 0.45).title === 0)
  const dark = closing(end, end + 1.2)
  assert.equal(dark.black, 1)
  assert.equal(dark.title, 0, 'black before the title')
  assert.deepEqual(closing(end, duration), { black: 1, title: 1 })
})
