import assert from 'node:assert/strict'
import test from 'node:test'
import { ACTIONS } from '../src/render/models/clayActions'
import { clayKinds, residentGuide } from '../src/content/residentGuide'
import { reach } from '../src/ui/manual/reach'

// The resident manual sizes and frames each stage from src/ui/manual/reach.ts, which scripts/measureManualReach.ts writes.
// If a species gains an action (or the guide lists one) the table is stale and a figure could leave its canvas.
test('the manual knows how far every emotion of every species reaches', () => {
  for (const kind of clayKinds) {
    const known = reach[kind]
    assert.ok(known?.idle, `${kind} has an idle reach`)
    for (const id of Object.keys(ACTIONS[kind])) assert.ok(known[id], `${kind} ${id} is measured; run scripts/measureManualReach.ts`)
    for (const action of residentGuide[kind].actions) assert.ok(known[action.id], `${kind} guide action ${action.id} is measured; run scripts/measureManualReach.ts`)
    for (const [id, [minX, maxX, minY, maxY]] of Object.entries(known)) assert.ok(minX <= 0 && maxX >= 0 && maxY > minY, `${kind} ${id} reach is a sane box`)
  }
})
