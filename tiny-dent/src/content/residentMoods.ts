import type { ClayKind } from './residentGuide'

// D-096: how each line of the clay guide's "satisfaction up" and "satisfaction down" lists is carried by the game, in the
// guide's order. A line is wired to one of the comfort terms of content/species.ts (siteTerms in systems/migration.ts), to
// a behaviour, or it is a `todo`: the event it needs does not exist yet, and is listed in decisions.md D-096.

export type Term = 'fit' | 'stable' | 'quiet' | 'company' | 'plants'
export type Wiring = { term: Term } | { behaviour: 'strike' } | { todo: string }

export const guideWiring: Record<ClayKind, { up: readonly Wiring[]; down: readonly Wiring[] }> = {
  facet: {
    up: [{ term: 'company' }, { term: 'plants' }, { todo: 'new-things-nearby' }, { todo: 'slag-gifts' }],
    down: [{ term: 'company' }, { term: 'quiet' }, { todo: 'long-walk-to-a-hole' }, { term: 'stable' }],
  },
  sentinel: {
    up: [{ term: 'stable' }, { todo: 'antennas-on-the-beat' }, { todo: 'coil-grass-as-a-sentry-box' }, { term: 'company' }],
    down: [{ term: 'stable' }, { behaviour: 'strike' }, { todo: 'rust-from-water-and-ice' }, { term: 'company' }],
  },
  cairn: {
    up: [{ term: 'company' }, { todo: 'plastic-chips-from-digging' }, { term: 'plants' }, { todo: 'climbing-uneven-ground' }],
    down: [{ term: 'company' }, { todo: 'shaken-off-cap-layer' }, { todo: 'leveler-clearing-the-litter' }, { term: 'plants' }],
  },
  moss: {
    up: [{ term: 'quiet' }, { term: 'plants' }, { todo: 'sunlight' }, { term: 'company' }],
    down: [{ term: 'stable' }, { term: 'quiet' }, { todo: 'too-far-from-home' }, { todo: 'water-nearby' }],
  },
  crystal: {
    up: [{ term: 'quiet' }, { todo: 'prism-blooms-nearby' }, { todo: 'night-starlight' }, { term: 'quiet' }],
    down: [{ todo: 'robot-parked-too-long' }, { term: 'quiet' }, { todo: 'prism-bloom-shattered' }, { todo: 'direct-sunlight' }],
  },
}
