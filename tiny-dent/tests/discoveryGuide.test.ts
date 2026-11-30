import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceDiscoveryGuide, reconcileDiscoveryGuide, type DiscoveryGuideState } from '../src/systems/discoveryGuide'
import { emptyLogistics } from '../src/systems/logisticsState'
import { guideArrow, placeGuideCard, type GuideRect } from '../src/ui/guidePlacement'

test('only players who have not visited a second world receive the discovery guide', () => {
  assert.equal(reconcileDiscoveryGuide(undefined, 1), undefined, 'no discovery, no guide')
  const guide = reconcileDiscoveryGuide(undefined, 1, 'second')!
  assert.deepEqual(guide, { step: 'overview', target: 'second' })
  assert.equal(reconcileDiscoveryGuide(guide, 1, 'third'), guide, 'later discoveries do not replace the first destination')
  const finished = reconcileDiscoveryGuide({ ...guide, step: 'travel' }, 2, 'third')!
  assert.equal(finished.step, 'done', 'visiting any second world finishes the guide')
  assert.equal(reconcileDiscoveryGuide(finished, 3, 'fourth'), finished)
  assert.equal(reconcileDiscoveryGuide(undefined, 2, 'third'), undefined, 'older saves with two visited worlds must not start it')
  assert.equal(reconcileDiscoveryGuide(undefined, 5, 'sixth'), undefined)
  const staleSave = JSON.parse(JSON.stringify({ ...guide, step: 'dispatch' }))
  assert.equal(reconcileDiscoveryGuide(staleSave, 3, 'fourth')?.step, 'done', 'stale saved tutorial progress is retired')
  const skipped: DiscoveryGuideState = { ...guide, step: 'done' }
  assert.equal(reconcileDiscoveryGuide(skipped, 1, 'third'), skipped)
})

test('discovery guide advances through real overview, dispatch, selection and arrival', () => {
  let guide: DiscoveryGuideState = { step: 'overview', target: 'second' }
  const state = { seed: 'home', phase: 'orbit' as const, focus: null, autoDispatch: false }
  assert.equal(advanceDiscoveryGuide(guide, state), guide)
  guide = advanceDiscoveryGuide(guide, { ...state, phase: 'system' })
  assert.equal(guide.step, 'dispatch')
  assert.equal(advanceDiscoveryGuide(guide, { ...state, phase: 'system' }), guide)
  guide = advanceDiscoveryGuide(guide, { ...state, phase: 'system', autoDispatch: true })
  assert.equal(guide.step, 'planet')
  assert.equal(advanceDiscoveryGuide(guide, { ...state, phase: 'system', focus: 'other' }), guide)
  guide = advanceDiscoveryGuide(guide, { ...state, phase: 'system', focus: 'second' })
  assert.equal(guide.step, 'travel')
  assert.equal(advanceDiscoveryGuide(guide, { ...state, phase: 'diving', focus: 'second' }), guide)
  guide = advanceDiscoveryGuide(guide, { ...state, seed: 'second', phase: 'arriving' })
  assert.equal(guide.step, 'done')
  assert.equal(advanceDiscoveryGuide(guide, state), guide)
})

test('guide progress and dispatch state survive serialization and leaving overview', () => {
  const state = { ...emptyLogistics(), autoDispatch: true, discoveryGuide: { step: 'travel', target: 'second' } as DiscoveryGuideState }
  const restored = JSON.parse(JSON.stringify(state))
  assert.deepEqual(restored, state)
  assert.equal(advanceDiscoveryGuide(restored.discoveryGuide, { seed: 'home', phase: 'orbit', focus: null, autoDispatch: true }), restored.discoveryGuide)
  assert.equal(emptyLogistics().autoDispatch, false)
})

test('cards follow each lesson target, avoid information cards and stay inside narrow screens', () => {
  const viewport = { width: 1440, height: 900 }, card = { width: 280, height: 240 }
  const overview = { left: 1100, top: 240, width: 270, height: 44 }
  const dispatch = { left: 1146, top: 130, width: 270, height: 44 }
  const planet = { left: 600, top: 400, width: 110, height: 110 }
  const visit = { left: 590, top: 560, width: 190, height: 52 }
  const before = placeGuideCard(overview, card, viewport, [], 'left')
  const after = placeGuideCard(dispatch, card, viewport, [], 'left')
  assert.ok(before.left + card.width < overview.left)
  assert.ok(after.left + card.width < dispatch.left)
  assert.notEqual(before.top, after.top, 'new lesson follows its target vertically')
  const besidePlanet = placeGuideCard(planet, card, viewport, [], 'right')
  assert.ok(besidePlanet.left > planet.left + planet.width)
  const besideVisit = placeGuideCard(visit, card, viewport, [{ left: 24, top: 140, width: 300, height: 500 }], 'right')
  assert.ok(besideVisit.left > visit.left + visit.width)
  const moved = placeGuideCard({ ...planet, top: 460 }, card, viewport, [], 'right')
  assert.equal(moved.top - besidePlanet.top, 60, 'camera movement carries the card along')
  const narrow = { width: 390, height: 700 }
  const atEdge = placeGuideCard({ left: 340, top: 650, width: 44, height: 44 }, card, narrow, [], 'right')
  assert.ok(atEdge.left >= 16 && atEdge.top >= 16)
  assert.ok(atEdge.left + card.width <= narrow.width - 16)
  assert.ok(atEdge.top + card.height <= narrow.height - 16)
})

test('placement flips away from the information card and arrows do not cross an overlapping target', () => {
  const target = { left: 600, top: 300, width: 80, height: 80 }
  const size = { width: 280, height: 230 }
  const obstacle = { left: 700, top: 100, width: 320, height: 500 }
  const position = placeGuideCard(target, size, { width: 1300, height: 800 }, [obstacle], 'right')
  assert.ok(position.left + size.width < target.left)
  const placed: GuideRect = { ...position, ...size }
  assert.ok(guideArrow(placed, target).includes('Q'))
  assert.equal(guideArrow(placed, placed), '')
})
