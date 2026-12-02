import { useEffect } from 'react'
import { describeLink, useConsole } from '../console/consoleStore'
import { connectConsole, disconnectConsole, startConsole } from '../console/serialLink'
import { Icon } from './kit/Icon'

// D-130: the top-bar console icon. It shows the connection, and which device was used last. It is not a mode switch:
// the mouse and keyboard always work.
export function ConsoleStatus() {
  const link = useConsole(state => state.link)
  const device = useConsole(state => state.device)
  const message = useConsole(state => state.message)
  const source = useConsole(state => state.source)
  const warning = useConsole(state => state.warning)
  useEffect(() => { void startConsole() }, [])
  const text = describeLink(link, message, device)
  const connected = link === 'live' || link === 'stale' || link === 'waiting'
  const action = link === 'unsupported' ? '' : connected ? ' · click to disconnect' : link === 'connecting' ? '' : ' · click to connect'
  const using = link === 'live' ? ` · using ${source === 'console' ? 'console' : 'mouse and keyboard'}` : ''
  return <>
    <button type="button" className="topbar-icon console-status" data-link={link} data-source={link === 'live' ? source : undefined} data-warning={warning ? '' : undefined}
      aria-label={text} title={text + using + (warning ? ` · ${warning}` : '') + action} aria-disabled={link === 'unsupported' || link === 'connecting' || undefined}
      onClick={() => { if (link === 'unsupported' || link === 'connecting') return; if (connected) void disconnectConsole(); else void connectConsole() }}>
      <Icon name="console" /><i className="console-dot" aria-hidden="true" />
    </button>
    <span className="sr-only" role="status" aria-live="polite">{text}</span>
  </>
}
