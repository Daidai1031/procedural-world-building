import type { PassportEntry, Resident, RunState } from '../state/runState'
import { speciesHabitat } from '../content/species'
import { materials } from '../content/materials'
import { surfaces } from '../content/surfaces'
import { vegetation } from '../content/vegetation'
import { isAquatic } from './water'
import { fitOn, surfaceUnder } from './habitat'
import { neighbourCount, siteTerms } from './migration'
import type { Terms } from './moods'
import { formatClock } from './history'

// D-099: why a resident is as satisfied as it is, and what it has been through, in words, for its card. Every reason is
// one of the five terms of its score (D-071, D-096): `points` of `of` are earned, so a missing point is one lost.

export interface Reason {
  tone: 'up' | 'mid' | 'down'
  /** Points earned of `of` (the term's weight, in percent). */
  points: number
  of: number
  label: string
  text: string
}

type Site = Pick<RunState, 'seed' | 'habitat' | 'patches' | 'structures'>

const labels: Record<keyof Terms, string> = { fit: 'Ground', stable: 'Home', quiet: 'Quiet', company: 'Company', plants: 'Plants' }
const toneOf = (term: number): Reason['tone'] => term >= 0.67 ? 'up' : term <= 0.34 ? 'down' : 'mid'
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// What the home standing means, in each clay species' own terms.
const home: Partial<Record<Resident['species'], { up: string; down: string }>> = {
  facet: { up: 'Its hole is safe.', down: 'Its hole was dug away or buried.' },
  sentinel: { up: 'Its patrol route is unbroken.', down: 'Its patrol route is broken.' },
  moss: { up: 'Its patch of fur is whole.', down: 'Its patch is shorn bald or buried.' },
  cairn: { up: 'Its spot is whole.', down: 'Its spot was dug away or buried.' },
  crystal: { up: 'Its spot is whole.', down: 'Its spot was dug away or buried.' },
}

/** The terms that carry weight for a species, each with its points and a sentence on what happened. Largest weight first. */
export function satisfactionReasons(state: Site, resident: Resident, others: readonly Resident[]): Reason[] {
  const { weights, solitary, plantKinds } = speciesHabitat[resident.species]
  if (!resident.home) return [{ tone: 'down', points: 0, of: 100, label: 'Home', text: 'It has no home at the moment, so nothing is counted in its favour.' }]
  const t = siteTerms(state, resident, others)
  const text: Record<keyof Terms, string> = {
    fit: isAquatic(resident.species)
      ? `The water over its territory suits it ${Math.round(t.fit * 100)}%.`
      : t.fit >= 0.99 ? `It stands on its own ground, ${surfaces[surfaceUnder(state, resident.home)].name.toLowerCase()}.`
        : `It stands on ${surfaces[surfaceUnder(state, resident.home)].name.toLowerCase()}, which suits it ${Math.round(fitOn(resident.species, surfaceUnder(state, resident.home)) * 100)}%.`,
    stable: t.stable >= 1 ? (home[resident.species]?.up ?? 'Its home still stands.') : (home[resident.species]?.down ?? 'Its home is gone or no longer valid.'),
    quiet: t.quiet >= 0.8 ? 'It is quiet around it.' : t.quiet <= 0.34 ? 'Work or digging nearby is loud.' : 'There is some noise nearby.',
    company: (() => {
      const n = neighbourCount(resident, others)
      if (solitary) return n === 0 ? 'No other of its kind is near: it has its ground to itself.' : `${plural(n, 'other of its kind is', 'others of its kind are')} on its ground.`
      return n === 0 ? 'No one of its kind is near.' : `${plural(n, 'neighbour', 'neighbours')} of its kind ${n === 1 ? 'is' : 'are'} near.`
    })(),
    plants: t.plants >= 0.67 ? `Plants it likes are close by${liked(plantKinds)}.` : t.plants <= 0.01 ? `No plants it likes are close by${liked(plantKinds)}.` : `A few plants it likes are close by${liked(plantKinds)}.`,
  }
  return (Object.keys(labels) as (keyof Terms)[])
    .filter(term => weights[term] > 0)
    .sort((a, b) => weights[b] - weights[a])
    .map(term => ({ tone: toneOf(t[term]), points: Math.round(weights[term] * t[term] * 100), of: Math.round(weights[term] * 100), label: labels[term], text: text[term] }))
}

// The plants a species counts, named when it counts only some.
const liked = (kinds: readonly (keyof typeof vegetation)[] | undefined) => kinds ? ` (${kinds.map(kind => vegetation[kind].name).join(' or ')})` : ''

const passportWords: Record<PassportEntry['kind'], (planet: string) => string> = {
  born: planet => `Born on ${planet}.`,
  departed: planet => `Left ${planet} on a train.`,
  arrived: planet => `Arrived on ${planet}.`,
  settling: planet => `Began settling in on ${planet}.`,
  established: planet => `Settled on ${planet}.`,
  homesick: planet => `Grew homesick on ${planet}.`,
  returned: planet => `Came home to ${planet}.`,
}

const lifeWords: Record<Resident['life'], string> = {
  native: 'At home.', traveling: 'On a train.', exploring: 'Looking around.', settling: 'Settling in.',
  established: 'Settled.', homesick: 'Homesick.', returning: 'Wants to go home.',
}

/** One line of a resident's story. `when` is the world clock's time, the same on every planet; birth has none (before records began). */
export interface HistoryLine { when?: string; text: string }

/**
 * What it has been through, oldest first: its passport in words, each stamped with the world clock (D-100: every planet reads
 * the same time), then how it is now.
 */
export function experiences(resident: Resident, seed: string, nameOf: (seed: string) => string): HistoryLine[] {
  const lines: HistoryLine[] = resident.passport.map(entry => ({ when: entry.kind === 'born' ? undefined : formatClock(entry.tick), text: passportWords[entry.kind](nameOf(entry.planet)) }))
  if (resident.origin !== seed) lines.unshift({ text: `A visitor from ${nameOf(resident.origin)}.` })
  const trips = resident.passport.filter(entry => entry.kind === 'departed').length
  if (trips > 0) lines.push({ text: `${plural(trips, 'trip', 'trips')} so far.` })
  lines.push({ text: `Now: ${lifeWords[resident.life]}${resident.feeling ? ` Feeling ${resident.feeling.name}.` : ''}` })
  if (resident.request) lines.push({ text: `It would feel better with ${materials[resident.request].name.toLowerCase()} underfoot.` })
  return lines
}
