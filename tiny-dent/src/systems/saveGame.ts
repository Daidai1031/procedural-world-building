import type { Appearance } from '../content/contractor'
import type { RunState } from '../state/runState'
import type { PlanetRegistry } from '../state/planets'
import type { LogisticsState } from './logisticsState'
import type { PoacherLedger } from './poacherLedger'
import type { WorldEdits } from '../world/planet'

// A whole run in one file: the planets (frozen run state plus terrain edits), the trains and the world clock.
// Terrain edits are binary, the rest is JSON; the lot is gzipped, then cut into parts a database document can hold.
export interface SaveSummary { planets: number; residents: number; dug: number; capital: number; tick: number }
export interface SaveFile {
  v: 1
  name: string
  appearance: Appearance
  activeSeed: string
  homeSeed: string
  known: string[]
  tick: number
  logistics: LogisticsState
  /** D-113: absent in a save made before the Star Poacher. */
  poachers?: PoacherLedger
  planets: { seed: string; state: RunState; edits: WorldEdits | null }[]
}

const PART_CHARS = 700_000

type Blobbed = Omit<SaveFile, 'planets'> & { planets: { seed: string; state: RunState; edits: { excavated: number; chips: number; blob: number } | null }[]; blobs: number[] }

export function summarize(file: SaveFile): SaveSummary {
  const active = file.planets.find(p => p.seed === file.activeSeed)?.state
  return {
    planets: file.planets.length,
    residents: file.planets.reduce((sum, p) => sum + p.state.residents.length, 0),
    dug: file.planets.reduce((sum, p) => sum + p.state.pits.length, 0),
    capital: Math.round(active?.metrics.capital ?? 0),
    tick: file.tick,
  }
}

export function captureRun(registry: PlanetRegistry, store: { getState: () => RunState }, name: string, appearance: Appearance): SaveFile {
  const logistics = registry.logistics.getState()
  return {
    v: 1, name, appearance, activeSeed: store.getState().seed, homeSeed: registry.homeSeed, known: registry.reserved,
    tick: registry.clock.getState().tick, logistics, poachers: registry.poachers.getState(), planets: registry.exportPlanets(),
  }
}

function typed(buffer: Uint8Array, type: 'u32' | 'f32' | 'u8') {
  if (type === 'u8') return buffer
  const copy = buffer.slice().buffer
  return type === 'u32' ? new Uint32Array(copy) : new Float32Array(copy)
}
const bytes = (array: ArrayBufferView) => new Uint8Array(array.buffer, array.byteOffset, array.byteLength)

export function pack(file: SaveFile): Uint8Array {
  const blobs: Uint8Array[] = []
  const planets = file.planets.map(({ seed, state, edits }) => {
    if (!edits) return { seed, state, edits: null }
    const first = blobs.length
    const split = (pairs: number[], valueType: 'f32' | 'u8') => {
      const gaps = new Uint32Array(pairs.length / 2), values = valueType === 'f32' ? new Float32Array(pairs.length / 2) : new Uint8Array(pairs.length / 2)
      for (let i = 0; i < gaps.length; i += 1) { gaps[i] = pairs[i * 2]; values[i] = pairs[i * 2 + 1] }
      blobs.push(bytes(gaps), bytes(values))
    }
    split(edits.density, 'f32')
    split(edits.wear, 'u8')
    return { seed, state, edits: { excavated: edits.excavated, chips: edits.chips, blob: first } }
  })
  const head = new TextEncoder().encode(JSON.stringify({ ...file, planets, blobs: blobs.map(b => b.byteLength) } satisfies Blobbed))
  const out = new Uint8Array(4 + head.byteLength + blobs.reduce((sum, b) => sum + b.byteLength, 0))
  new DataView(out.buffer).setUint32(0, head.byteLength, true)
  out.set(head, 4)
  let at = 4 + head.byteLength
  for (const blob of blobs) { out.set(blob, at); at += blob.byteLength }
  return out
}

export function unpack(data: Uint8Array): SaveFile {
  const length = new DataView(data.buffer, data.byteOffset).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + length))) as Blobbed
  if (head.v !== 1) throw new Error('This save was made by a different version of the game.')
  let at = 4 + length
  const blobs = head.blobs.map(size => { const blob = data.subarray(at, at + size); at += size; return blob })
  const join = (gapBlob: Uint8Array, valueBlob: Uint8Array, valueType: 'f32' | 'u8') => {
    const gaps = typed(gapBlob, 'u32') as Uint32Array, values = typed(valueBlob, valueType)
    const pairs = new Array<number>(gaps.length * 2)
    for (let i = 0; i < gaps.length; i += 1) { pairs[i * 2] = gaps[i]; pairs[i * 2 + 1] = values[i] }
    return pairs
  }
  const { blobs: _unused, ...rest } = head
  return {
    ...rest,
    planets: head.planets.map(({ seed, state, edits }) => ({
      seed, state,
      edits: edits ? { excavated: edits.excavated, chips: edits.chips,
        density: join(blobs[edits.blob], blobs[edits.blob + 1], 'f32'), wear: join(blobs[edits.blob + 2], blobs[edits.blob + 3], 'u8') } : null,
    })),
  }
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const source = new Blob([data as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(source).arrayBuffer())
}

export function toBase64(data: Uint8Array) {
  let text = ''
  for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000))
  return btoa(text)
}
export function fromBase64(text: string) {
  const raw = atob(text)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i)
  return out
}

/** The save as text parts, each small enough for one document. */
export async function encodeSave(file: SaveFile): Promise<string[]> {
  const text = toBase64(await pipe(pack(file), new CompressionStream('gzip')))
  const parts: string[] = []
  for (let i = 0; i < text.length; i += PART_CHARS) parts.push(text.slice(i, i + PART_CHARS))
  return parts.length ? parts : ['']
}

export async function decodeSave(parts: string[]): Promise<SaveFile> {
  return unpack(await pipe(fromBase64(parts.join('')), new DecompressionStream('gzip')))
}
