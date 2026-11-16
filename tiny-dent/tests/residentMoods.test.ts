import './fixtures/legacy-planets'
import assert from 'node:assert/strict'
import test from 'node:test'
import { clayKinds, residentGuide, type ClayKind } from '../src/content/residentGuide'
import { guideWiring } from '../src/content/residentMoods'
import { speciesHabitat } from '../src/content/species'
import { ACTIONS } from '../src/render/models/clayActions'
import { createRunStore, type Resident, type RunState } from '../src/state/runState'
import { feelingOf, nextFeeling } from '../src/systems/moods'
import { siteScore, siteTerms, stepMigration } from '../src/systems/migration'
import { recordDisturbance } from '../src/systems/residents'
import { plantKind } from '../src/systems/structures'
import { planetConfig } from '../src/world/planet'
import type { Vec3 } from '../src/systems/geometry'

function seedOf(kind: string) {
  if (kind === 'rock') return '1380'
  for (let parent = 0; parent < 500; parent += 1) for (let index = 1; index <= 5; index += 1) {
    const seed = `s${parent}/signal-${index}`
    if (planetConfig(seed).surface === kind && planetConfig(seed).water === 0) return seed
  }
  throw new Error(`no ${kind}`)
}
const states = { rock: createRunStore(seedOf('rock')), metal: createRunStore(seedOf('metal')), plastic: createRunStore(seedOf('plastic')),
  fur: createRunStore(seedOf('fur')), ice: createRunStore(seedOf('ice')) }
const sample = states.rock.getState().residents[0]
const at = (species: Resident['species'], extra: Partial<Resident> = {}): Resident =>
  ({ ...sample, creatureId: `t-${species}`, species, origin: 'elsewhere', bias: 0, home: [1, 0, 0], homeValid: true, ...extra })
const near = (species: Resident['species'], n: number) => Array.from({ length: n }, (_, i) => at(species, { creatureId: `n${i}`, home: [1 + 0.05 * (i + 1), 0, 0] }))
const plants = (state: RunState, wanted: (kind: string) => boolean, count = 6): RunState => {
  const ids: string[] = []
  for (let i = 0; ids.length < count; i += 1) if (wanted(plantKind(state.seed, `p${i}`))) ids.push(`p${i}`)
  return { ...state, structures: ids.map((id, i) => ({ id, kind: 'plant' as const, position: [1, 0.05 * i, 0] as Vec3, normal: [1, 0, 0] as Vec3, bornTick: 0 })) }
}

// D-096: the comfort weights are the guide's, and the Nut Sentinel is solitary.
test('the five clay residents carry the guide\'s comfort weights, and the Sentinel is solitary', () => {
  for (const kind of clayKinds) {
    const { note, ...guide } = residentGuide[kind].weights
    assert.deepEqual(speciesHabitat[kind].weights, guide, kind)
    assert.equal(Boolean(speciesHabitat[kind].solitary), kind === 'sentinel', `${kind} solitary`)
    assert.equal(typeof note === 'string' || note === undefined, true)
  }
  assert.deepEqual(speciesHabitat.cairn.plantKinds, ['cap'])
  assert.deepEqual(speciesHabitat.moss.plantKinds, ['edelweiss', 'felt'])
})

test('every line of every up and down list is either carried by a game signal or named as a missing event', () => {
  const todo = new Set<string>()
  for (const kind of clayKinds as readonly ClayKind[]) {
    for (const side of ['up', 'down'] as const) {
      assert.equal(guideWiring[kind][side].length, residentGuide[kind][side].length, `${kind} ${side}: one entry per line`)
      for (const wiring of guideWiring[kind][side]) {
        if ('term' in wiring) assert.ok(speciesHabitat[kind].weights[wiring.term] > 0, `${kind}: ${wiring.term} has weight to carry its line`)
        else if ('todo' in wiring) { assert.match(wiring.todo, /^[a-z-]+$/); assert.ok(!todo.has(wiring.todo), `${wiring.todo} listed once`); todo.add(wiring.todo) }
      }
    }
  }
  // The events the author named as missing are in the list: shearing is carried (stable), the rest are not.
  assert.ok(todo.has('water-nearby') && todo.has('sunlight') && todo.has('night-starlight') && todo.has('rust-from-water-and-ice'))
})

test('company raises a Pebble and a Cairn, and lowers a Sentinel, which wants its beat to itself', () => {
  const rock = states.rock.getState(), plastic = states.plastic.getState(), metal = states.metal.getState()
  assert.ok(siteScore(rock, at('facet'), near('facet', 3)) > siteScore(rock, at('facet'), []))
  assert.ok(siteScore(plastic, at('cairn'), near('cairn', 2)) - siteScore(plastic, at('cairn'), []) >= 0.29, 'a Cairn gains its company weight')
  assert.equal(siteTerms(metal, at('sentinel'), []).company, 1)
  assert.ok(siteScore(metal, at('sentinel'), near('sentinel', 1)) < siteScore(metal, at('sentinel'), []))
})

