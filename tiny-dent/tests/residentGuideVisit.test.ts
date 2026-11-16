import assert from 'node:assert/strict'
import test from 'node:test'
import { clayKinds } from '../src/content/residentGuide'
import { PlanetRegistry } from '../src/state/planets'
import { createRunStore } from '../src/state/runState'
import { guideOnLanding, variantsHere } from '../src/systems/residentGuideVisit'
import { planetSpecies } from '../src/systems/residents'

// The first planet found by a scan whose natives are each species, so the test does not depend on which seed is which.
const samples: Record<string, string> = { facet: '1380' }
for (let parent = 0; parent < 300; parent += 1) for (let index = 1; index <= 5; index += 1) {
  const seed = `s${parent}/signal-${index}`, kind = planetSpecies(seed)
  if (clayKinds.includes(kind as never) && !samples[kind]) samples[kind] = seed
}

test('landing on a planet opens its natives\' manual once per planet and run', () => {
  const registry = new PlanetRegistry('1380')
  for (const kind of clayKinds) {
    assert.equal(planetSpecies(samples[kind]), kind, `${samples[kind]} is the ${kind} planet`)
    assert.equal(guideOnLanding(registry, samples[kind]), kind, `first landing on the ${kind} planet`)
    assert.equal(guideOnLanding(registry, samples[kind]), null, `second landing on the ${kind} planet`)
  }
  // Another run has its own memory.
  assert.equal(guideOnLanding(new PlanetRegistry('1380'), '1380'), 'facet')
})

test('the variants here count the planet\'s residents by the variant their body seed draws', () => {
  for (const kind of clayKinds) {
    const seed = samples[kind]
    const residents = createRunStore(seed).getState().residents
    const counts = variantsHere(seed, residents, kind)
    assert.equal(counts.reduce((a, b) => a + b, 0), residents.filter(r => r.species === kind).length, kind)
    assert.deepEqual(variantsHere(seed, residents, kind), counts, 'deterministic')
  }
  // A planet of twelve or more residents shows more than one variant.
  const seed = samples.facet
  const counts = variantsHere(seed, createRunStore(seed).getState().residents, 'facet')
  assert.ok(counts.filter(n => n > 0).length >= 2, `variants on Ares-9: ${counts}`)
})
