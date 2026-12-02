import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { closePanel, consoleSpin, consoleWalk, onConsoleEvent, togglePanel, useConsole } from '../console/consoleStore'
import type { ConsoleEvent } from '../console/protocol'
import { AXIS_SIGN, DOUBLE_PRESS_MS, FLICK_OFF, FLICK_ON, FlickDetector, LAND_HOLD_MS, SNAP_REPEAT_FIRST_MS, SNAP_REPEAT_MS, consoleHints, pickInDirection, pickSnap, sliderToWheel, stepFocus, type Marked, type Point } from '../console/mapping'
import type { SystemPlanet } from '../systems/system'
import type { SystemLayout } from '../systems/systemView'
import type { ProjectSphere } from '../views/ScreenProjector'
import { visibleRadius } from '../world/planet'
import { clearFocus, closeSystem, openSystem, pickWorld, systemViewFrame, useSystemView } from '../state/systemView'

// D-130: the console's hands in the game. The cursor snaps from control to control inside whichever layer is on top
// (a free-moving cursor was too hard to steer), and the System view mapping. Everything here calls the same actions as the mouse: a press goes to the page as the page's own
// events, and a flick or a turn calls pickWorld, openSystem and the rest.

// What counts as a layer in front of the world: when one is up, the Joystick moves the cursor even with both sidebars shut.
// A modal layer takes everything: it is chosen from first, and Button 2 puts it away. The guide card is a layer too, but it sits beside the sidebars.
const MODALS = 'dialog[open], [role="dialog"], [aria-modal="true"], .field-card, .world-dialog-backdrop'
const LAYERS = `${MODALS}, .arrival-guide`
const TARGETS = 'button, a[href], input, select, textarea, summary, [role="switch"], [role="radio"], [tabindex="0"]'

const layerUp = () => !!document.querySelector(LAYERS)

/** What the cursor is confined to: a layer in front, else the open sidebar. */
const scopeOf = (panel: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(MODALS) ?? (panel === 'none' ? null : document.querySelector<HTMLElement>(panel === 'left' ? '.left-sidebar' : '.right-sidebar')) ?? document.querySelector<HTMLElement>(LAYERS)

const visible = (el: HTMLElement) => el.offsetWidth > 0 && el.offsetHeight > 0 && getComputedStyle(el).visibility !== 'hidden'
/** A control scrolled out of its panel is still in the page; it is not one the player can see. */
function clipped(el: HTMLElement, scope: HTMLElement) {
  const box = el.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflow !== 'visible') { const r = parent.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return true }
    if (parent === scope) break
  }
  return false
}
/** Where the cursor lands on what just opened: the Auto / Manual switch (the mode in use) if there is one, else the first control that is not the fold key. */
function firstIn(scope: HTMLElement): HTMLElement | null {
  const list = targetsIn(scope)
  return list.find(el => el.matches('[role="radio"][aria-checked="true"]')) ?? list.find(el => !el.matches('.rail-fold')) ?? list[0] ?? null
}
/** The controls the cursor can stop on. A dial (a row of buttons turned with the Rotary) counts once, as the row. */
function targetsIn(scope: HTMLElement): HTMLElement[] {
  const found = [...scope.querySelectorAll<HTMLElement>(`${TARGETS}, [data-console-dial]`)]
    .filter(el => !(el as HTMLButtonElement).disabled && !el.matches('.info-button') && visible(el) && !clipped(el, scope))
  const list = found.filter(el => el.matches('[data-console-dial]') || !el.closest('[data-console-dial]'))
  return list.filter(el => !list.some(other => other !== el && el.contains(other)))
}

const press = (element: Element, type: 'pointerdown' | 'pointerup') => {
  const rect = element.getBoundingClientRect()
  element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerdown' ? 1 : 0,
    clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 }))
}

