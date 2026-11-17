import { call, cloudConfigured, worldKey, write, type Fields } from './cloudSave'

// D-107: whether a player is in their world, and where. One small record per player, `presence/{key}`, written only by
// that player and only while they are playing. It is not part of the gzipped save, so a visitor can read it without
// being able to touch the world.
export interface Presence { at: number; place: 'orbit' | 'planet'; planet: string; sitting: boolean }
export type PresenceWhere = Pick<Presence, 'place' | 'planet' | 'sitting'>

/** The heartbeat is sent this often; a record older than `staleAfterMs` means the player has gone. */
export const heartbeatMs = 15_000
export const staleAfterMs = 45_000

export const isHere = (presence: Presence | null, now: number) => !!presence && presence.at > 0 && now - presence.at < staleAfterMs

function ago(ms: number) {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'moments ago'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours} h ago` : `${Math.floor(hours / 24)} d ago`
}

/** SOC-01/02: "Here now · on Cap Cairn · sitting", or when they were last seen. */
export function describePresence(presence: Presence | null, now: number) {
  if (!presence || presence.at <= 0) return { here: false, text: 'Not in their world right now' }
  if (!isHere(presence, now)) return { here: false, text: `Away · last seen ${ago(now - presence.at)}` }
  const where = presence.place === 'planet' ? `on ${presence.planet || 'a planet'}${presence.sitting ? ' · sitting' : ''}` : 'in orbit'
  return { here: true, text: `Here now · ${where}` }
}

const fieldsOf = (name: string, where: PresenceWhere, at: number): Fields => ({
  name: { stringValue: name.trim() },
  at: { timestampValue: new Date(at).toISOString() },
  place: { stringValue: where.place },
  planet: { stringValue: where.planet.slice(0, 40) },
  sitting: { booleanValue: where.sitting },
})

export const sendPresence = (name: string, where: PresenceWhere) =>
  write(`presence/${worldKey(name)}`, fieldsOf(name, where, Date.now()))

/** Marks the player as gone. A record cannot be deleted by the rules, so it is stamped with the epoch. */
export const clearPresence = (name: string) =>
  write(`presence/${worldKey(name)}`, fieldsOf(name, { place: 'orbit', planet: '', sitting: false }, 0), true)

export async function readPresence(name: string): Promise<Presence | null> {
  if (!cloudConfigured) return null
  const doc = await call(`presence/${worldKey(name)}`)
  if (!doc?.fields) return null
  const place = doc.fields.place?.stringValue === 'planet' ? 'planet' : 'orbit'
  return { at: Date.parse(doc.fields.at?.timestampValue ?? '') || 0, place, planet: doc.fields.planet?.stringValue ?? '', sitting: !!doc.fields.sitting?.booleanValue }
}
