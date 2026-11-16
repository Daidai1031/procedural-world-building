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
  tick: number
  seed: string
  planetName: string
  nameOf: (seed: string) => string
  pits: readonly { digs: number }[]
  plants: number
  capital: number
  residents: readonly BulletinResident[]
  planets: readonly { seed: string; name: string }[]
}

export interface BulletinMemory {
  seed: string
  digs: number
  holes: number
  plants: number
  capitalMark: number
  fundsLow: boolean
  hour: string
  unhappy: string[]
  lives: Record<string, CreatureLife>
  seenCreatures: string[]
  seenPlanets: string[]
}

const rules = tuning.bulletin

export function bulletinHour(tick: number) {
  const minutes = tuning.clock.startMinute + Math.floor(tick / tuning.clock.ticksPerMinute)
  const day = Math.floor(minutes / (24 * 60)) + 1
  const hour = Math.floor((minutes % (24 * 60)) / 60)
  return `Day ${day} · ${String(hour).padStart(2, '0')}:00`
}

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

function person(resident: BulletinResident, view: BulletinView) {
  if (resident.origin !== view.seed) return `${residentSpecies[resident.species].name} from ${view.nameOf(resident.origin)}`
  const number = /resident-(\d+)$/.exec(resident.id)
  return number ? `${residentSpecies[resident.species].name} No. ${Number(number[1]) + 1}` : residentSpecies[resident.species].name
}

function join(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} others`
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
    digs: view.pits.reduce((sum, pit) => sum + pit.digs, 0),
    holes: view.pits.length,
    plants: view.plants,
    capitalMark: previous?.capitalMark ?? capitalMark(view.capital),
    fundsLow: previous?.fundsLow ?? false,
    hour: bulletinHour(view.tick),
    unhappy: [...unhappy],
    lives,
    seenCreatures: [...seenCreatures],
    seenPlanets: [...seenPlanets],
  }
}

// One sample of the world. The first look only opens the board. Later looks name what changed.
export function takeBulletin(memory: BulletinMemory | null, view: BulletinView): { memory: BulletinMemory; lines: string[] } {
  if (!memory || memory.seed !== view.seed) {
    const next = baseline(view, memory)
    const lines = [memory
      ? `Now at ${view.planetName}.`
      : `${view.planetName}. The board is listening.`]
    if (!memory && view.capital <= 0) {
      lines.push(fundsLine(view.capital))
      next.fundsLow = true
    }
    return { memory: next, lines }
  }

  const lines: string[] = []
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

  if (view.plants !== memory.plants) {
    lines.push(view.plants === 1 ? '1 plant is growing.' : `${view.plants} plants are growing.`)
  }

  const unhappy = new Set(memory.unhappy)
  const lives = { ...memory.lives }
  const seenCreatures = new Set(memory.seenCreatures)
  const freshSad: string[] = []
  for (const resident of view.residents) {
    const sad = resident.comfort < rules.unhappyComfort || resident.life === 'homesick'
    if (sad && !unhappy.has(resident.creatureId)) freshSad.push(person(resident, view))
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
  if (freshSad.length) lines.push(`${join(freshSad)} ${freshSad.length === 1 ? 'has' : 'have'} grown very unhappy.`)

  const mark = capitalMark(view.capital)
  if (mark > memory.capitalMark) lines.push(`Funds reached ₡${mark}.`)

  let fundsLow = memory.fundsLow
  if (view.capital <= 0) {
    if (!fundsLow) lines.push(fundsLine(view.capital))
    fundsLow = true
  } else fundsLow = false

  const hour = bulletinHour(view.tick)
  if (lines.length === 0 && hour !== memory.hour) lines.push(`The hour is ${hour}.`)

  return {
    lines,
    memory: {
      seed: view.seed,
      digs, holes, plants: view.plants,
      capitalMark: Math.max(memory.capitalMark, mark),
      fundsLow,
      hour,
      unhappy: [...unhappy],
      lives,
      seenCreatures: [...seenCreatures],
      seenPlanets: [...new Set([...memory.seenPlanets, ...view.planets.map(planet => planet.seed)])],
    },
  }
}