/** A turn changes the value under the cursor: a slider one step, a dial (the crew counts) one robot; elsewhere it scrolls. */
function turn(target: Element | null, delta: number) {
  if (!target) return
  const dial = target.closest('[data-console-dial]')
  if (dial) {
    const buttons = dial.querySelectorAll<HTMLButtonElement>('button')
    const button = delta > 0 ? buttons[buttons.length - 1] : buttons[0]
    // A fast turn is several steps; they are spread out, because the buttons count from the value they were last drawn with.
    for (let i = 0; i < Math.abs(delta); i += 1) window.setTimeout(() => button?.click(), i * 60)
    return
  }
  const range = target instanceof HTMLInputElement && target.type === 'range' ? target : target.closest<HTMLInputElement>('input[type="range"]')
  if (range) {
    setRange(range, Number(range.value) + delta * (Number(range.step) || 1))
    return
  }
  scroll(target, delta * 48)
}
/** React tracks inputs through the native setter, so a change has to go through it to be seen. */
function setRange(range: HTMLInputElement, value: number) {
  const next = Math.max(Number(range.min), Math.min(Number(range.max), value))
  if (next === Number(range.value)) return
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(range, String(next))
  range.dispatchEvent(new Event('input', { bubbles: true }))
}
/** Button 2 with a layer in front puts it away, by the layer's own close key; with none, Escape. */
function closeLayer() {
  const layer = document.querySelector<HTMLElement>(MODALS)
  if (!layer) return false
  const close = layer.querySelector<HTMLElement>('.close-x, .encounter-leave')
  if (close) { close.click(); return true }
  // A card with no close key of its own (the discovery guide) is not Button 2's to remove: the sidebar opens as usual.
  if (!layer.matches('dialog')) return false
  layer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  return true
}
function scroll(from: Element, by: number) {
  for (let element: Element | null = from; element; element = element.parentElement) {
    if (element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) { element.scrollBy({ top: by }); return true }
  }
  return false
}

