import { isClayKind, type ClayKind } from '../content/residentGuide'
import type { ResidentKind } from '../content/residents'
import type { Term } from '../content/residentMoods'

// D-096: a clay resident's feeling, from the terms of its satisfaction. Evaluated on every migration check; when the
// feeling changes to a new one, the view plays that emotion action (an action id of its guide) once.

export type Terms = Record<Term, number>
export interface Feeling { name: string; tick: number }

type Rule = { name: string; when: (t: Terms, comfort: number) => boolean }

// In priority order; the first that holds is the feeling. Company counts 2 neighbours as 1 (tuning.migration.companyFull).
const rules: Record<ClayKind, readonly Rule[]> = {
  // Alone or its hole dug: it looks around for someone. Company, quiet and a good home: it hops.
  facet: [
    { name: 'lonely', when: (t) => t.stable === 0 || t.company < 0.01 },
    { name: 'happy', when: (t, c) => t.company >= 0.5 && t.quiet >= 0.7 && c >= 0.7 },
  ],
  // Its route broken (the home it patrols dug away): angry. Settled and content: back to its rounds.
  sentinel: [
    { name: 'angry', when: (t) => t.stable === 0 },
    { name: 'patrol', when: (_t, c) => c >= 0.85 },
  ],
  // Left alone: sad, the top cap comes off. Two or more neighbours and content: excited.
  cairn: [
    { name: 'sad', when: (t) => t.company < 0.01 },
    { name: 'excited', when: (t, c) => t.company >= 1 && c >= 0.7 },
  ],
  // Shorn bald (its home no longer valid): cold. Quiet and content: sleepy.
  moss: [
    { name: 'cold', when: (t) => t.stable === 0 },
    { name: 'sleepy', when: (t, c) => t.quiet >= 0.9 && c >= 0.75 },
  ],
  // Miserable: it melts. Quiet and content: its crown shines.
  crystal: [
    { name: 'melt', when: (_t, c) => c < 0.35 },
    { name: 'shine', when: (t, c) => t.quiet >= 0.9 && c >= 0.75 },
  ],
}

export function feelingOf(species: ResidentKind, terms: Terms, comfort: number): string | null {
  if (!isClayKind(species)) return null
  return rules[species].find(rule => rule.when(terms, comfort))?.name ?? null
}

/** The feeling after a check: unchanged while the name is the same, new (with this tick) when it changes. */
export function nextFeeling(current: Feeling | undefined, name: string | null, tick: number): Feeling | undefined {
  if (!name) return undefined
  return current?.name === name ? current : { name, tick }
}
