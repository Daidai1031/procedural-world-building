import assert from 'node:assert/strict'
import test from 'node:test'
import { clayKinds, isClayKind, residentGuide } from '../src/content/residentGuide'
import { residentSpecies, type ResidentKind } from '../src/content/residents'
import { speciesHabitat } from '../src/content/species'

// D-089: the five clay residents each carry the whole guide from docs/boards/creatures-clay.html, in English.
test('every clay resident has its story, three variants, its actions and a palette', () => {
  assert.deepEqual(clayKinds, ['facet', 'sentinel', 'cairn', 'moss', 'crystal'])
  for (const kind of clayKinds) {
    const guide = residentGuide[kind]
    assert.ok(guide.story.length > 100, `${kind} has a story`)
    assert.ok(guide.persona.length > 40, `${kind} has a persona`)
    assert.equal(guide.variants.list.length, 3, `${kind} has three variants`)
    assert.equal(guide.up.length, 4, `${kind} lists four things that raise satisfaction`)
    assert.equal(guide.down.length, 4, `${kind} lists four things that lower it`)
    assert.ok(guide.actions.length >= 3, `${kind} has emotion actions`)
    assert.ok(guide.palette.length >= 4, `${kind} has colours`)
    assert.ok(guide.actions.some(action => action.id === guide.startle), `${kind}'s startle is one of its actions`)
    assert.ok(guide.actions.some(action => action.id === guide.signature), `${kind}'s signature is one of its actions`)
    const { fit, stable, quiet, company, plants } = guide.weights
    assert.ok(Math.abs(fit + stable + quiet + company + plants - 1) < 1e-9, `${kind}'s weights sum to 1`)
    assert.equal(guide.surface, speciesHabitat[kind].home, `${kind} lives on the material its guide names`)
    assert.equal(residentSpecies[kind].name, guide.en, `${kind}'s name is the guide's`)
    for (const text of [guide.persona, guide.story, ...guide.up, ...guide.down, guide.variants.note, guide.variants.colorNote,
      ...guide.actions.flatMap(action => [action.label, action.tip]), ...guide.variants.list.flatMap(variant => [variant.name, variant.tip])]) {
      assert.ok(!/[㐀-鿿]/.test(text), `${kind} text is English: ${text}`)
    }
  }
  // Only the five: the other species keep their D-059 bodies and have no guide.
  for (const kind of Object.keys(residentSpecies) as ResidentKind[]) assert.equal(isClayKind(kind), clayKinds.includes(kind as never), kind)
})
