/**
 * D-128: the technical breakdown, the four sequences as one. A title page (the title and a plan of the four parts), then
 * B01 planet generation, B02 robots at work, B03 residents respond and B04 procedural results, one straight after
 * another on one clock, each opening on the last frame of the one before.
 */
export const titleBeats = {
  /** The title page is up this long before the first planet comes in, and fades as it does. */
  hold: 3.6, fade: 0.7,
  /** Its pieces come in one after another: the title, then the stem and rail, then the four cards. */
  title: 0.7, plan: 1.3, card: 0.35, cardGap: 0.28,
}

/** After B04: the picture fades to black, holds, and the next part's title ("Game Demo") comes up out of the dark. */
export const closeBeats = { fade: 0.9, black: 0.5, title: 0.9, hold: 2.4 }
export const closeSeconds = closeBeats.fade + closeBeats.black + closeBeats.title + closeBeats.hold

export interface PartInfo { id: 1 | 2 | 3 | 4; name: string; note: string }
export const partInfo: PartInfo[] = [
  { id: 1, name: 'Planet generation', note: 'one seed, five variables' },
  { id: 2, name: 'Robots at work', note: 'scan, choose, act' },
  { id: 3, name: 'Residents respond', note: 'comfort follows the world' },
  { id: 4, name: 'Procedural results', note: 'five crews, five worlds' },
]

/** The seconds each part runs; B02's depends on its run, so it is given. */
export interface Durations { b01: number; b02: number; b03: number; b04: number }

export interface Part extends PartInfo { start: number; end: number }

/** Where each part sits on the one clock, and its total length. */
export function layout(d: Durations) {
  let at = titleBeats.hold
  const parts: Part[] = partInfo.map((info, i) => {
    const length = [d.b01, d.b02, d.b03, d.b04][i]
    const part = { ...info, start: at, end: at + length }
    at += length
    return part
  })
  return { parts, duration: at + closeSeconds }
}

/** The part on show at `t` (the title page before the first), and how far through it, 0..1. */
export function partAt(parts: Part[], t: number) {
  const index = parts.findIndex(part => t < part.end)
  const i = index < 0 ? parts.length - 1 : index
  const part = parts[i]
  return { index: t < part.start ? -1 : i, part, progress: Math.max(0, Math.min(1, (t - part.start) / (part.end - part.start))) }
}

/** How black the frame is at `t` (0..1), and how much of the closing title shows (0..1), given when B04 ends. */
export function closing(end: number, t: number) {
  const k = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v) }
  const { fade, black, title } = closeBeats
  return { black: k((t - end) / fade), title: k((t - end - fade - black) / title) }
}

/** How much of the title page shows at `t`: 1 through its hold, fading over its last `fade`. */
export const titleAlpha = (t: number) => {
  const k = Math.max(0, Math.min(1, (titleBeats.hold - t) / titleBeats.fade))
  return k * k * (3 - 2 * k)
}
