import test from 'node:test'
import assert from 'node:assert/strict'
import { describePresence, isHere, staleAfterMs, type Presence } from '../src/systems/presence'

const now = 1_000_000_000_000
const at = (ago: number, rest: Partial<Presence> = {}): Presence => ({ at: now - ago, place: 'orbit', planet: '', sitting: false, ...rest })

test('SOC-01: a fresh heartbeat means here, and a stale or cleared one does not', () => {
  assert.equal(isHere(at(1000), now), true)
  assert.equal(isHere(at(staleAfterMs + 1), now), false)
  assert.equal(isHere({ ...at(0), at: 0 }, now), false, 'a cleared record is the epoch')
  assert.equal(isHere(null, now), false)
})

test('SOC-02: where the owner is, and whether they are sitting', () => {
  assert.equal(describePresence(at(1000), now).text, 'Here now · in orbit')
  assert.equal(describePresence(at(1000, { place: 'planet', planet: 'Cap Cairn' }), now).text, 'Here now · on Cap Cairn')
  assert.equal(describePresence(at(1000, { place: 'planet', planet: 'Cap Cairn', sitting: true }), now).text, 'Here now · on Cap Cairn · sitting')
  assert.equal(describePresence(at(1000, { place: 'orbit', sitting: true }), now).text, 'Here now · in orbit', 'sitting only counts on the ground')
})

test('SOC-01: the save time is not the online mark; away shows when they were last seen', () => {
  assert.deepEqual(describePresence(at(5 * 60_000), now), { here: false, text: 'Away · last seen 5 min ago' })
  assert.equal(describePresence(at(3 * 3_600_000), now).text, 'Away · last seen 3 h ago')
  assert.deepEqual(describePresence(null, now), { here: false, text: 'Not in their world right now' })
})
