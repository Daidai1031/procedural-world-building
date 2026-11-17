import test from 'node:test'
import assert from 'node:assert/strict'
import { addFriend, maxFriends, parseFriends, removeFriend } from '../src/systems/friends'

test('SOC-04: a friend is added by name, once, and never yourself', () => {
  const first = addFriend([], '  Mira ', 'Dai')
  assert.deepEqual(first, { ok: true, friends: ['Mira'] })
  assert.equal(addFriend(['Mira'], 'mira', 'Dai').ok, false, 'case does not make a second friend')
  assert.deepEqual(addFriend([], 'dai', 'Dai'), { ok: false, reason: 'That is you.' })
  assert.equal(addFriend([], '   ', 'Dai').ok, false)
  assert.equal(addFriend([], 'x'.repeat(25), 'Dai').ok, false)
})

test('SOC-04: the list is capped and a name can be removed regardless of case', () => {
  const full = Array.from({ length: maxFriends }, (_, i) => `friend${i}`)
  assert.equal(addFriend(full, 'one more', 'Dai').ok, false)
  assert.deepEqual(removeFriend(['Mira', 'Oak'], 'MIRA'), ['Oak'])
})

test('SOC-04: a stored list that is damaged reads as empty or keeps only short names', () => {
  assert.deepEqual(parseFriends(undefined), [])
  assert.deepEqual(parseFriends('not json'), [])
  assert.deepEqual(parseFriends('{"a":1}'), [])
  assert.deepEqual(parseFriends(JSON.stringify(['Mira', 3, '', 'x'.repeat(30), 'Oak'])), ['Mira', 'Oak'])
})
