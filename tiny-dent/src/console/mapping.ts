// D-130: how the console's inputs become game actions. Pure functions, so the feel can be tested without a device.

/** Which way the stick moves the cursor. Confirm on the board: flip a sign here if an axis runs backwards. */
export const AXIS_SIGN = { x: 1, y: 1 }
export const CURSOR_SPEED = 1000 // px per second at full deflection
export const CURSOR_CURVE = 1.8 // a gentle push moves slowly; precision near the middle
export const SPIN_SPEED = 1.5 // radians per second at full deflection when the Joystick turns the planet
export const LAND_HOLD_MS = 700 // a held Joystick push in orbit lands on the middle of the view
export const DOUBLE_PRESS_MS = 350 // two pushes this close together go out one level
export const SNAP_REPEAT_FIRST_MS = 450 // a stick held over keeps stepping: after this long, then every SNAP_REPEAT_MS
export const SNAP_REPEAT_MS = 220
export const SLIDER_TURN = Math.PI * 2 // one full slide of the Slide Pot turns the planet once round
export const WALK_HURRY_AT = 0.97 // the Joystick pushed this far over means hurry
export const FLICK_ON = 0.65 // deflection that counts as a flick
export const FLICK_OFF = 0.3 // deflection below which the stick is ready for the next flick
export const FLICK_CONE = Math.PI / 3 // a flick reaches worlds within 60 degrees of its direction
/** One full slide of the Slide Pot, in wheel ticks of the System view's zoom. Right is in (negative ticks); confirm in playtest. */
export const SLIDER_WHEEL_TICKS = 14

export type Hint = [keys: string, action: string]

/** The line of help shown while the console is in hand: what each control does right now. */
export function consoleHints(where: { panel: 'none' | 'left' | 'right'; layer: boolean; phase: string; focus: string | null; surface: boolean; canPull: boolean }): Hint[] {
  const panels: Hint[] = [['Button 1', 'crew panel'], ['Button 2', 'planet panel']]
  if (where.panel !== 'none') return [['Joystick', 'choose a control'], ['Push', 'press'], ['Rotary', 'change a value / scroll'], [where.panel === 'left' ? 'Button 1' : 'Button 2', 'close'], [where.panel === 'left' ? 'Button 2' : 'Button 1', 'switch panel'], ['Slider', 'work area / crew count']]
  if (where.layer) return [['Joystick', 'choose a control'], ['Push', 'press'], ['Rotary', 'change a value / scroll'], ['Button 2', 'close']]
  if (where.surface) return [['Joystick', 'walk (all the way: hurry)'], ['Push twice', 'back to orbit'], ...panels]
  if (where.phase === 'system') return [['Joystick', 'pick a world'], ['Rotary', 'next world'], ['Slider', 'zoom'],
    ...(where.focus ? [['Hold push', 'travel'] as Hint, ['Push twice', 'let go'] as Hint] : []), ...panels]
  if (where.phase === 'orbit') return [['Joystick', 'turn the planet'], ['Slider', 'turn it precisely'], ['Hold push', 'land'], ...(where.canPull ? [['Push twice', 'system view'] as Hint] : []), ...panels]
  return panels
}

export interface Point { x: number; y: number }
export interface Marked extends Point { seed: string }

/** Where the cursor goes in `dt` seconds, kept inside the window. */
export function cursorStep(at: Point, stick: Point, dt: number, bounds: { width: number; height: number }): Point {
  const move = (axis: number, sign: number) => Math.sign(axis) * Math.abs(axis) ** CURSOR_CURVE * CURSOR_SPEED * dt * sign
  return {
    x: Math.max(0, Math.min(bounds.width - 1, at.x + move(stick.x, AXIS_SIGN.x))),
    y: Math.max(0, Math.min(bounds.height - 1, at.y + move(stick.y, AXIS_SIGN.y))),
  }
}

/** Fires once per push past FLICK_ON, and again only after the stick has come back below FLICK_OFF. */
export class FlickDetector {
  private armed = true
  feed(stick: Point): Point | null {
    const size = Math.hypot(stick.x, stick.y)
    if (size < FLICK_OFF) { this.armed = true; return null }
    if (!this.armed || size < FLICK_ON) return null
    this.armed = false
    return { x: (stick.x * AXIS_SIGN.x) / size, y: (stick.y * AXIS_SIGN.y) / size }
  }
  reset() { this.armed = true }
}

/**
 * The world a flick in `direction` (a unit vector in screen space) lands on. From a focused world: the nearest one inside
 * the cone, with sideways drift counting against it. With nothing focused: the world nearest `centre`, whichever way.
 */
export function pickInDirection(current: string | null, worlds: Marked[], direction: Point, centre: Point, cone = FLICK_CONE): string | null {
  const from = worlds.find(world => world.seed === current)
  if (!from) {
    let best: Marked | null = null, bestGap = Infinity
    for (const world of worlds) { const gap = Math.hypot(world.x - centre.x, world.y - centre.y); if (gap < bestGap) { best = world; bestGap = gap } }
    return best?.seed ?? null
  }
  let best: string | null = null, bestScore = Infinity
  for (const world of worlds) {
    if (world.seed === from.seed) continue
    const dx = world.x - from.x, dy = world.y - from.y, gap = Math.hypot(dx, dy)
    if (gap < 1) continue
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * direction.x + dy * direction.y) / gap)))
    if (angle > cone) continue
    const score = gap * (1 + angle * 1.5)
    if (score < bestScore) { best = world.seed; bestScore = score }
  }
  return best
}

/**
 * Snapping: from the control the cursor is on, the nearest control in the direction of the push (a unit vector in screen
 * space), given each control's centre. A narrow cone first, then a wider one, so a column of controls with a little
 * sideways drift is still reached. With nothing selected yet, the first control.
 */
export function pickSnap(current: number | null, centres: Point[], direction: Point): number | null {
  if (centres.length === 0) return null
  if (current === null || current < 0 || current >= centres.length) return 0
  const marked = centres.map((centre, index) => ({ seed: String(index), ...centre }))
  for (const cone of [FLICK_CONE, Math.PI / 2 - 0.05]) {
    const pick = pickInDirection(String(current), marked, direction, centres[current], cone)
    if (pick !== null) return Number(pick)
  }
  return null
}

/** The next world in list order, wrapping round. With nothing focused a turn up starts at the first, a turn down at the last. */
export function stepFocus(order: string[], current: string | null, delta: number): string | null {
  if (order.length === 0 || delta === 0) return null
  const at = current ? order.indexOf(current) : -1
  if (at < 0) return delta > 0 ? order[0] : order[order.length - 1]
  return order[((at + Math.sign(delta)) % order.length + order.length) % order.length]
}

/** A slider movement as wheel ticks for the System zoom: moving right zooms in. */
export const sliderToWheel = (change: number) => -change * SLIDER_WHEEL_TICKS
