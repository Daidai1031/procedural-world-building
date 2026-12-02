import test from 'node:test'
import assert from 'node:assert/strict'
import { InputNormalizer, LineSplitter, isDeliberate, parseLine, stickAxis, type ConsoleInputPacket } from '../src/console/protocol'
import { describeLink } from '../src/console/consoleStore'
import { explainSerialError } from '../src/console/serialLink'

const packet = (patch: Partial<{ x: number; y: number; joy: boolean; delta: number; rot: boolean; left: boolean; right: boolean; slider: number }> = {}): ConsoleInputPacket => ({
  type: 'input',
  joystick: { x: patch.x ?? 512, y: patch.y ?? 512, pressed: patch.joy ?? false },
  rotary: { position: 0, delta: patch.delta ?? 0, pressed: patch.rot ?? false },
  buttons: { left_panel: patch.left ?? false, right_panel: patch.right ?? false },
  slider: { raw: 0, normalized: patch.slider ?? 0.5 },
  status: { joystick_ok: true, rotary_ok: true },
})
const types = (events: { type: string }[]) => events.map(event => event.type)

// CON-T1: the firmware's lines parse; anything else (REPL text, half lines, other types) is ignored, never thrown.
test('parseLine reads hello and input and ignores the rest', () => {
  assert.deepEqual(parseLine('{"type": "hello", "device": "DENT Console V1.1", "protocol": 1, "send_interval_ms": 50}'), { type: 'hello', device: 'DENT Console V1.1', protocol: 1 })
  const line = JSON.stringify({ type: 'input', t_ms: 1, joystick: { x: 509, y: 516, pressed: false }, rotary: { position: 3, delta: -1, pressed: true },
    buttons: { left_panel: true, right_panel: false }, slider: { raw: 100, normalized: 1.4 }, status: { joystick_ok: true, rotary_ok: false } })
  const parsed = parseLine(line) as ConsoleInputPacket
  assert.equal(parsed.rotary.delta, -1)
  assert.equal(parsed.buttons.left_panel, true)
  assert.equal(parsed.slider.normalized, 1)
  assert.equal(parsed.status.rotary_ok, false)
  const old = parseLine(JSON.stringify({ type: 'input', joystick: { x: 512, y: 512, pressed: false }, rotary: { position: 0, delta: 0, pressed: false }, buttons: { view: true, action: false }, slider: { raw: 0, normalized: 0.5 } })) as ConsoleInputPacket
  assert.deepEqual(old.buttons, { left_panel: true, right_panel: false }, 'firmware that still says view / action')
  for (const bad of ['', 'Traceback (most recent call last):', '{"type": "input"', '{"type": "other"}', '{"type": "input", "joystick": {}}', '[1]']) assert.equal(parseLine(bad), null, bad)
})

test('LineSplitter joins pieces, strips CR and drops a runaway line', () => {
  const lines = new LineSplitter(20)
  assert.deepEqual(lines.push('{"a":'), [])
  assert.deepEqual(lines.push('1}\r\n{"b":2}\n{"c"'), ['{"a":1}', '{"b":2}'])
  assert.deepEqual(lines.push(':3}\n'), ['{"c":3}'])
  assert.deepEqual(lines.push('x'.repeat(40)), [])
  assert.deepEqual(lines.push('\nok\n'), ['ok'])
})

// CON-T2: rest is exactly zero, deflection is symmetric and full before the end stop.
test('stickAxis has a dead zone and reaches full deflection', () => {
  assert.equal(stickAxis(509), 0)
  assert.equal(stickAxis(516), 0)
  assert.equal(stickAxis(512 + 60), 0)
  assert.equal(stickAxis(1023), 1)
  assert.equal(stickAxis(0), -1)
  assert.ok(stickAxis(800) > 0 && stickAxis(800) < 1)
  assert.equal(stickAxis(512 + 200), -stickAxis(512 - 200))
})

// CON-T3: a held button is one press and one release, not one event per packet.
test('InputNormalizer gives edges and rotary deltas', () => {
  const input = new InputNormalizer()
  input.feed(packet())
  assert.deepEqual(types(input.feed(packet({ left: true }))), ['button.left.press'])
  assert.deepEqual(types(input.feed(packet({ left: true }))), [])
  assert.deepEqual(types(input.feed(packet({ left: false }))), ['button.left.release'])
  assert.deepEqual(types(input.feed(packet({ joy: true, delta: 2 }))), ['joystick.press', 'rotary.delta'])
  assert.deepEqual(types(input.feed(packet({ joy: true, rot: true }))), ['rotary.press'])
  assert.deepEqual(input.feed(packet({ x: 1023, joy: true, rot: true })), [{ type: 'joystick.move', x: 1, y: 0 }])
})

// CON-T4: D-130 reconnect rules: the first rotary delta is dropped, a button already down is not a press, held buttons are released.
test('InputNormalizer starts clean after a reconnect', () => {
  const input = new InputNormalizer()
  const first = input.feed(packet({ delta: 40, left: true, joy: true, slider: 0.8 }))
  assert.deepEqual(types(first), ['slider.value'])
  assert.deepEqual(types(input.feed(packet({ left: true, joy: true, slider: 0.8 }))), [])
  assert.deepEqual(types(input.feed(packet({ left: false, joy: true, slider: 0.8 }))), ['button.left.release'])
  assert.deepEqual(types(input.feed(packet({ left: true, right: true, joy: true, x: 1023, slider: 0.8 }))), ['joystick.move', 'button.left.press', 'button.right.press'])
  assert.deepEqual(types(input.reset()), ['joystick.release', 'button.left.release', 'button.right.release', 'joystick.move'])
  assert.deepEqual(input.reset(), [])
  assert.deepEqual(types(input.feed(packet({ delta: 7 }))), ['slider.value'])
})

test('slider noise inside the dead band is not reported', () => {
  const input = new InputNormalizer()
  input.feed(packet({ slider: 0.5 }))
  assert.deepEqual(input.feed(packet({ slider: 0.505 })), [])
  assert.deepEqual(input.feed(packet({ slider: 0.52 })), [{ type: 'slider.value', value: 0.52 }])
})

test('only deliberate events hand control to the console', () => {
  assert.equal(isDeliberate({ type: 'joystick.move', x: 0, y: 0 }), false)
  assert.equal(isDeliberate({ type: 'joystick.move', x: 0.5, y: 0 }), true)
  assert.equal(isDeliberate({ type: 'slider.value', value: 0.5 }), false)
  assert.equal(isDeliberate({ type: 'button.left.release' }), false)
  assert.equal(isDeliberate({ type: 'rotary.delta', delta: 1 }), true)
})

test('the top bar words and serial failures read plainly', () => {
  assert.equal(describeLink('live', '', 'DENT Console V1.1'), 'DENT Console V1.1 connected')
  assert.match(describeLink('unsupported', '', ''), /Chrome or Edge/)
  assert.equal(describeLink('error', 'x', ''), 'x')
  assert.equal(explainSerialError(new DOMException('No port selected by the user.', 'NotFoundError')), '')
  assert.match(explainSerialError(new DOMException('Failed to open serial port.', 'NetworkError')), /Thonny/)
  assert.match(explainSerialError(new Error('boom')), /boom/)
})
