import { create } from 'zustand'
import type { ConsoleEvent } from './protocol'

// D-130: where the console stands. `link` is the connection as the top bar shows it; `source` is the device used last.
export type ConsoleLink = 'unsupported' | 'idle' | 'connecting' | 'waiting' | 'live' | 'stale' | 'error'
export type InputSource = 'mouse' | 'console'
// D-129: which sidebar the console has open. None means the world has the Joystick.
export type ConsolePanel = 'none' | 'left' | 'right'

interface ConsoleState {
  link: ConsoleLink
  device: string
  message: string
  source: InputSource
  panel: ConsolePanel
  warning: string
}

export const useConsole = create<ConsoleState>()(() => ({ link: 'idle', device: '', message: '', source: 'mouse', panel: 'none', warning: '' }))

export const setLink = (link: ConsoleLink, message = '', device?: string) =>
  useConsole.setState(state => ({ link, message, device: device ?? (link === 'live' || link === 'stale' || link === 'waiting' ? state.device : '') }))
/** Button 1 and 2: open that sidebar, close it if it is the open one, or switch to it from the other. */
export const togglePanel = (side: 'left' | 'right') => useConsole.setState(state => ({ panel: state.panel === side ? 'none' : side }))
export const closePanel = () => useConsole.setState({ panel: 'none' })
/** The stick as the orbit camera reads it each frame: set while the world has the Joystick, zero otherwise. */
export const consoleSpin = { x: 0, y: 0, slide: 0 } // slide: Slide Pot travel not yet turned into view, 1 = the whole slider
/** The stick as the walking Drifter reads it each frame: x right, z forward, both -1..1. Zero while anything else has the stick. */
export const consoleWalk = { x: 0, z: 0 }
export const setWarning = (warning: string) => { if (useConsole.getState().warning !== warning) useConsole.setState({ warning }) }
export const setSource = (source: InputSource) => { if (useConsole.getState().source !== source) useConsole.setState({ source }) }

// The game's own handlers subscribe here; they call the same actions as the mouse does.
type Listener = (event: ConsoleEvent) => void
const listeners = new Set<Listener>()
export const onConsoleEvent = (listener: Listener) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const emitConsoleEvent = (event: ConsoleEvent) => { listeners.forEach(listener => listener(event)) }

/** What the top bar says, in plain words. */
export function describeLink(link: ConsoleLink, message: string, device: string): string {
  switch (link) {
    case 'unsupported': return 'The console needs Chrome or Edge'
    case 'idle': return 'Connect the console'
    case 'connecting': return 'Connecting to the console…'
    case 'waiting': return 'Console port open, waiting for data'
    case 'live': return `${device || 'Console'} connected`
    case 'stale': return 'Console port open, but no data'
    case 'error': return message || 'Console error'
  }
}
