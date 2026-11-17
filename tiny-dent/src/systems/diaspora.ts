import type { Resident, RunState, createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import { tuning } from '../config/tuning'
import { isClayKind } from '../content/residentGuide'
import { shortestPath } from '../graph/graphCore'
import { arrivalSpot, disturbanceAt, isValidHome } from './residents'
import { siteScore } from './migration'
import { distance, dot, scale, unit, type Vec3 } from './geometry'
import { logisticsOf, openRoutes, planetState, shipFrom } from './logistics'
import { whyNotThere } from './water'

type Store = ReturnType<typeof createRunStore>
const rules = tuning.diaspora

export function setTravelCaps(store: Store, caps: Partial<Pick<RunState, 'openness' | 'outward'>>) {
  const whole = (value: number) => Math.max(0, Math.min(rules.maxCap, Math.round(value)))
  if (Object.values(caps).some(value => !Number.isFinite(value))) return
  store.setState(state => ({ openness: whole(caps.openness ?? state.openness), outward: whole(caps.outward ?? state.outward) }))
}

// Reservations become present visitors / locals away at arrival. Counting the physical records avoids a second ledger.
export function travelCounts(store: Store, seed: string) {
  let visitors = 0, away = 0
  for (const planet of registryFor(store).list.getState().planets) {
    for (const resident of planetState(store, planet.seed)?.residents ?? []) {
      if (planet.seed === seed && resident.origin !== seed) visitors += 1
      if (resident.origin === seed && planet.seed !== seed) away += 1
    }
  }
  for (const shipment of logisticsOf(store).getState().shipments) {
    if (shipment.status !== 'transit') continue
    for (const resident of shipment.passengers) {
      if (shipment.to === seed && resident.origin !== seed) visitors += 1
      if (resident.origin === seed) away += 1
    }
  }
  return { visitors, away }
}

const lightAt = (resident: Resident) => Math.max(0, dot(unit(resident.home ?? resident.position), unit([...tuning.visual.sun])))
const noiseAt = (state: RunState, resident: Resident) => disturbanceAt(state.habitat, resident.home ?? resident.position)
const lineFor = (resident: Resident) => resident.species === 'moss' ? rules.fluffLine : resident.species === 'crystal' ? rules.crystalLine : rules.travelLine
const byComfort = (a: Resident, b: Resident) => a.comfort - b.comfort || a.creatureId.localeCompare(b.creatureId)

// The preview reads a few real surface sites without advancing either world's simulation.
export function destinationScore(store: Store, source: RunState, destination: RunState, resident: Resident, sites?: Map<string, Vec3[]>) {
  if (whyNotThere(resident.species, destination)) return null
  if (resident.species === 'sentinel' && destination.residents.some(r => r.species === 'sentinel')) return null
  if (resident.species === 'sentinel' && logisticsOf(store).getState().shipments.some(s => s.status === 'transit'
    && s.to === destination.seed && s.passengers.some(p => p.species === 'sentinel'))) return null
  const world = registryFor(store).world(destination.seed)
  const occupied = destination.residents.flatMap(r => r.home ? [r.home] : [])
  const key = `${destination.seed}:${resident.species}`
  const candidates = sites?.get(key) ?? [...destination.habitat.candidates.slice(0, 8),
    ...Array.from({ length: rules.probeSites }, (_, i) => {
      const spot = arrivalSpot(world, `${resident.species}:travel`, i)
      return scale(unit(spot), Math.hypot(...spot) - tuning.residents.surfaceLift)
    })]
  sites?.set(key, candidates)
  let best: number | null = null
  for (const home of candidates) {
    if (!isValidHome(world, home, occupied)) continue
    const guest = { ...resident, home, homeValid: true, position: home }
    const noise = noiseAt(destination, guest), sun = lightAt(guest)
    if (resident.species === 'moss' && (noise > rules.quietBelow || sun < rules.sunnyAbove)) continue
    if (resident.species === 'crystal' && (noise >= noiseAt(source, resident) || sun >= lightAt(resident))) continue
    const score = siteScore(destination, guest, destination.residents)
    if (score > resident.comfort + rules.betterBy && (best === null || score > best)) best = score
  }
  return best
}

function note(store: Store, seed: string, text: string) {
  const logistics = logisticsOf(store)
  if (logistics.getState().travelNotes[seed] === text) return
  logistics.setState(state => ({ travelNotes: { ...state.travelNotes, [seed]: text } }))
}

function returnTour(store: Store, state: RunState) {
  const tick = logisticsOf(store).getState().tick
  const groups = new Set(state.residents.filter(r => r.origin !== state.seed && r.travelGroup).map(r => r.travelGroup))
  for (const group of groups) {
    const members = state.residents.filter(r => r.travelGroup === group)
    if (members.length !== 3 || members.some(r => tick < (r.travelAfterTick ?? 0))) continue
    const strangers = state.residents.some(r => r.species !== 'cairn')
    if (strangers && !members.some(r => r.life === 'returning')) continue
    if (shipFrom(store, state.seed, members[0].origin, [], members.map(r => r.creatureId), { free: true }).ok) return true
  }
  return false
}

export function stepDepartures(store: Store) {
  const registry = registryFor(store)
  const tick = logisticsOf(store).getState().tick
  const sites = new Map<string, Vec3[]>()
  for (const { seed } of [...registry.list.getState().planets].sort((a, b) => a.seed.localeCompare(b.seed))) {
    const state = planetState(store, seed)
    if (!state?.spaceport) continue
    if (returnTour(store, state)) { note(store, seed, 'The three travellers are going home together.'); continue }
    const free = state.outward - travelCounts(store, seed).away
    if (free <= 0) { note(store, seed, 'No outward seats available.'); continue }
    let eligible = state.residents.filter(r => r.origin === seed && isClayKind(r.species) && r.comfort < lineFor(r) && tick >= (r.travelAfterTick ?? 0))
    const loneliness = (r: Resident) => state.residents.filter(other => other.creatureId !== r.creatureId && other.species === r.species && distance(other.position, r.position) <= tuning.migration.companyRadius).length
    const loneliest = eligible.filter(r => r.species === 'facet').sort((a, b) => loneliness(a) - loneliness(b) || byComfort(a, b))[0]
    eligible = eligible.filter(r => r.species !== 'facet' || r === loneliest).sort(byComfort)
    let departed = false
    let refusal = ''
    const considered = new Set<Resident['species']>()
    for (const resident of eligible) {
      if (considered.has(resident.species)) continue
      considered.add(resident.species)
      const group = resident.species === 'cairn' ? eligible.filter(r => r.species === 'cairn').sort(byComfort).slice(0, 3) : [resident]
      if (group.length !== (resident.species === 'cairn' ? 3 : 1) || group.length > free) continue
      const choices: { seed: string; score: number; friends: boolean }[] = []
      for (const target of registry.list.getState().planets) {
        if (target.seed === seed) continue
        const destination = planetState(store, target.seed)
        if (!destination?.spaceport || destination.openness - travelCounts(store, target.seed).visitors < group.length) continue
        const path = shortestPath(openRoutes(store).map(r => ({ id: r.id, a: r.a, b: r.b, weight: r.travelTicks })), seed, target.seed)
        if (!path) continue
        const scores = group.map(r => destinationScore(store, state, destination, r, sites)).filter(score => score !== null)
        if (scores.length !== group.length) continue
        choices.push({ seed: target.seed, score: Math.min(...scores), friends: destination.residents.some(r => r.species !== resident.species) })
      }
      choices.sort((a, b) => (resident.species === 'cairn' ? Number(b.friends) - Number(a.friends) : 0) || b.score - a.score || a.seed.localeCompare(b.seed))
      for (const choice of choices) {
        const sent = shipFrom(store, seed, choice.seed, [], group.map(r => r.creatureId), { tour: resident.species === 'cairn' })
        if (!sent.ok) { refusal = sent.reason; continue }
        note(store, seed, group.length === 3 ? 'Three travellers booked a trip together.' : 'A resident booked a better place to visit.')
        departed = true
        break
      }
      if (departed) break
    }
    if (!departed && eligible.length) note(store, seed, refusal || 'There is nowhere better with a free visitor seat. The residents are staying.')
    else if (!eligible.length) note(store, seed, 'The residents are content to stay.')
  }
}
