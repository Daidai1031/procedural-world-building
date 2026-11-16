import assert from 'node:assert/strict'
import test from 'node:test'
import { speciesHabitat } from '../src/content/species'
import { createRunStore, type Resident } from '../src/state/runState'
import { fieldCardFor } from '../src/systems/fieldVisit'
import { siteScore } from '../src/systems/migration'
import { experiences, satisfactionReasons } from '../src/systems/satisfaction'
import { formatClock } from '../src/systems/history'

const state = createRunStore('1380').getState()
const base = state.residents[0]
const at = (species: Resident['species'], extra: Partial<Resident> = {}): Resident =>
  ({ ...base, creatureId: `t-${species}`, species, bias: 0, home: [1, 0, 0], homeValid: true, passport: [{ kind: 'born', planet: '1380', tick: 0 }], ...extra })
const near = (species: Resident['species'], n: number) => Array.from({ length: n }, (_, i) => at(species, { creatureId: `n${i}`, home: [1 + 0.05 * (i + 1), 0, 0] }))
const name = (seed: string) => seed === '1380' ? 'Home site' : `KX-${seed.length}`

// D-099: the points of the reasons are the weighted terms, so they add up to the satisfaction the game computes.
test('the reasons list every term with weight and its points add up to the site score', () => {
  for (const kind of ['facet', 'sentinel', 'cairn', 'moss', 'crystal'] as const) {
    for (const others of [[], near(kind, 1), near(kind, 3)]) {
      const resident = at(kind)
      const reasons = satisfactionReasons(state, resident, others)
      const weights = Object.values(speciesHabitat[kind].weights).filter(w => w > 0).length
      assert.equal(reasons.length, weights, `${kind}: one reason per weighted term`)
      assert.equal(reasons.reduce((sum, r) => sum + r.of, 0), 100, `${kind}: the points are out of 100`)
      const total = reasons.reduce((sum, r) => sum + r.points, 0)
      assert.ok(Math.abs(total - siteScore(state, resident, others) * 100) <= reasons.length * 0.5 + 0.01, `${kind}: ${total} against ${siteScore(state, resident, others) * 100}`)
      assert.ok(reasons.every(r => r.points >= 0 && r.points <= r.of && r.text.length > 5))
    }
  }
})

test('the reasons say what happened: company, a dug home, noise, plants', () => {
  const by = (reasons: ReturnType<typeof satisfactionReasons>, label: string) => reasons.find(r => r.label === label)!
  const alone = satisfactionReasons(state, at('facet'), [])
  assert.equal(by(alone, 'Company').tone, 'down')
  assert.equal(by(alone, 'Company').points, 0)
  assert.match(by(alone, 'Company').text, /No one of its kind/)
  const crowd = satisfactionReasons(state, at('facet'), near('facet', 3))
  assert.equal(by(crowd, 'Company').tone, 'up')
  assert.match(by(crowd, 'Company').text, /3 neighbours/)
  // A dug home loses the whole stable term, in the species' own words.
  const dug = satisfactionReasons(state, at('sentinel', { homeValid: false }), [])
  assert.equal(by(dug, 'Home').points, 0)
  assert.match(by(dug, 'Home').text, /patrol route is broken/)
  assert.match(by(satisfactionReasons(state, at('moss', { homeValid: false }), []), 'Home').text, /shorn bald/)
  // A Sentinel wants its ground to itself.
  assert.match(by(satisfactionReasons(state, at('sentinel'), []), 'Company').text, /to itself/)
  assert.equal(by(satisfactionReasons(state, at('sentinel'), near('sentinel', 1)), 'Company').tone, 'mid', 'half of its company term')
  // Plants it does not count are named.
  assert.match(by(satisfactionReasons(state, at('cairn'), []), 'Plants').text, /Cap Bloom/)
  // A resident with no home has nothing in its favour.
  const homeless = satisfactionReasons(state, at('facet', { home: null }), [])
  assert.equal(homeless.length, 1)
  assert.equal(homeless[0].points, 0)
})

test('what it has been through: the passport in order, where it came from, its trips and how it is now', () => {
  const native = experiences(at('facet'), '1380', name)
  assert.deepEqual(native, [{ when: undefined, text: 'Born on Home site.' }, { text: 'Now: At home.' }])
  const traveller = at('cairn', {
    origin: 'p', life: 'established', request: 'soil', feeling: { name: 'excited', tick: 1 },
    passport: [{ kind: 'born', planet: 'p', tick: 0 }, { kind: 'departed', planet: 'p', tick: 5 }, { kind: 'arrived', planet: '1380', tick: 9 },
      { kind: 'settling', planet: '1380', tick: 10 }, { kind: 'established', planet: '1380', tick: 20 }],
  })
  const lines = experiences(traveller, '1380', name)
  // Every dated line carries the world clock's time (D-100), the same on every planet; birth has none.
  assert.deepEqual(lines, [{ text: 'A visitor from KX-1.' }, { when: undefined, text: 'Born on KX-1.' }, { when: formatClock(5), text: 'Left KX-1 on a train.' },
    { when: formatClock(9), text: 'Arrived on Home site.' }, { when: formatClock(10), text: 'Began settling in on Home site.' }, { when: formatClock(20), text: 'Settled on Home site.' },
    { text: '1 trip so far.' }, { text: 'Now: Settled. Feeling excited.' }, { text: 'It would feel better with soil underfoot.' }])
  // A native who went away and came back.
  const home = experiences(at('moss', { life: 'native', passport: [{ kind: 'born', planet: '1380', tick: 0 }, { kind: 'departed', planet: '1380', tick: 4 },
    { kind: 'arrived', planet: 'q', tick: 8 }, { kind: 'homesick', planet: 'q', tick: 30 }, { kind: 'departed', planet: 'q', tick: 40 }, { kind: 'returned', planet: '1380', tick: 44 }] }), '1380', name)
  const texts = home.map(line => line.text)
  assert.ok(texts.includes('Grew homesick on KX-1.') && texts.includes('Came home to Home site.') && texts.includes('2 trips so far.'))
  assert.equal(home.find(line => line.text === 'Came home to Home site.')!.when, formatClock(44))
})

test('a resident card carries the reasons and the history when it is given the site, and not otherwise', () => {
  const resident = createRunStore('1380').getState().residents[2]
  const target = { id: resident.id, kind: 'resident' as const, position: resident.position, creature: resident }
  const plain = fieldCardFor(target, '1380')
  assert.equal(plain.reasons, undefined)
  assert.ok(plain.history && plain.history.length >= 2)
  const full = fieldCardFor(target, '1380', undefined, { state, residents: state.residents })
  assert.ok(full.reasons && full.reasons.length >= 4)
  // The satisfaction fact and the reasons agree on what is counted.
  assert.equal(full.facts?.[1].label, 'Satisfaction')
  assert.ok(!full.body.includes('Comfort'), 'the card no longer folds the story into its body')
  assert.equal(full.kicker, 'Native life')
  const visitor = { ...resident, origin: 'elsewhere', life: 'exploring' as const }
  assert.equal(fieldCardFor({ ...target, creature: visitor }, '1380').kicker, 'Visitor')
})
