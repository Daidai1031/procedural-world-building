// D-130: the console's USB serial stream, as the game reads it. Pure functions, so they can be tested without a device.
// The firmware (hardware/circuitpython/dent-console-v1/code_serial.py) sends one JSON object per line.

export interface ConsoleHello { type: 'hello'; device: string; protocol: number }
export interface ConsoleInputPacket {
  type: 'input'
  joystick: { x: number; y: number; pressed: boolean }
  rotary: { position: number; delta: number; pressed: boolean }
  buttons: { left_panel: boolean; right_panel: boolean }
  slider: { raw: number; normalized: number }
  status: { joystick_ok: boolean; rotary_ok: boolean }
}
export type ConsoleMessage = ConsoleHello | ConsoleInputPacket

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** One line of the stream, or null for anything else (REPL text, a cut-off line, an unknown type). */
export function parseLine(line: string): ConsoleMessage | null {
  const text = line.trim()
  if (!text.startsWith('{')) return null
  let data: unknown
  try { data = JSON.parse(text) } catch { return null }
  if (!isObject(data)) return null
  if (data.type === 'hello') return { type: 'hello', device: String(data.device ?? 'DENT Console'), protocol: isNumber(data.protocol) ? data.protocol : 0 }
  if (data.type !== 'input') return null
  const { joystick: j, rotary: r, buttons: b, slider: s, status: st } = data
  if (!isObject(j) || !isObject(r) || !isObject(b) || !isObject(s) || !isNumber(j.x) || !isNumber(j.y) || !isNumber(r.delta) || !isNumber(s.normalized)) return null
  return {
    type: 'input',
    joystick: { x: j.x, y: j.y, pressed: j.pressed === true },
    rotary: { position: isNumber(r.position) ? r.position : 0, delta: r.delta, pressed: r.pressed === true },
    // The first firmware called the buttons view and action (D-129 renamed them); a board not yet updated still says so.
    buttons: { left_panel: (b.left_panel ?? b.view) === true, right_panel: (b.right_panel ?? b.action) === true },
    slider: { raw: isNumber(s.raw) ? s.raw : 0, normalized: Math.max(0, Math.min(1, s.normalized)) },
    status: { joystick_ok: !isObject(st) || st.joystick_ok !== false, rotary_ok: !isObject(st) || st.rotary_ok !== false },
  }
}

/** Chops a byte stream into lines. A line may arrive in several pieces; a very long one without a newline is dropped. */
export class LineSplitter {
  private rest = ''
  constructor(private readonly limit = 4096) {}
  push(chunk: string): string[] {
    this.rest += chunk
    const lines = this.rest.split('\n')
    this.rest = lines.pop() ?? ''
    if (this.rest.length > this.limit) this.rest = ''
    return lines.map(line => line.replace(/\r$/, '')).filter(Boolean)
  }
  reset() { this.rest = '' }
}

export type ConsoleEvent =
  | { type: 'joystick.move'; x: number; y: number }
  | { type: 'joystick.press' | 'joystick.release' }
  | { type: 'rotary.delta'; delta: number }
  | { type: 'rotary.press' | 'rotary.release' }
  | { type: 'button.left.press' | 'button.left.release' | 'button.right.press' | 'button.right.release' }
  | { type: 'slider.value'; value: number }

export const JOYSTICK_CENTRE = 512
export const JOYSTICK_DEAD_ZONE = 0.12
export const SLIDER_DEAD_BAND = 0.01
export const STALE_MS = 1000

/** Raw 0..1023 around the centre to -1..1, nothing inside the dead zone, full deflection reached before the end stop. */
export function stickAxis(raw: number, centre = JOYSTICK_CENTRE, deadZone = JOYSTICK_DEAD_ZONE): number {
  const unit = Math.max(-1, Math.min(1, (raw - centre) / centre))
  const size = Math.abs(unit)
  if (size <= deadZone) return 0
  return Math.sign(unit) * Math.min(1, (size - deadZone) / (0.92 - deadZone))
}

type Held = { joystick: boolean; rotary: boolean; left: boolean; right: boolean }

/**
 * Turns packets into events. Edges only: a held button gives one press, not twenty. After `reset()` (every connect and
 * reconnect) the first rotary delta is dropped, a button already down is not a press, and the slider's first value
 * only sets the baseline (the game applies soft takeover from it).
 */
export class InputNormalizer {
  private fresh = true
  private held: Held = { joystick: false, rotary: false, left: false, right: false }
  private slider: number | null = null
  private stick = { x: 0, y: 0 }

  reset(): ConsoleEvent[] {
    const events: ConsoleEvent[] = []
    if (this.held.joystick) events.push({ type: 'joystick.release' })
    if (this.held.rotary) events.push({ type: 'rotary.release' })
    if (this.held.left) events.push({ type: 'button.left.release' })
    if (this.held.right) events.push({ type: 'button.right.release' })
    if (this.stick.x !== 0 || this.stick.y !== 0) events.push({ type: 'joystick.move', x: 0, y: 0 })
    this.fresh = true
    this.held = { joystick: false, rotary: false, left: false, right: false }
    this.slider = null
    this.stick = { x: 0, y: 0 }
    return events
  }

  feed(packet: ConsoleInputPacket): ConsoleEvent[] {
    const events: ConsoleEvent[] = []
    const x = stickAxis(packet.joystick.x), y = stickAxis(packet.joystick.y)
    if (x !== this.stick.x || y !== this.stick.y) { this.stick = { x, y }; events.push({ type: 'joystick.move', x, y }) }
    const edge = (now: boolean, key: keyof Held, press: ConsoleEvent, release: ConsoleEvent) => {
      if (now === this.held[key]) return
      this.held[key] = now
      events.push(now ? press : release)
    }
    if (this.fresh) {
      // Whatever is already down when the stream starts has to be let go before it counts.
      this.held = { joystick: packet.joystick.pressed, rotary: packet.rotary.pressed, left: packet.buttons.left_panel, right: packet.buttons.right_panel }
    } else {
      edge(packet.joystick.pressed, 'joystick', { type: 'joystick.press' }, { type: 'joystick.release' })
      edge(packet.rotary.pressed, 'rotary', { type: 'rotary.press' }, { type: 'rotary.release' })
      edge(packet.buttons.left_panel, 'left', { type: 'button.left.press' }, { type: 'button.left.release' })
      edge(packet.buttons.right_panel, 'right', { type: 'button.right.press' }, { type: 'button.right.release' })
      if (packet.rotary.delta !== 0) events.push({ type: 'rotary.delta', delta: packet.rotary.delta })
    }
    const value = packet.slider.normalized
    if (this.slider === null || Math.abs(value - this.slider) >= SLIDER_DEAD_BAND) {
      this.slider = value
      events.push({ type: 'slider.value', value })
    }
    this.fresh = false
    return events
  }
}

/** Whether an event is the player doing something, as opposed to the stick returning to rest or the slider reporting its baseline. */
export const isDeliberate = (event: ConsoleEvent) =>
  event.type === 'joystick.move' ? event.x !== 0 || event.y !== 0 : event.type !== 'slider.value' && !event.type.endsWith('.release')
