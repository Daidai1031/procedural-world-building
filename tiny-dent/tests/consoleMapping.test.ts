import test from 'node:test'
import assert from 'node:assert/strict'
import { CURSOR_SPEED, FlickDetector, consoleHints, pickSnap, cursorStep, pickInDirection, sliderToWheel, stepFocus } from '../src/console/mapping'
import { useConsole, togglePanel, closePanel } from '../src/console/consoleStore'

const world = { width: 1000, height: 600 }

// CON-T5: the cursor follows the stick, is still at rest, is slow for a gentle push, and stays on screen.
test('cursorStep moves with the stick and stays in the window', () => {
  const at = { x: 500, y: 300 }
  assert.deepEqual(cursorStep(at, { x: 0, y: 0 }, 0.016, world), at)
  const full = cursorStep(at, { x: 1, y: 0 }, 0.1, world)
  assert.ok(Math.abs(full.x - (500 + CURSOR_SPEED * 0.1)) < 1e-9 && full.y === 300)
  const gentle = cursorStep(at, { x: 0.3, y: 0 }, 0.1, world)
  assert.ok(gentle.x - 500 < (full.x - 500) * 0.3, 'a gentle push is slower than linear')
  assert.ok(cursorStep(at, { x: -1, y: -1 }, 10, world).x === 0 && cursorStep(at, { x: 1, y: 1 }, 10, world).y === 599)
  assert.ok(cursorStep(at, { x: -1, y: 0 }, 0.1, world).x < 500)
})

// CON-T6: one flick, one step. The stick has to come back before the next flick counts.
test('FlickDetector fires once per push', () => {
  const flick = new FlickDetector()
  assert.equal(flick.feed({ x: 0.4, y: 0 }), null)
  const first = flick.feed({ x: 0.9, y: 0 })
  assert.ok(first && Math.abs(first.x - 1) < 1e-9)
  assert.equal(flick.feed({ x: 1, y: 0 }), null)
  assert.equal(flick.feed({ x: 0.5, y: 0 }), null, 'not yet back at rest')
  assert.equal(flick.feed({ x: 0.1, y: 0 }), null)
  assert.ok(flick.feed({ x: 0, y: -0.8 }))
  flick.reset()
  assert.ok(flick.feed({ x: 0, y: -0.8 }))
})

// CON-T7: a flick goes to the nearest world on that side; sideways worlds and worlds behind are not reached.
test('pickInDirection chooses the world the stick points at', () => {
  const worlds = [
    { seed: 'home', x: 500, y: 300 }, { seed: 'right', x: 700, y: 310 }, { seed: 'farRight', x: 900, y: 300 },
    { seed: 'up', x: 505, y: 100 }, { seed: 'left', x: 250, y: 290 },
  ]
  const centre = { x: 500, y: 300 }
  assert.equal(pickInDirection('home', worlds, { x: 1, y: 0 }, centre), 'right')
  assert.equal(pickInDirection('right', worlds, { x: 1, y: 0 }, centre), 'farRight')
  assert.equal(pickInDirection('home', worlds, { x: -1, y: 0 }, centre), 'left')
  assert.equal(pickInDirection('home', worlds, { x: 0, y: -1 }, centre), 'up')
  assert.equal(pickInDirection('home', worlds, { x: 0, y: 1 }, centre), null, 'nothing below')
  assert.equal(pickInDirection('farRight', worlds, { x: 1, y: 0 }, centre), null, 'nothing beyond the last')
  assert.equal(pickInDirection(null, worlds, { x: 0, y: 1 }, centre), 'home', 'nothing focused: the one nearest the middle')
  assert.equal(pickInDirection(null, [], { x: 1, y: 0 }, centre), null)
})

test('stepFocus walks the list and wraps', () => {
  const order = ['a', 'b', 'c']
  assert.equal(stepFocus(order, 'a', 1), 'b')
  assert.equal(stepFocus(order, 'c', 1), 'a')
  assert.equal(stepFocus(order, 'a', -1), 'c')
  assert.equal(stepFocus(order, null, 1), 'a')
  assert.equal(stepFocus(order, null, -1), 'c')
  assert.equal(stepFocus(order, 'gone', 1), 'a')
  assert.equal(stepFocus([], 'a', 1), null)
  assert.equal(stepFocus(order, 'a', 0), null)
})

test('the slider zooms in when it moves right', () => {
  assert.ok(sliderToWheel(0.5) < 0 && sliderToWheel(-0.5) > 0 && sliderToWheel(0) === 0)
})

// CON-T8: D-129: a button opens its sidebar, again closes it, and the other button switches straight across.
test('the two buttons open, close and switch the sidebars', () => {
  closePanel()
  togglePanel('left'); assert.equal(useConsole.getState().panel, 'left')
  togglePanel('right'); assert.equal(useConsole.getState().panel, 'right')
  togglePanel('right'); assert.equal(useConsole.getState().panel, 'none')
  togglePanel('left'); togglePanel('left'); assert.equal(useConsole.getState().panel, 'none')
})

// CON-T9: the help line follows where the player is, and only offers what the console can do there.
test('consoleHints follows the context', () => {
  const base = { panel: 'none' as const, layer: false, phase: 'orbit', focus: null, surface: false, canPull: true }
  const text = (where: Parameters<typeof consoleHints>[0]) => consoleHints(where).map(([keys, action]) => `${keys}:${action}`).join('|')
  assert.match(text(base), /Hold push:land/)
  assert.match(text(base), /Push twice:system view/)
  assert.doesNotMatch(text({ ...base, canPull: false }), /system view/)
  assert.match(text({ ...base, panel: 'left' }), /Button 1:close.*Button 2:switch panel/)
  assert.match(text({ ...base, panel: 'right' }), /Button 2:close.*Button 1:switch panel/)
  assert.doesNotMatch(text({ ...base, layer: true }), /land/)
  assert.match(text({ ...base, surface: true }), /back to orbit/)
  assert.doesNotMatch(text({ ...base, phase: 'system' }), /travel/)
  assert.match(text({ ...base, phase: 'system', focus: 'x' }), /Hold push:travel/)
})

// CON-T10: the cursor snaps from control to control; a column with a little sideways drift is still reached.
test('pickSnap steps between controls', () => {
  const column = [{ x: 100, y: 50 }, { x: 110, y: 100 }, { x: 95, y: 150 }, { x: 200, y: 100 }]
  const down = { x: 0, y: 1 }, up = { x: 0, y: -1 }, right = { x: 1, y: 0 }, left = { x: -1, y: 0 }
  assert.equal(pickSnap(null, column, down), 0, 'nothing selected: the first')
  assert.equal(pickSnap(0, column, down), 1)
  assert.equal(pickSnap(1, column, down), 2)
  assert.equal(pickSnap(2, column, down), null, 'the end of the column')
  assert.equal(pickSnap(2, column, up), 1)
  assert.equal(pickSnap(1, column, right), 3)
  assert.equal(pickSnap(3, column, left), 1)
  assert.equal(pickSnap(0, [], down), null)
  assert.equal(pickSnap(0, [{ x: 0, y: 0 }, { x: 100, y: 90 }], down), 1, 'a control mostly to the side is reached by the wider cone')
})