export function ConsoleControl({ enabled, planets, layout, sphereRef, canPull, surface, onLand, onLeaveSurface }: {
  enabled: boolean; planets: SystemPlanet[]; layout: SystemLayout; sphereRef: RefObject<ProjectSphere | null>; canPull: boolean
  surface: boolean; onLand: () => boolean; onLeaveSurface: () => void
}) {
  const link = useConsole(state => state.link)
  const source = useConsole(state => state.source)
  const panel = useConsole(state => state.panel)
  // A short silence (stale) keeps the cursor and the open panel; unplugging, an error or the mouse taking over does not.
  const on = enabled && (link === 'live' || link === 'stale') && source === 'console'
  const cursor = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLElement | null>(null)
  // The slider only takes over a value once it has reached it (soft takeover), so it never makes a jump.
  const engaged = useRef<HTMLElement | null>(null)
  const stick = useRef<Point>({ x: 0, y: 0 })
  const ring = useRef<HTMLDivElement>(null)
  const phase = useSystemView(state => state.phase)
  const focus = useSystemView(state => state.focus)
  const [layer, setLayer] = useState(false)
  const [landing, setLanding] = useState(false)
  const latest = useRef({ planets, layout, sphereRef, canPull, panel, surface, onLand, onLeaveSurface })
  latest.current = { planets, layout, sphereRef, canPull, panel, surface, onLand, onLeaveSurface }

  // Leaving the console (unplugged, or the mouse took over) gives the sidebars back and lets go of anything held.
  useEffect(() => { if (!on) closePanel() }, [on])

  useEffect(() => {
    if (!enabled) return
    const flick = new FlickDetector()
    let held: Element | null = null, pending: Element | null = null, lastSlider: number | null = null
    let lastPress = 0, holdTimer = 0
    const cancelHold = () => { window.clearTimeout(holdTimer); holdTimer = 0; setLanding(false) }
    // One level out: the surface to orbit, orbit to the System view; in the System view, only the focus is let go.
    const outward = () => {
      const { phase, focus } = useSystemView.getState()
      if (latest.current.surface) latest.current.onLeaveSurface()
      else if (phase === 'orbit') { if (latest.current.canPull) openSystem() }
      else if (phase === 'system' && focus) clearFocus()
    }
    const active = () => latest.current.panel !== 'none' || layerUp()

    const worldsOnScreen = (): Marked[] => {
      const { planets: list, layout: place, sphereRef: ref } = latest.current, project = ref.current
      if (!project) return []
      return list.flatMap(({ seed }) => {
        const position = place.positions[seed]
        if (!position) return []
        const { x, y } = project(position, visibleRadius(seed))
        return [{ seed, x, y }]
      })
    }
    const system = () => useSystemView.getState().phase === 'system'

    const handle = (event: ConsoleEvent) => {
      if (event.type === 'joystick.move') {
        stick.current = { x: event.x, y: event.y }
        // With nothing in front, the Joystick turns the planet in orbit (OrbitCamera reads this each frame).
        const free = !active()
        // On the ground the Joystick walks the Drifter (SurfaceCamera reads this each frame): up is forward.
        const walk = free && latest.current.surface
        consoleWalk.x = walk ? event.x * AXIS_SIGN.x : 0
        consoleWalk.z = walk ? -event.y * AXIS_SIGN.y : 0
        const spin = free && !latest.current.surface && useSystemView.getState().phase === 'orbit'
        consoleSpin.x = spin ? event.x : 0
        consoleSpin.y = spin ? event.y : 0
        const direction = flick.feed(stick.current)
        if (direction && !active() && system()) {
          const pick = pickInDirection(useSystemView.getState().focus, worldsOnScreen(), direction, { x: window.innerWidth / 2, y: window.innerHeight / 2 })
          if (pick && pick !== useSystemView.getState().focus) pickWorld(pick)
        }
        return
      }
      if (event.type === 'joystick.release') {
        cancelHold()
        // Let go of whatever was held, even if the console just lost its place: a hold must never stay stuck.
        if (held) { press(held, 'pointerup'); held = null }
        else if (pending?.isConnected) (pending as HTMLElement).click?.()
        pending = null
        return
      }
      if (event.type === 'slider.value') {
        const previous = lastSlider
        lastSlider = event.value
        // In a sidebar the Slide Pot sets the work area of the robot the cursor is on.
        if (active()) {
          const target = current.current
          // A crew count is the Rotary's, not the slider's.
          if (target?.closest('[data-console-dial]')) return
          const range = target instanceof HTMLInputElement && target.type === 'range' ? target : target?.closest('.crew-station')?.querySelector<HTMLInputElement>('input[type="range"]') ?? null
          if (!range || range.disabled) return
          const min = Number(range.min), max = Number(range.max), step = Number(range.step) || 1
          if (engaged.current !== range) {
            const at = (Number(range.value) - min) / (max - min)
            if (Math.abs(event.value - at) < 0.06 || (previous !== null && (previous - at) * (event.value - at) < 0)) engaged.current = range
            else return
          }
          setRange(range, min + Math.round((event.value * (max - min)) / step) * step)
          return
        }
        if (previous !== null && !active() && system()) systemViewFrame.wheel += sliderToWheel(event.value - previous)
        // In orbit it turns the planet by how far it moved.
        else if (previous !== null && !active() && !latest.current.surface && useSystemView.getState().phase === 'orbit') consoleSpin.slide += event.value - previous
        return
      }
      // Button 1 (white) is yes and Button 2 (black) is no. With nothing open they open the left and the right sidebar.
      if (event.type === 'button.left.press' || event.type === 'button.right.press') {
        consoleSpin.x = 0; consoleSpin.y = 0; consoleWalk.x = 0; consoleWalk.z = 0
        const white = event.type === 'button.left.press', shut = latest.current.panel === 'none'
        if (white) {
          if (shut && !document.querySelector(MODALS)) togglePanel('left')
          else { const target = current.current; if (target?.isConnected && !target.matches('[data-console-dial]')) target.click() }
        } else if (!closeLayer()) { if (shut) togglePanel('right'); else closePanel() }
        return
      }
      if (event.type === 'joystick.press') {
        if (active()) {
          const target = current.current
          if (!target?.isConnected || target.matches('[data-console-dial]')) return
          // Hold to travel is a press-and-hold: it gets the press and the release as the page's own events.
          if (target.classList.contains('hold-travel')) { held = target; press(target, 'pointerdown') } else pending = target
        } else {
          const now = performance.now(), double = now - lastPress < DOUBLE_PRESS_MS
          lastPress = double ? 0 : now
          if (double) { cancelHold(); outward(); return }
          const { phase, focus } = useSystemView.getState()
          if (phase === 'system' && focus) {
            const travel = document.querySelector('.hold-travel')
            if (travel) { held = travel; press(travel, 'pointerdown') }
          } else if (phase === 'orbit' && !latest.current.surface) {
            // Hold to land on the middle of the view, or the nearest ground that can be stood on.
            const canvas = document.querySelector('.world-canvas')?.getBoundingClientRect()
            if (canvas && ring.current) { ring.current.style.left = `${canvas.x + canvas.width / 2}px`; ring.current.style.top = `${canvas.y + canvas.height / 2}px` }
            setLanding(true)
            holdTimer = window.setTimeout(() => { holdTimer = 0; setLanding(false); latest.current.onLand() }, LAND_HOLD_MS)
          }
        }
        return
      }
      if (event.type === 'rotary.delta') {
        if (active()) {
          // The resident manual turns its pages on the arrow keys; the Rotary is those keys.
          const book = document.querySelector<HTMLElement>('dialog.rm-dialog[open]')
          if (book) for (let i = 0; i < Math.abs(event.delta); i += 1) book.dispatchEvent(new KeyboardEvent('keydown', { key: event.delta > 0 ? 'ArrowRight' : 'ArrowLeft', bubbles: true }))
          else turn(current.current, event.delta)
        }
        else if (system()) {
          const pick = stepFocus(latest.current.planets.map(({ seed }) => seed), useSystemView.getState().focus, event.delta)
          if (pick && pick !== useSystemView.getState().focus) pickWorld(pick)
        }
        return
      }
      if (event.type === 'rotary.press' && !active()) {
        const { phase, focus } = useSystemView.getState()
        if (phase === 'orbit') { if (latest.current.canPull) openSystem() }
        else if (phase === 'system') { if (focus) clearFocus(); else closeSystem() }
      }
    }
    const stop = onConsoleEvent(handle)
    // The link going quiet resets the slider's baseline (the first value after a reconnect is only a baseline).
    const unwatch = useConsole.subscribe(state => { if (state.link !== 'live') { lastSlider = null; flick.reset() } })
    return () => { stop(); unwatch(); cancelHold(); consoleSpin.x = 0; consoleSpin.y = 0; consoleWalk.x = 0; consoleWalk.z = 0; if (held) press(held, 'pointerup') }
  }, [enabled])

  // The cursor: lands on the first control of whatever just opened, snaps to the next one in the direction of a push (and keeps
  // stepping while the stick is held over), and outlines the control it is on.
  useEffect(() => {
    if (!on) return
    let frame = 0, shown = '', pushed = false, nextStep = 0
    const mark = (el: HTMLElement | null) => {
      if (current.current === el) return
      current.current?.removeAttribute('data-console-hover')
      engaged.current = null
      el?.setAttribute('data-console-hover', '')
      current.current = el
      el?.scrollIntoView({ block: 'nearest' })
    }
    const step = (direction: Point) => {
      const scope = scopeOf(useConsole.getState().panel)
      if (!scope) return
      const list = targetsIn(scope), from = current.current ? list.indexOf(current.current) : -1
      const centres = list.map(el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
      const pick = pickSnap(from < 0 ? null : from, centres, direction)
      if (pick !== null && list[pick] !== current.current) mark(list[pick])
      // Nothing further that way: a list that scrolls, scrolls.
      else if (current.current && Math.abs(direction.y) > Math.abs(direction.x)) scroll(current.current, Math.sign(direction.y) * 80)
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const state = useConsole.getState().panel
      const layer = document.querySelector(LAYERS)
      setLayer(was => was === !!layer ? was : !!layer)
      const isActive = state !== 'none' || !!layer
      const el = cursor.current
      if (!el) return
      const key = isActive ? `${state}:${layer ? 1 : 0}` : ''
      if (key !== shown) {
        // It lands on the first control of what just opened, or of the sidebar it switched to.
        mark(null)
        if (isActive) { const scope = scopeOf(state); mark(scope ? firstIn(scope) : null) }
      }
      shown = key
      if (!isActive) { el.removeAttribute('data-on'); pushed = false; return }
      consoleWalk.x = 0; consoleWalk.z = 0; consoleSpin.x = 0; consoleSpin.y = 0
      if (current.current && !current.current.isConnected) mark(null)
      if (!current.current) { const scope = scopeOf(state); if (scope) mark(firstIn(scope)) }
      const size = Math.hypot(stick.current.x, stick.current.y)
      if (size < FLICK_OFF) pushed = false
      else if (size >= FLICK_ON && (!pushed || now >= nextStep)) {
        step({ x: (stick.current.x * AXIS_SIGN.x) / size, y: (stick.current.y * AXIS_SIGN.y) / size })
        nextStep = now + (pushed ? SNAP_REPEAT_MS : SNAP_REPEAT_FIRST_MS)
        pushed = true
      }
      const box = current.current?.getBoundingClientRect()
      if (box) { el.setAttribute('data-on', ''); el.style.transform = `translate(${box.x + Math.min(14, box.width / 2)}px, ${box.y + box.height / 2}px)` } else el.removeAttribute('data-on')
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); mark(null) }
  }, [on])

  return on ? <>
    <div className="console-dim" data-open={panel !== 'none' ? '' : undefined} aria-hidden="true" />
    <div ref={ring} className="console-hold" data-on={landing ? '' : undefined} style={{ '--hold-ms': `${LAND_HOLD_MS}ms` } as CSSProperties} aria-hidden="true"><span>Land</span></div>
    <ul className="console-hints" aria-label="Console controls">{consoleHints({ panel, layer, phase, focus, surface, canPull }).map(([keys, action]) => <li key={keys + action}><kbd>{keys}</kbd>{action}</li>)}</ul>
    <div ref={cursor} className="console-cursor" aria-hidden="true"><i /></div>
  </> : null
}
