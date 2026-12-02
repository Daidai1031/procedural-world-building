import { create } from 'zustand'
import type { ConsoleEvent } from './protocol'

// D-130: where the console stands. `link` is the connection as the top bar shows it; `source` is the device used last.
export type ConsoleLink = 'unsupported' | 'idle' | 'connecting' | 'waiting' | 'live' | 'stale' | 'error'
export type InputSource = 'mouse' | 'console'

interface ConsoleState {
  link: ConsoleLink
  device: string
  message: string
  source: InputSource
}

export const useConsole = create<ConsoleState>()(() => ({ link: 'idle', device: '', message: '', source: 'mouse' }))

export const setLink = (link: ConsoleLink, message = '', device?: string) =>
  useConsole.setState(state => ({ link, message, device: device ?? (link === 'live' || link === 'stale' || link === 'waiting' ? state.device : '') }))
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
