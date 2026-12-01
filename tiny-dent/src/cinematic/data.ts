import type { CinematicProject, Episode, Shot } from './model'

export interface CinematicData {
  project: CinematicProject
  episodes: Episode[]
  shots: Shot[]
  theatre: unknown | null
}

const backupKey = 'tiny-dent-cinematic-backup'
const endpoint = `${import.meta.env.BASE_URL}__cinematic/`

// Dev reads the files through the save endpoint, so writing them does not reload the page; a build bundles them
// (data.bundled.ts is only imported there, so dev never adds the JSON to its module graph).
export async function loadData(): Promise<CinematicData> {
  if (import.meta.env.DEV) {
    const response = await fetch(`${endpoint}load`)
    if (!response.ok) throw new Error(`Could not read cinematic/data (${response.status})`)
    return response.json()
  }
  return (await import('./data.bundled')).bundledData()
}

export const canSaveFiles = import.meta.env.DEV

/** Writes the files in dev and keeps a copy in localStorage either way. Returns what happened, for the toolbar. */
export async function saveData(data: CinematicData): Promise<string> {
  try { localStorage.setItem(backupKey, JSON.stringify({ at: new Date().toISOString(), data })) } catch { /* full or blocked */ }
  if (!canSaveFiles) return 'Saved in this browser only (files are written from the dev server)'
  const response = await fetch(`${endpoint}save`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
  if (!response.ok) return `Save failed: ${await response.text()}`
  return `Saved ${data.shots.length} shots to cinematic/data`
}

export function readBackup(): { at: string; data: CinematicData } | null {
  try { return JSON.parse(localStorage.getItem(backupKey) ?? 'null') } catch { return null }
}
