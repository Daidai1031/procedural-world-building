import { emitConsoleEvent, setLink, setRaw, setSource, setWarning, useConsole } from './consoleStore'
import { InputNormalizer, LineSplitter, STALE_MS, isDeliberate, parseLine, type ConsoleEvent } from './protocol'

// D-130: the Web Serial side. Chromium only, and only on HTTPS or localhost. The first grant needs a click; after that
// the page reopens the same port on load and when it is plugged in again.

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>
  close(): Promise<void>
  readable: ReadableStream<Uint8Array> | null
}
interface SerialLike {
  requestPort(): Promise<SerialPortLike>
  getPorts(): Promise<SerialPortLike[]>
  addEventListener(type: 'connect' | 'disconnect', listener: () => void): void
}
export const serialSupported = () => typeof navigator !== 'undefined' && 'serial' in navigator
const serial = (): SerialLike | null => serialSupported() ? (navigator as unknown as { serial: SerialLike }).serial : null

const BAUD = 115200
const normalizer = new InputNormalizer()
let port: SerialPortLike | null = null
let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
let session = 0
let lastDataAt = 0
let started = false

const deliver = (events: ConsoleEvent[]) => {
  for (const event of events) emitConsoleEvent(event)
  if (events.some(isDeliberate)) setSource('console')
}

/** Words for the failures a player can meet. Empty means the player simply closed the port picker. */
export function explainSerialError(error: unknown): string {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  if (/NotFoundError|No port selected/i.test(text)) return ''
  if (/Failed to open|busy|in use|NetworkError|access denied/i.test(text)) return 'The console port is in use. Close Thonny, Mu or the monitor page, then try again.'
  return `Console error: ${text}`
}

async function release() {
  const current = reader, opened = port
  reader = null; port = null
  if (current) { try { await current.cancel() } catch { /* already closed */ } try { current.releaseLock() } catch { /* released */ } }
  if (opened) { try { await opened.close() } catch { /* unplugged */ } }
}

async function read(opened: SerialPortLike, mine: number) {
  const decoder = new TextDecoder(), lines = new LineSplitter()
  deliver(normalizer.reset())
  lastDataAt = performance.now()
  try {
    reader = opened.readable?.getReader() ?? null
    while (reader && mine === session) {
      const { value, done } = await reader.read()
      if (done) break
      for (const line of lines.push(decoder.decode(value, { stream: true }))) {
        const message = parseLine(line)
        if (!message) continue
        lastDataAt = performance.now()
        const { link, device } = useConsole.getState()
        if (message.type === 'hello') { if (link !== 'live' || device !== message.device) setLink('live', '', message.device); continue }
        if (link !== 'live') setLink('live', '', device || 'DENT Console')
        // The board says when a module stops answering on the I2C bus; the player should hear it.
        setWarning([!message.status.joystick_ok && 'Joystick is not answering (I2C)', !message.status.rotary_ok && 'Rotary is not answering (I2C)'].filter(Boolean).join(' · '))
        const down = (on: boolean) => on ? 'DOWN' : 'up'
        setRaw(`joystick ${down(message.joystick.pressed)} · rotary ${down(message.rotary.pressed)} · button1 ${down(message.buttons.left_panel)} · button2 ${down(message.buttons.right_panel)}`)
        deliver(normalizer.feed(message))
      }
    }
    if (mine === session) setLink('idle')
  } catch (error) {
    // Unplugging ends the stream with an error; that is "not connected", not a fault.
    if (mine === session) setLink(/NetworkError|device has been lost/i.test(String(error)) ? 'idle' : 'error', explainSerialError(error))
  } finally {
    if (mine === session) { setWarning(''); deliver(normalizer.reset()); await release() }
  }
}

async function open(candidate: SerialPortLike) {
  const mine = ++session
  await release()
  setLink('connecting')
  try {
    await candidate.open({ baudRate: BAUD })
  } catch (error) {
    if (mine === session) setLink('error', explainSerialError(error))
    return
  }
  if (mine !== session) { try { await candidate.close() } catch { /* superseded */ } return }
  port = candidate
  setLink('waiting')
  void read(candidate, mine)
}

/** From a click: asks the player for a port the first time. */
export async function connectConsole() {
  const api = serial()
  if (!api) { setLink('unsupported'); return }
  let chosen: SerialPortLike
  try { chosen = await api.requestPort() } catch (error) { const note = explainSerialError(error); setLink(note ? 'error' : 'idle', note); return }
  await open(chosen)
}

export async function disconnectConsole() {
  session += 1
  deliver(normalizer.reset())
  await release()
  setLink('idle')
}

/** Once, on page load: reopen a port the player granted before, and follow plug and unplug. */
export async function startConsole() {
  if (started) return
  const api = serial()
  if (!api) { setLink('unsupported'); return }
  started = true
  const reopen = async () => {
    const { link } = useConsole.getState()
    if (link !== 'idle' && link !== 'error') return
    const [granted] = await api.getPorts()
    if (granted) await open(granted)
  }
  api.addEventListener('connect', () => { void reopen() })
  api.addEventListener('disconnect', () => { if (port) void disconnectConsole() })
  window.setInterval(() => {
    const { link } = useConsole.getState()
    const silent = performance.now() - lastDataAt > STALE_MS
    if (link === 'live' && silent) setLink('stale')
    else if (link === 'stale' && !silent) setLink('live')
  }, 250)
  // The mouse and keyboard stay live: the last device used decides which hints and cursor are shown.
  // Only a hand on the mouse counts: moving a sidebar out from under a resting pointer makes the browser fire a move
  // with no movement in it, and that must not hand the page back to the mouse.
  let travelled = 0, lastMove = 0
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return
    const now = performance.now()
    if (now - lastMove > 300) travelled = 0
    lastMove = now
    travelled += Math.hypot(event.movementX, event.movementY)
    if (travelled >= 6) setSource('mouse')
  }, { passive: true })
  window.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse') setSource('mouse') }, { passive: true })
  window.addEventListener('keydown', () => setSource('mouse'))
  await reopen()
}
