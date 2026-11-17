import { useEffect, useRef, useState } from 'react'
import { clearPresence, describePresence, heartbeatMs, readPresence, sendPresence, type Presence, type PresenceWhere } from '../systems/presence'

// Own presence: a heartbeat while this player is in their own world, sent at once when the place changes (`placeKey`),
// and cleared when they leave. A visitor never sends one for the world they are looking at.
export function usePublishPresence(name: string, enabled: boolean, where: () => PresenceWhere, placeKey: string) {
  const latest = useRef(where)
  latest.current = where
  useEffect(() => {
    if (!enabled) return
    const send = () => { sendPresence(name, latest.current()).catch(() => { /* a missed beat only makes them look away */ }) }
    send()
    const timer = window.setInterval(send, heartbeatMs)
    return () => window.clearInterval(timer)
  }, [name, enabled, placeKey])
  useEffect(() => {
    if (!enabled) return
    const leave = () => { clearPresence(name).catch(() => { /* the record goes stale on its own */ }) }
    window.addEventListener('pagehide', leave)
    return () => { window.removeEventListener('pagehide', leave); leave() }
  }, [name, enabled])
}

// SOC-01/02: a visitor sees whether the owner is home and where, refreshed every few seconds.
export function OwnerPresence({ owner }: { owner: string }) {
  const [presence, setPresence] = useState<Presence | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let alive = true
    const poll = () => readPresence(owner).then(next => { if (alive) { setPresence(next); setNow(Date.now()) } }, () => { /* keep the last reading */ })
    poll()
    const timer = window.setInterval(poll, 6000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [owner])
  const { here, text } = describePresence(presence, now)
  return <p className="owner-presence" data-here={here} role="status" aria-live="polite"><i aria-hidden="true" />{owner} · {text}</p>
}
