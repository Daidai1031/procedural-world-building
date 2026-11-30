import assert from 'node:assert/strict'
import test from 'node:test'
import { lockGuideInteraction } from '../src/ui/guideInteraction'

test('tutorial blocks background actions while preserving cursor movement, scrolling, dragging and release', () => {
  const original = Object.getOwnPropertyDescriptors(globalThis)
  const browser = new EventTarget()
  const page = { activeElement: null as Control | null }
  class Control {
    isConnected = true
    child: Control | null = null
    interactive = false
    tagName = 'DIV'
    closest() { return this.interactive ? this : null }
    contains(node: unknown): boolean { return node === this || node === this.child }
    focus() { page.activeElement = this }
  }
  const target = new Control(), icon = new Control(), skip = new Control(), unrelated = new Control()
  target.child = icon
  unrelated.interactive = true
  const panel = new Control(), canvas = new Control()
  canvas.tagName = 'CANVAS'
  const emit = (type: string, node: Control, key?: string, shiftKey = false, button = 0) => {
    const event = new Event(type, { cancelable: true })
    Object.defineProperties(event, { target: { value: node }, key: { value: key }, shiftKey: { value: shiftKey }, button: { value: button } })
    browser.dispatchEvent(event)
    return event.defaultPrevented
  }
  Object.assign(globalThis, { window: browser, document: page, Node: Control, HTMLElement: Control })
  page.activeElement = unrelated
  let unlock: (() => void) | undefined
  try {
    unlock = lockGuideInteraction(() => [target, skip] as unknown as HTMLElement[])
    assert.equal(page.activeElement, target)
    for (const type of ['pointerdown', 'click', 'dblclick', 'contextmenu']) {
      assert.equal(emit(type, unrelated), true, `${type} outside the lesson is blocked`)
      assert.equal(emit(type, icon), false, `${type} on the target's icon works`)
      assert.equal(emit(type, skip), false, `${type} on Skip works`)
    }
    for (const type of ['pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel']) {
      for (const element of [target, skip, unrelated, panel, canvas]) assert.equal(emit(type, element), false, `${type} must reach the cursor, scroll and release handlers`)
    }
    let cursorMoves = 0, releases = 0, cameraDrags = 0, canvasHolds = 0
    browser.addEventListener('pointermove', () => { cursorMoves++ })
    browser.addEventListener('pointerup', () => { releases++ })
    browser.addEventListener('pointerdown', event => {
      if ((event as PointerEvent).button === 2) cameraDrags++
      else canvasHolds++
    })
    emit('pointermove', canvas)
    emit('pointerup', canvas)
    emit('pointerdown', canvas, undefined, false, 2)
    emit('pointerdown', canvas)
    assert.equal(cursorMoves, 1, 'custom shovel cursor must continue following the mouse')
    assert.equal(releases, 1, 'pressed cursor and drag state must reset even outside the target')
    assert.equal(cameraDrags, 1)
    assert.equal(canvasHolds, 0, 'background hold-to-land must not start')
    assert.equal(emit('pointerdown', panel), false, 'background scrolling surfaces remain available')
    for (const key of ['o', 'Escape', 'a', 'm', 'ArrowLeft']) assert.equal(emit('keydown', target, key), true)
    for (const type of ['keydown', 'keyup']) {
      assert.equal(emit(type, target, 'Enter'), false, 'holding and releasing Enter reach the travel control')
      assert.equal(emit(type, target, ' '), false)
      assert.equal(emit(type, unrelated, 'Enter'), true)
    }
    emit('keydown', target, 'Tab')
    assert.equal(page.activeElement, skip)
    emit('keyup', skip, 'Tab')
    assert.equal(page.activeElement, skip, 'Tab release must not advance a second time')
    emit('keydown', skip, 'Tab')
    assert.equal(page.activeElement, target)
    emit('keydown', target, 'Tab', true)
    assert.equal(page.activeElement, skip)
    emit('focusin', unrelated)
    assert.equal(page.activeElement, target)
    unlock()
    unlock = undefined
    assert.equal(page.activeElement, unrelated)
    assert.equal(emit('click', unrelated), false)
    assert.equal(emit('keydown', unrelated, 'o'), false)
  } finally {
    unlock?.()
    for (const key of ['window', 'document', 'Node', 'HTMLElement']) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key])
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
