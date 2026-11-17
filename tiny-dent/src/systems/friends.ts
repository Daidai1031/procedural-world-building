import { call, cloudConfigured, worldKey, write } from './cloudSave'

// D-107, SOC-04: a friend list is one small record per player, `friends/{key}`, holding the names of the worlds they
// follow. It is not part of the save. There are no accounts yet (roadmap P2), so a friend is a name that already has a
// saved world, and adding one needs no reply from them.
export const maxFriends = 20

export type AddResult = { ok: true; friends: string[] } | { ok: false; reason: string }

/** Adds `name` to the list, or says why not. Names are compared the way world keys are, so case does not matter. */
export function addFriend(friends: string[], name: string, own: string): AddResult {
  const clean = name.trim()
  if (!clean) return { ok: false, reason: 'Type the name of a friend.' }
  if (clean.length > 24) return { ok: false, reason: 'Names are at most 24 letters.' }
  const key = worldKey(clean)
  if (key === worldKey(own)) return { ok: false, reason: 'That is you.' }
  if (friends.some(friend => worldKey(friend) === key)) return { ok: false, reason: `${clean} is already a friend.` }
  if (friends.length >= maxFriends) return { ok: false, reason: `A friend list holds ${maxFriends} names.` }
  return { ok: true, friends: [...friends, clean] }
}

export const removeFriend = (friends: string[], name: string) => friends.filter(friend => worldKey(friend) !== worldKey(name))

/** Reads a stored list, ignoring anything that is not a short name. */
export function parseFriends(text: string | undefined): string[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]')
    if (!Array.isArray(value)) return []
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0 && item.length <= 24).slice(0, maxFriends)
  } catch { return [] }
}

export async function loadFriends(own: string): Promise<string[]> {
  if (!cloudConfigured || !own.trim()) return []
  const doc = await call(`friends/${worldKey(own)}`)
  return parseFriends(doc?.fields?.names?.stringValue)
}

export const saveFriends = (own: string, friends: string[]) => write(`friends/${worldKey(own)}`, {
  name: { stringValue: own.trim() }, names: { stringValue: JSON.stringify(friends) },
})
