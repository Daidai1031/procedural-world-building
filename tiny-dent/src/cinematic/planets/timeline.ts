/**
 * D-127: the B04 sequence, five planets and five ways of working them. The planets are Cinematic Mode's own episodes (a real
 * planet found by material, shape and size, and an Autopilot crew), run for `span` ticks each. They stand on a ring, seen as
 * one row like a planet picker: the one whose run is played is in the middle, big; the next two are to its right and the
 * two before it to its left, smaller and faded. When the turn passes on, the row slides one place left, and the planet
 * that leaves at the left comes in again at the right. At the end all five stand in a plain row as the runs left them.
 *
 * The first is the home planet, so the sequence can open where B03 ends: the planet close, then pulling back as the ring appears.
 */
export const order = ['rock-miners', 'plastic-balanced', 'metal-levelers', 'fur-gardeners', 'ice-riggers'] as const
export type PlanetId = typeof order[number]

/**
 * The ice episode's own planet is an apple, which looks like a second sphere beside the home planet, and no tetrahedron would
 * show among the five. The sequence takes the same crew on an ice tetrahedron instead (found by planetFinder: ice, tetra, large).
 * The episode itself, and the shots that film it, are left as they are.
 */
export const planetOverrides: Partial<Record<PlanetId, { seed: string; wish: { surface: string; shape: string; size: string } }>> = {
  'ice-riggers': { seed: 'film/signal-25', wish: { surface: 'ice', shape: 'tetra', size: 'large' } },
}
export const count = order.length

/** How much of each run is shown: 9000 ticks, five game minutes, where most of the change has happened. */
export const span = 9000
export const beats = { open: 1.2, play: 6, glide: 0.8, exit: 1.4 }
/** The planet that opens the sequence starts this many times its size, as B03 leaves it, and pulls back to its place. */
export const openZoom = 2.4
/** When planet `i`'s run starts playing: one after another with no wait between, the ring turning across each join. */
export const playStart = (i: number) => i * beats.play
export const duration = count * beats.play + beats.exit

/** Where a planet's slot is: centre in percent of the frame's width and height, size as a multiple of its base size, how faded (0..1), and how visible (0..1). */
export interface Slot { x: number; y: number; scale: number; dim: number; alpha: number }

/** The row on the ring, spaced this far apart (percent of the frame's width). */
const gap = 21
const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }
const smoother = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (k * (k * 6 - 15) + 10) }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const bySize = (reach: number) => reach <= 1 ? lerp(1.08, 0.56, reach) : lerp(0.56, 0.4, Math.min(1, reach - 1))

/** A place on the ring, `p` steps from the middle (negative to the left): the slot there. Beyond two and a half it wraps round. */
export function ringSlot(p: number): Slot {
  const reach = Math.abs(p)
  return { x: 50 + p * gap, y: 44, scale: bySize(reach), dim: smooth(reach), alpha: 1 - smooth((reach - 2) / 0.5) }
}

/** Where planet `j` is when the ring is turned to `at` (a planet number, between two while it turns): its steps from the middle, wrapped to [-2.5, 2.5). */
export const stepsFrom = (j: number, at: number) => ((((j - at + 2.5) % count) + count) % count) - 2.5

/** The ring turned to `at`. */
export const ringAt = (at: number): Slot[] => order.map((_, j) => ringSlot(stepsFrom(j, at)))

export type Stage = 'open' | 'play' | 'glide' | 'outro'
export interface Frame {
  stage: Stage
  /** The planet in the middle (or nearest it while the ring turns), or null once the row is laid out. */
  featured: number | null
  /** Each planet's slot now. */
  slots: Slot[]
  /** The tick each planet's run is at: its start before its turn, its end after. */
  ticks: number[]
  /** Ticks of the run played per second of video. */
  speed: number
  /** Seconds into the sequence. */
  t: number
}

/** Where the ring is turned to at time t: planet i's run is in the middle for its stretch, and it turns across each boundary, never resting. */
function ringTurn(t: number) {
  const g = beats.glide
  for (let i = 1; i < count; i++) {
    const at = i * beats.play
    if (Math.abs(t - at) < g / 2) return { at: i - 1 + smoother((t - (at - g / 2)) / g), turning: true }
  }
  return { at: Math.min(count - 1, Math.floor((t + g / 2) / beats.play)), turning: false }
}

export function frameAt(t: number): Frame {
  t = Math.max(0, Math.min(duration, t))
  const speed = span / beats.play
  const running = t < count * beats.play
  const run = Math.min(count - 1, Math.floor(t / beats.play))
  const ticks = order.map((_, i) => !running || i < run ? span : i === run ? Math.round((t - run * beats.play) / beats.play * span) : 0)
  if (!running) {
    // The last run is over: the whole ring, as it stands, fades away.
    const out = smoother((t - count * beats.play) / beats.exit)
    const slots = ringAt(count - 1).map(sl => ({ ...sl, alpha: sl.alpha * (1 - out) }))
    return { stage: 'outro', featured: null, slots, ticks, speed, t }
  }
  const { at, turning } = ringTurn(t)
  let slots = ringAt(at)
  if (t < beats.open) {
    // As B03 leaves the planet: the first planet big, pulling back to its place while the others come in round it.
    const k = smoother(t / beats.open)
    slots = slots.map((sl, i) => i === 0 ? { ...sl, scale: sl.scale * lerp(openZoom, 1, k) } : { ...sl, alpha: sl.alpha * smooth((t / beats.open - 0.3) / 0.7) })
  }
  return { stage: t < beats.open ? 'open' : turning ? 'glide' : 'play', featured: Math.round(at), slots, ticks, speed, t }
}
