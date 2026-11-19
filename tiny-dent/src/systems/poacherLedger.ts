import type { MaterialId } from '../content/materials'
import type { Vec3 } from './geometry'

// D-113: the Star Poacher's record. It belongs to no planet; it lives beside the planets like the trains do and is saved with the run.
// Every line is written by the event that caused it. History is the sum of the visits; what he carries now is a separate field.
export const poacherId = 'poacher-0'

/** 'ore' is a mineral cluster; a MaterialId is dug ground. */
export type Loot = 'ore' | MaterialId
export type Goods = Partial<Record<Loot, number>>
export type VisitEnd = 'sailed' | 'caught-by-patrol' | 'caught-by-player' | 'slipped-away'

export interface PoacherVisit {
  planet: string
  arrivedAt: number
  leftAt: number | null
  how: VisitEnd | null
  /** What he took on this stay. */
  taken: Goods
}

export type PoacherPlace =
  | { kind: 'unborn' }
  | { kind: 'planet'; seed: string }
  /** Outer space: sailing off or carried off. He lands again on `until`, on the planet with the most undug resources. */
  | { kind: 'space'; until: number; from: string | null }

export interface PoacherLedger {
  id: typeof poacherId
  firstSeen: { planet: string; at: number } | null
  place: PoacherPlace
  /** Right now. Not history. */
  carried: Goods
  /** Goods taken from him and not given back, summed over every arrest. */
  confiscated: Goods
  visits: PoacherVisit[]
  arrests: number
  /** Where he was last seen leaving a planet uncaught. The marker stays there until he is caught or lands somewhere else. */
  lastSeen?: { planet: string; spot: Vec3 } | null
  /** The last world day the appearance roll was made. */
  lastRollDay: number
}

export const emptyLedger = (): PoacherLedger => ({
  id: poacherId, firstSeen: null, place: { kind: 'unborn' }, carried: {}, confiscated: {}, visits: [], arrests: 0, lastRollDay: 0,
})

export function addGoods(a: Goods, b: Goods): Goods {
  const out: Goods = { ...a }
  for (const [key, amount] of Object.entries(b) as [Loot, number][]) if (amount) out[key] = (out[key] ?? 0) + amount
  return out
}

/** `a` minus `b`, never below zero, with empty entries dropped. */
export function subtractGoods(a: Goods, b: Goods): Goods {
  const out: Goods = {}
  for (const [key, amount] of Object.entries(a) as [Loot, number][]) {
    const left = amount - (b[key] ?? 0)
    if (left > 0) out[key] = left
  }
  return out
}

export const goodsCount = (goods: Goods) => Object.values(goods).reduce((sum, amount) => sum + (amount ?? 0), 0)

/** Everything he has ever taken, over every visit. */
export const totalTaken = (ledger: PoacherLedger) => ledger.visits.reduce((sum, visit) => addGoods(sum, visit.taken), {} as Goods)

/** What he took on each planet, over every visit to it. */
export function takenByPlanet(ledger: PoacherLedger): Record<string, Goods> {
  const out: Record<string, Goods> = {}
  for (const visit of ledger.visits) out[visit.planet] = addGoods(out[visit.planet] ?? {}, visit.taken)
  return out
}

export const currentVisit = (ledger: PoacherLedger) => {
  const last = ledger.visits[ledger.visits.length - 1]
  return last && last.leftAt === null ? last : null
}

export function arrive(ledger: PoacherLedger, planet: string, at: number): PoacherLedger {
  return {
    ...ledger,
    firstSeen: ledger.firstSeen ?? { planet, at },
    place: { kind: 'planet', seed: planet },
    lastSeen: null,
    visits: [...ledger.visits, { planet, arrivedAt: at, leftAt: null, how: null, taken: {} }],
  }
}

/** A theft: goes into what he carries and into this visit's record. */
export function take(ledger: PoacherLedger, goods: Goods): PoacherLedger {
  const visit = currentVisit(ledger)
  if (!visit) return ledger
  return {
    ...ledger,
    carried: addGoods(ledger.carried, goods),
    visits: ledger.visits.map(v => v === visit ? { ...v, taken: addGoods(v.taken, goods) } : v),
  }
}

function close(ledger: PoacherLedger, how: VisitEnd, at: number): PoacherLedger {
  const visit = currentVisit(ledger)
  return visit ? { ...ledger, visits: ledger.visits.map(v => v === visit ? { ...v, leftAt: at, how } : v) } : ledger
}

/** He sails off, or slips away from a cart, with everything he carries. */
export function depart(ledger: PoacherLedger, how: 'sailed' | 'slipped-away', at: number, until: number, spot: Vec3 | null = null): PoacherLedger {
  const from = currentVisit(ledger)?.planet ?? null
  return { ...close(ledger, how, at), place: { kind: 'space', until, from }, lastSeen: from && spot ? { planet: from, spot } : ledger.lastSeen ?? null }
}

/**
 * Caught. What he took on this planet this stay goes back to it (`returned`); whatever else he carried is confiscated and
 * stays on the record. He is carried off to outer space with empty hands.
 */
export function arrest(ledger: PoacherLedger, by: 'patrol' | 'player', at: number, until: number): { ledger: PoacherLedger; returned: Goods } {
  const visit = currentVisit(ledger)
  const returned = visit ? { ...visit.taken } : {}
  const confiscated = subtractGoods(ledger.carried, returned)
  const closed = close(ledger, by === 'patrol' ? 'caught-by-patrol' : 'caught-by-player', at)
  return {
    returned,
    ledger: {
      ...closed, lastSeen: null, carried: {}, confiscated: addGoods(ledger.confiscated, confiscated), arrests: ledger.arrests + 1,
      place: { kind: 'space', until, from: visit?.planet ?? null },
    },
  }
}
