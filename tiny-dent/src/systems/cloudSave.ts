import type { Appearance } from '../content/contractor'
import { decodeSave, encodeSave, summarize, type SaveFile, type SaveSummary } from './saveGame'

// Worlds live in Firestore, reached over its REST interface so the game needs no extra library.
//   games/{key}          the card: who, when, a few numbers, and how many parts the world has
//   games/{key}/parts/pN one slice of the compressed world
// The name is the key. Anyone who types the same name reaches the same world (see firestore.rules).
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
const project = env.VITE_FIREBASE_PROJECT_ID, apiKey = env.VITE_FIREBASE_API_KEY
export const cloudConfigured = Boolean(project && apiKey)

export interface WorldCard { key: string; name: string; appearance: Appearance | null; updatedAt: number; summary: SaveSummary; rev: string }

export const worldKey = (name: string) => [...name.trim().toLowerCase().normalize('NFKC')]
  .map(char => /[a-z0-9-]/.test(char) ? char : `_${char.codePointAt(0)!.toString(16)}_`).join('')

const base = () => `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`
export type Fields = Record<string, { stringValue?: string; integerValue?: string; booleanValue?: boolean; timestampValue?: string; mapValue?: { fields: Fields } }>

export async function call(path: string, init?: RequestInit) {
  if (!cloudConfigured) throw new Error('Cloud saving is not configured for this build.')
  const separator = path.includes('?') ? '&' : '?'
  const response = await fetch(`${base()}/${path}${separator}key=${apiKey}`, init)
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`The world server answered ${response.status}.`)
  return response.json() as Promise<{ fields?: Fields; documents?: { name: string; fields?: Fields }[] }>
}
export const write = (path: string, fields: Fields, keepalive = false) => call(path, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }), keepalive })

function card(name: string, fields: Fields = {}): WorldCard {
  const num = (key: string) => Number(fields.summary?.mapValue?.fields[key]?.integerValue ?? 0)
  let appearance: Appearance | null = null
  try { appearance = JSON.parse(fields.appearance?.stringValue ?? 'null') } catch { /* an unreadable card still lists */ }
  return {
    key: name.split('/').pop()!, name: fields.name?.stringValue ?? 'Unnamed', appearance,
    updatedAt: Date.parse(fields.updatedAt?.timestampValue ?? '') || 0, rev: fields.rev?.stringValue ?? '',
    summary: { planets: num('planets'), residents: num('residents'), dug: num('dug'), capital: num('capital'), tick: num('tick') },
  }
}

export async function findWorld(name: string): Promise<WorldCard | null> {
  const key = worldKey(name)
  const doc = await call(`games/${key}`) as { name?: string; fields?: Fields } | null
  return doc ? card(key, doc.fields) : null
}

export async function listWorlds(limit = 60): Promise<WorldCard[]> {
  const result = await call(`games?pageSize=${limit}&orderBy=updatedAt%20desc`)
  return (result?.documents ?? []).map(doc => card(doc.name, doc.fields))
}

export async function saveWorld(file: SaveFile) {
  const key = worldKey(file.name)
  const parts = await encodeSave(file)
  const rev = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  // Parts first and the card last, so a reader never finds a card whose parts are not all there yet.
  for (let i = 0; i < parts.length; i += 1) await write(`games/${key}/parts/p${i}`, { rev: { stringValue: rev }, data: { stringValue: parts[i] } })
  const summary = summarize(file)
  await write(`games/${key}`, {
    name: { stringValue: file.name.trim() }, rev: { stringValue: rev }, parts: { integerValue: String(parts.length) },
    updatedAt: { timestampValue: new Date().toISOString() }, appearance: { stringValue: JSON.stringify(file.appearance) },
    summary: { mapValue: { fields: Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, { integerValue: String(v) }])) } },
  })
}

export async function loadWorld(name: string): Promise<SaveFile> {
  const key = worldKey(name)
  const head = await call(`games/${key}`)
  if (!head?.fields) throw new Error('That world no longer exists.')
  const count = Number(head.fields.parts?.integerValue ?? 0), rev = head.fields.rev?.stringValue
  const parts = await Promise.all(Array.from({ length: count }, async (_, i) => {
    const doc = await call(`games/${key}/parts/p${i}`)
    if (!doc?.fields || doc.fields.rev?.stringValue !== rev) throw new Error('That world was being saved. Try again in a moment.')
    return doc.fields.data?.stringValue ?? ''
  }))
  return decodeSave(parts)
}
