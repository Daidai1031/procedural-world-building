import { useEffect, useRef, type RefObject } from 'react'
import { closePanel, consoleSpin, onConsoleEvent, togglePanel, useConsole } from '../console/consoleStore'
import type { ConsoleEvent } from '../console/protocol'
import { FlickDetector, cursorStep, pickInDirection, sliderToWheel, stepFocus, type Marked, type Point } from '../console/mapping'
import type { SystemPlanet } from '../systems/system'
import type { SystemLayout } from '../systems/systemView'
import type { ProjectSphere } from '../views/ScreenProjector'
import { visibleRadius } from '../world/planet'
import { clearFocus, closeSystem, openSystem, pickWorld, systemViewFrame, useSystemView } from '../state/systemView'

// D-130: the console's hands in the game. The virtual cursor (a free cursor over whichever layer is on top) and the
// System view mapping. Everything here calls the same actions as the mouse: a press goes to the page as the page's own
// events, and a flick or a turn calls pickWorld, openSystem and the rest.

// What counts as a layer in front of the world: when one is up, the Joystick moves the cursor even with both sidebars shut.
const LAYERS = 'dialog[open], [role="dialog"], [aria-modal="true"], .field-card, .world-dialog-backdrop, .arrival-guide'
const TARGETS = 'button, a[href], input, select, textarea, summary, [role="switch"], [role="radio"], [tabindex="0"]'

const layerUp = () => !!document.querySelector(LAYERS)

/** The element under the cursor, never the canvas: the world is not clicked from here. */
function under(at: Point): Element | null {
  const element = document.elementFromPoint(at.x, at.y)
  return element && !element.closest('canvas') ? element : null
}

const press = (element: Element, type: 'pointerdown' | 'pointerup') => {
  const rect = element.getBoundingClientRect()
  element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerdown' ? 1 : 0,
    clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 }))
}

/** A turn on a slider under the cursor moves it a step; anywhere else it scrolls what is under the cursor. */
function turn(target: Element | null, delta: number) {
  if (!target) return
  const range = target instanceof HTMLInputElement && target.type === 'range' ? target : target.closest<HTMLInputElement>('input[type="range"]')
  if (range) {
    const step = Number(range.step) || 1, min = Number(range.min), max = Number(range.max)
    // React tracks inputs through the native setter, so the change must go through it to be seen.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(range, String(Math.max(min, Math.min(max, Number(range.value) + delta * step))))
    range.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
  for (let element: Element | null = target; element; element = element.parentElement) {
    if (element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) { element.scrollBy({ top: delta * 48 }); return }
  }
}

export function ConsoleControl({ enabled, planets, layout, sphereRef, canPull }: {
  enabled: boolean; planets: SystemPlanet[]; layout: SystemLayout; sphereRef: RefObject<ProjectSphere | null>; canPull: boolean
}) {
  const link = useConsole(state => state.link)
  const source = useConsole(state => state.source)
  const panel = useConsole(state => state.panel)
  // A short silence (stale) keeps the cursor and the open panel; unplugging, an error or the mouse taking over does not.
  const on = enabled && (link === 'live' || link === 'stale') && source === 'console'
  const cursor = useRef<HTMLDivElement>(null)
  const at = useRef<Point>({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
  const stick = useRef<Point>({ x: 0, y: 0 })
  const latest = useRef({ planets, layout, sphereRef, canPull, panel })
  latest.current = { planets, layout, sphereRef, canPull, panel }

  // Leaving the console (unplugged, or the mouse took over) gives the sidebars back and lets go of anything held.
  useEffect(() => { if (!on) closePanel() }, [on])

  useEffect(() => {
    if (!enabled) return
    const flick = new FlickDetector()
    let held: Element | null = null, pending: Element | null = null, lastSlider: number | null = null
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
        const spin = !active() && useSystemView.getState().phase === 'orbit'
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
        // Let go of whatever was held, even if the console just lost its place: a hold must never stay stuck.
        if (held) { press(held, 'pointerup'); held = null }
        else if (pending) { const target = under(at.current); if (target && pending.contains(target)) (pending as HTMLElement).click?.() }
        pending = null
        return
      }
      if (event.type === 'slider.value') {
        const previous = lastSlider
        lastSlider = event.value
        if (previous !== null && !active() && system()) systemViewFrame.wheel += sliderToWheel(event.value - previous)
        return
      }
      if (event.type === 'button.left.press') { consoleSpin.x = 0; consoleSpin.y = 0; togglePanel('left'); return }
      if (event.type === 'button.right.press') { consoleSpin.x = 0; consoleSpin.y = 0; togglePanel('right'); return }
      if (event.type === 'joystick.press') {
        if (active()) {
          const target = under(at.current)?.closest<HTMLElement | SVGElement>(TARGETS) ?? null
          if (!target) return
          // Hold to travel is a press-and-hold: it gets the press and the release as the page's own events.
          if (target.classList.contains('hold-travel')) { held = target; press(target, 'pointerdown') } else pending = target
        } else if (system() && useSystemView.getState().focus) {
          const travel = document.querySelector('.hold-travel')
          if (travel) { held = travel; press(travel, 'pointerdown') }
        }
        return
      }
      if (event.type === 'rotary.delta') {
        if (active()) turn(under(at.current), event.delta)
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
    return () => { stop(); unwatch(); consoleSpin.x = 0; consoleSpin.y = 0; if (held) press(held, 'pointerup') }
  }, [enabled])

  // The cursor: moves with the stick while a sidebar or a layer is up, and marks what it would press.
  useEffect(() => {
    if (!on) return
    let frame = 0, last = performance.now(), shown = '', marked: Element | null = null
    const place = (rect: DOMRect | undefined) => { if (rect) at.current = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const state = useConsole.getState().panel
      const layer = document.querySelector(LAYERS)
      const isActive = state !== 'none' || !!layer
      const el = cursor.current
      if (!el) return
      const key = isActive ? `${state}:${layer ? 1 : 0}` : ''
      if (isActive && key !== shown) {
        // It lands in the middle of what just opened, or of the sidebar it switched to.
        place(layer ? layer.getBoundingClientRect() : state === 'left' ? document.querySelector('.left-sidebar')?.getBoundingClientRect() : document.querySelector('.right-sidebar')?.getBoundingClientRect())
      }
      shown = key
      if (isActive) el.setAttribute('data-on', '')
      if (!isActive) { if (marked) { marked.removeAttribute('data-console-hover'); marked = null }; el.removeAttribute('data-on'); return }
      at.current = cursorStep(at.current, stick.current, dt, { width: window.innerWidth, height: window.innerHeight })
      el.style.transform = `translate(${at.current.x}px, ${at.current.y}px)`
      const next = under(at.current)?.closest(TARGETS) ?? null
      if (next !== marked) { marked?.removeAttribute('data-console-hover'); next?.setAttribute('data-console-hover', ''); marked = next }
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); marked?.removeAttribute('data-console-hover') }
  }, [on])

  return on ? <div ref={cursor} className="console-cursor" aria-hidden="true"><i /></div> : null
}
