import { tuning } from '../config/tuning'
import { residentSpecies, type ResidentKind } from '../content/residents'
import type { CreatureLife } from '../state/runState'

// What the planet board can see. The component fills this from the run; the diff itself stays pure.
export interface BulletinResident {
  id: string
  creatureId: string
  species: ResidentKind
  origin: string
  life: CreatureLife
  comfort: number
}

export interface BulletinView {
  travelNote?: string
  seed: string
  planetName: string
  nameOf: (seed: string) => string
  pits: readonly { digs: number }[]
  plants: number
  capital: number
  residents: readonly BulletinResident[]
  planets: readonly { seed: string; name: string }[]
  /** D-113: set while a catch waits for the Drifter to arrive. Said once each time it begins. */
  poacherNote?: string
}

export interface BulletinMemory {
  travelNote?: string
  seed: string
  digs: number
  holes: number
  plants: number
  capitalMark: number
  fundsLow: boolean
  unhappy: string[]
  lives: Record<string, CreatureLife>
  seenCreatures: string[]
  seenPlanets: string[]
  poacherNote?: string
}

const rules = tuning.bulletin

function fundsLine(capital: number) {
  const limit = tuning.economy.bankruptcyLimit
  const end = `${limit < 0 ? '−' : ''}₡${Math.abs(limit)}`
  const now = `${capital < 0 ? '−' : ''}₡${Math.abs(capital).toFixed(0)}`
  return `Funds are low, at ${now}. The run ends at ${end}.`
}

function capitalMark(capital: number) {
  let hit = 0
  for (const step of rules.capitalMarks) if (capital >= step) hit = step
  return hit
}

function plantMark(count: number) {
  if (count < 1) return 0
  if (count < 2) return 1
  if (count < 4) return 2
  if (count < 6) return 4
  return 6 * 2 ** Math.floor(Math.log2(count / 6))
}

function person(resident: BulletinResident, view: BulletinView) {
  if (resident.origin !== view.seed) return `${residentSpecies[resident.species].name} from ${view.nameOf(resident.origin)}`
  const number = /resident-(\d+)$/.exec(resident.id)
  return number ? `${residentSpecies[resident.species].name} No. ${Number(number[1]) + 1}` : residentSpecies[resident.species].name
}

function baseline(view: BulletinView, previous: BulletinMemory | null): BulletinMemory {
  const lives: Record<string, CreatureLife> = { ...(previous?.lives ?? {}) }
  const seenCreatures = new Set(previous?.seenCreatures ?? [])
  const seenPlanets = new Set(previous?.seenPlanets ?? [])
  const unhappy = new Set(previous?.unhappy ?? [])
  for (const resident of view.residents) {
    lives[resident.creatureId] = resident.life
    seenCreatures.add(resident.creatureId)
    const sad = resident.comfort < rules.unhappyComfort || resident.life === 'homesick'
    if (sad) unhappy.add(resident.creatureId)
    else unhappy.delete(resident.creatureId)
  }
  for (const planet of view.planets) seenPlanets.add(planet.seed)
  return {
    seed: view.seed,
    travelNote: view.travelNote,
    digs: view.pits.reduce((sum, pit) => sum + pit.digs, 0),
    holes: view.pits.length,
    plants: view.plants,
    capitalMark: previous?.capitalMark ?? capitalMark(view.capital),
    fundsLow: previous?.fundsLow ?? false,
    unhappy: [...unhappy],
    lives,
    seenCreatures: [...seenCreatures],
    seenPlanets: [...seenPlanets],
    poacherNote: view.poacherNote,
  }
}

// One sample of the world. The first look only opens the board. Later looks name what changed.
export function takeBulletin(memory: BulletinMemory | null, view: BulletinView): { memory: BulletinMemory; lines: string[]; alerts: { text: string; creatureId: string }[] } {
  if (!memory || memory.seed !== view.seed) {
    const next = baseline(view, memory)
    const lines = [memory
      ? `Now at ${view.planetName}.`
      : `${view.planetName}. The board is listening.`]
    if (!memory && view.capital <= 0) {
      lines.push(fundsLine(view.capital))
      next.fundsLow = true
    }
    return { memory: next, lines, alerts: [] }
  }

  const lines: string[] = []
  if (view.travelNote && view.travelNote !== memory.travelNote) lines.push(view.travelNote)
  if (view.poacherNote && view.poacherNote !== memory.poacherNote) lines.push(view.poacherNote)
  for (const planet of view.planets) {
    if (!memory.seenPlanets.includes(planet.seed)) lines.push(`A new world answered: ${planet.name}.`)
  }

  const holes = view.pits.length
  const digs = view.pits.reduce((sum, pit) => sum + pit.digs, 0)
  if (holes > memory.holes) {
    const count = holes - memory.holes
    lines.push(count === 1 ? '1 new hole in the ground.' : `${count} new holes in the ground.`)
  } else if (digs > memory.digs) {
    const count = digs - memory.digs
    lines.push(count === 1 ? 'The ground was cut once more.' : `The ground was cut ${count} more times.`)
  }

  if (plantMark(view.plants) > plantMark(memory.plants)) {
    lines.push(view.plants === 1 ? '1 plant is growing.' : `${view.plants} plants are growing.`)
  }

  const unhappy = new Set(memory.unhappy)
  const lives = { ...memory.lives }
  const seenCreatures = new Set(memory.seenCreatures)
  const alerts: { text: string; creatureId: string }[] = []
  for (const resident of view.residents) {
    const sad = resident.comfort < rules.unhappyComfort || resident.life === 'homesick'
    if (sad && !unhappy.has(resident.creatureId)) alerts.push({ text: `${person(resident, view)} has grown very unhappy.`, creatureId: resident.creatureId })
    if (sad) unhappy.add(resident.creatureId)
    else unhappy.delete(resident.creatureId)

    if (resident.origin !== view.seed && !seenCreatures.has(resident.creatureId)) {
      lines.push(`A visitor from ${view.nameOf(resident.origin)}, a ${residentSpecies[resident.species].name}, has arrived.`)
    }
    const before = lives[resident.creatureId]
    if (resident.origin !== view.seed && resident.life === 'established' && before && before !== 'established') {
      lines.push(`${residentSpecies[resident.species].name} from ${view.nameOf(resident.origin)} has settled.`)
    }
    lives[resident.creatureId] = resident.life
    seenCreatures.add(resident.creatureId)
  }
  lines.push(...alerts.map(alert => alert.text))

  const mark = capitalMark(view.capital)
  if (mark > memory.capitalMark) lines.push(`Funds reached ₡${mark}.`)

  let fundsLow = memory.fundsLow
  if (view.capital <= 0) {
    if (!fundsLow) lines.push(fundsLine(view.capital))
    fundsLow = true
  } else fundsLow = false

  return {
    lines, alerts,
    memory: {
      seed: view.seed,
      travelNote: view.travelNote,
      digs, holes, plants: Math.max(memory.plants, view.plants),
      capitalMark: Math.max(memory.capitalMark, mark),
      fundsLow,
      unhappy: [...unhappy],
      lives,
      seenCreatures: [...seenCreatures],
      seenPlanets: [...new Set([...memory.seenPlanets, ...view.planets.map(planet => planet.seed)])],
      poacherNote: view.poacherNote,
    },
  }
}