test('a Cairn counts cap blooms only and a Fluff edelweiss and felt only', () => {
  const plastic = states.plastic.getState(), fur = states.fur.getState()
  assert.ok(siteTerms(plants(plastic, kind => kind === 'cap'), at('cairn'), []).plants > 0)
  assert.equal(siteTerms(plants(plastic, kind => kind !== 'cap'), at('cairn'), []).plants, 0, 'bricks and reeds are not blooms')
  assert.ok(siteTerms(plants(fur, kind => kind === 'felt'), at('moss'), []).plants > 0)
  assert.ok(siteTerms(plants(fur, kind => kind === 'edelweiss'), at('moss'), []).plants > 0)
  assert.equal(siteTerms(plants(fur, kind => kind === 'puff'), at('moss'), []).plants, 0)
  // A bloom taken apart lowers it again.
  const full = plants(plastic, kind => kind === 'cap', 6)
  const fewer = { ...full, structures: full.structures.slice(0, 2) }
  assert.ok(siteTerms(fewer, at('cairn'), []).plants < siteTerms(full, at('cairn'), []).plants)
})

test('noise and a dug home lower the terms of the species that mind them', () => {
  const ice = states.ice.getState(), metal = states.metal.getState()
  const noisy = createRunStore('1380')
  recordDisturbance(noisy, [1, 0, 0], 'manual', false)
  const loud = noisy.getState().habitat
  assert.ok(siteTerms({ ...ice, habitat: loud }, at('crystal'), []).quiet < siteTerms(ice, at('crystal'), []).quiet)
  // The Sentinel's quiet weight is 0: noise does not cost it comfort.
  assert.equal(siteScore({ ...metal, habitat: loud }, at('sentinel'), []), siteScore(metal, at('sentinel'), []))
  // A route dug through (its home no longer valid) takes the whole stable term from a Sentinel and a Fluff.
  const dug = at('sentinel', { homeValid: false })
  assert.equal(siteTerms(metal, dug, []).stable, 0)
  assert.ok(siteScore(metal, dug, []) <= siteScore(metal, at('sentinel'), []) - 0.24)
})

test('a feeling follows the terms: lonely, happy, angry, sad, excited, cold, sleepy, melt, shine', () => {
  const terms = (over: Partial<Record<'fit' | 'stable' | 'quiet' | 'company' | 'plants', number>> = {}) => ({ fit: 1, stable: 1, quiet: 1, company: 0.5, plants: 0, ...over })
  assert.equal(feelingOf('facet', terms({ company: 0 }), 0.8), 'lonely')
  assert.equal(feelingOf('facet', terms({ stable: 0 }), 0.8), 'lonely')
  assert.equal(feelingOf('facet', terms(), 0.8), 'happy')
  assert.equal(feelingOf('facet', terms({ quiet: 0.3 }), 0.8), null)
  assert.equal(feelingOf('sentinel', terms({ stable: 0 }), 0.9), 'angry')
  assert.equal(feelingOf('sentinel', terms(), 0.9), 'patrol')
  assert.equal(feelingOf('cairn', terms({ company: 0 }), 0.6), 'sad')
  assert.equal(feelingOf('cairn', terms({ company: 1 }), 0.9), 'excited')
  assert.equal(feelingOf('moss', terms({ stable: 0 }), 0.5), 'cold')
  assert.equal(feelingOf('moss', terms(), 0.8), 'sleepy')
  assert.equal(feelingOf('crystal', terms(), 0.2), 'melt')
  assert.equal(feelingOf('crystal', terms(), 0.9), 'shine')
  assert.equal(feelingOf('slab', terms({ company: 0 }), 0.9), null, 'the other species have no emotion actions')
  // Every feeling is an action of its species' guide.
  for (const [kind, names] of Object.entries({ facet: ['lonely', 'happy'], sentinel: ['angry', 'patrol'], cairn: ['sad', 'excited'], moss: ['cold', 'sleepy'], crystal: ['melt', 'shine'] }))
    for (const name of names) assert.ok(ACTIONS[kind as ClayKind][name], `${kind} has ${name}`)
  const first = nextFeeling(undefined, 'lonely', 10)
  assert.deepEqual(first, { name: 'lonely', tick: 10 })
  assert.equal(nextFeeling(first, 'lonely', 40), first, 'the same feeling keeps its tick')
  assert.deepEqual(nextFeeling(first, 'happy', 70), { name: 'happy', tick: 70 })
  assert.equal(nextFeeling(first, null, 70), undefined)
})

test('a migration check sets the feeling: a lone Pebble is lonely, a Fluff with its ground shorn is cold, a Sentinel with its route dug is angry', () => {
  const run = (seed: string, species: Resident['species'], change: Partial<Resident>) => {
    const store = createRunStore(seed)
    const only = { ...store.getState().residents[0], species, ...change }
    store.setState({ residents: [only] })
    stepMigration(store)
    return store.getState().residents[0]
  }
  assert.equal(run('1380', 'facet', {}).feeling?.name, 'lonely')
  assert.equal(run(seedOf('fur'), 'moss', { homeValid: false }).feeling?.name, 'cold')
  assert.equal(run(seedOf('metal'), 'sentinel', { homeValid: false }).feeling?.name, 'angry')
  // Company changes the feeling, and the tick is the check that changed it.
  const store = createRunStore('1380')
  const [a] = store.getState().residents
  const friends = [1, 2].map(i => ({ ...a, id: `f${i}`, creatureId: `f${i}`, species: 'facet' as const, home: [a.home![0] + 0.05 * i, a.home![1], a.home![2]] as Vec3 }))
  store.setState({ residents: [{ ...a, species: 'facet', feeling: { name: 'lonely', tick: 0 } }, ...friends] })
  stepMigration(store)
  assert.notEqual(store.getState().residents[0].feeling?.name, 'lonely')
})
