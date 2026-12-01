import { tuning } from '../config/tuning'
import type { Home, Resident, RunState, createRunStore } from '../state/runState'
import { burrowSites, createPlanetField, hashSeed, planetConfig, surfaceOf, type Burrow, type PlanetWorld } from '../world/planet'
import { HALF, add, distance, dot, scale, unit, type Vec3 } from './geometry'
import { groundRadius } from './exploration'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import type { ResidentKind } from '../content/residents'
import { speciesHabitat } from '../content/species'
import { randomStream } from '../world/resourceClusters'
import { suits } from './habitat'
import { roadRoute } from './traffic'
import { recordPitResidents } from './history'
import { siteTerms } from './migration'

type Store = ReturnType<typeof createRunStore>
type World = Pick<PlanetWorld, 'densityAt'> & Partial<Pick<PlanetWorld, 'wearNear'>>
const rules = tuning.residents
const STEP = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1)

export type { Home, Resident, ResidentState } from '../state/runState'

// The home planet keeps the Facet Pebble. Each signal planet independently draws a species by material:
// 60% matching, 10% for each of the other four active species. Repeated species are allowed among siblings.
export function planetSpecies(seed: string): ResidentKind {
  const config = planetConfig(seed)
  if (!/\/signal-\d+$/.test(seed)) return 'facet'
  const natives = rules.activeKinds.filter(kind => speciesHabitat[kind].home === config.surface)
  const foreign = rules.activeKinds.filter(kind => speciesHabitat[kind].home !== config.surface)
  const random = randomStream(hashSeed(`${seed}:species`))
  const pool = random() < rules.nativeSpeciesChance && natives.length ? natives : foreign.length ? foreign : natives
  return pool[Math.floor(random() * pool.length)]
}

type GlanceStyle = 'snap' | 'sweep' | 'dart'
interface TemperamentInput {
  speed?: number; wander?: number; retreat?: number; quiet?: number; flee?: number; social?: number; burrow?: number; population?: number
  /** D-095: true, and noise never makes it hide; after `flee` ticks of it, it goes on strike (hides in place) instead of leaving. */
  stand?: boolean
  look?: { every?: readonly [number, number]; out?: number; glance?: number; glanceRate?: number; glanceStyle?: GlanceStyle
    tremble?: number; gait?: number; plants?: number; crown?: number; scale?: number }
}

// D-059: the shared rules with one species' character applied.
export function temperament(species: ResidentKind) {
  const input: TemperamentInput = rules.temperament[species]
  const look = input.look ?? {}
  return {
    species,
    speed: rules.speed * (input.speed ?? 1),
    wanderEvery: Math.round(rules.wanderEvery * (input.wander ?? 1)),
    // Hiding must still need more noise than counts as quiet.
    retreatLevel: Math.max(rules.quietLevel + 0.05, rules.retreatLevel * (input.retreat ?? 1)),
    quietTicks: Math.round(rules.quietTicks * (input.quiet ?? 1)),
    fleeTicks: Math.round(rules.fleeTicks * (input.flee ?? 1)),
    companionBonus: rules.companionBonus * (input.social ?? 1),
    burrowBonus: rules.burrowBonus * (input.burrow ?? 1),
    population: input.population ?? 1,
    stand: input.stand ?? false,
    look: {
      every: look.every ?? rules.look.every,
      out: look.out ?? rules.look.out,
      glance: look.glance ?? rules.look.glance,
      glanceRate: look.glanceRate ?? rules.look.glanceRate,
      glanceStyle: look.glanceStyle ?? 'snap' as GlanceStyle,
      tremble: rules.look.tremble.amount * (look.tremble ?? 1),
      gait: look.gait ?? 1,
      plants: look.plants ?? 1,
      crown: look.crown ?? rules.look.crown,
      scale: rules.look.modelScale * (look.scale ?? 1),
    },
  }
}
export type Temperament = ReturnType<typeof temperament>

const temperaments = new Map<ResidentKind, Temperament>()
// D-068: character belongs to the creature's species, not to the planet it stands on.
export function temperamentOf(species: ResidentKind) {
  let found = temperaments.get(species)
  if (!found) temperaments.set(species, found = temperament(species))
  return found
}
export const temperamentFor = (seed: string) => temperamentOf(planetSpecies(seed))

export interface DisturbanceSource { position: Vec3; level: number }
export interface HabitatState { tick: number; sources: DisturbanceSource[]; candidates: Vec3[] }

const density = (world: World, p: Vec3) => world.densityAt(p[0], p[1] + HALF, p[2])
const inside = (p: Vec3) => Math.abs(p[0]) < HALF - 0.1 && Math.abs(p[1]) < HALF - 0.1 && Math.abs(p[2]) < HALF - 0.1
const solid = (world: World, p: Vec3) => inside(p) && density(world, p) < 0

// SUR-08: fur hides whoever lives under it; on shaved ground there is nothing to hide under.
const shaved = (world: World, p: Vec3) => (world.wearNear?.(p[0], p[1] + HALF, p[2], 1) ?? 0) > tuning.surface.exposedAbove

// D-045: a sunk home needs deep supporting soil, a walkable surface, empty headroom and spacing.
export function isValidHome(world: World, candidate: Home, occupied: readonly Home[] = []) {
  const up = unit(candidate)
  if (Math.hypot(...candidate) < 0.5 || shaved(world, candidate)) return false
  for (let depth = STEP / 2; depth <= rules.minSoilDepth + STEP / 4; depth += STEP / 2) {
    if (!solid(world, add(candidate, scale(up, -Math.min(depth, rules.minSoilDepth))))) return false
  }
  const gradient = [0, 1, 2].map(axis => {
    const offset: Vec3 = [0, 0, 0]
    offset[axis] = STEP
    return density(world, add(candidate, offset)) - density(world, add(candidate, scale(offset, -1)))
  }) as Vec3
  const slope = Math.acos(Math.max(-1, Math.min(1, dot(unit(gradient), up)))) * 180 / Math.PI
  if (!Number.isFinite(slope) || slope > rules.maxSlopeDeg) return false
  for (let height = STEP / 2; height <= rules.headroom + STEP / 4; height += STEP / 2) {
    if (solid(world, add(candidate, scale(up, Math.min(height, rules.headroom))))) return false
  }
  return occupied.every(home => distance(home, candidate) >= rules.minHomeSpacing)
}

function surfacePoint(world: World, direction: Vec3) {
  const up = unit(direction)
  return scale(up, groundRadius(world, up))
}

function poseAt(home: Home, state: 'peeking' | 'hiding') {
  return add(home, scale(unit(home), state === 'peeking' ? rules.peekLift : -rules.hideDepth))
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

// Hiding sits deep in the pocket; peeking slides up the tunnel without leaving the burrow.
function burrowPose(burrow: Burrow, state: 'peeking' | 'hiding') {
  return mix(burrow.mouth, burrow.pocket, state === 'hiding' ? 0.82 : 0.42)
}

function findBurrow(seed: string, id: string | null) {
  return id ? burrowSites(seed).find(burrow => burrow.id === id) ?? null : null
}

export function burrowOpen(world: World, burrow: Burrow) {
  const steps = Math.max(2, Math.ceil(distance(burrow.mouth, burrow.pocket) / rules.pathStep))
  for (let i = 1; i <= steps; i += 1) if (solid(world, mix(burrow.mouth, burrow.pocket, i / steps))) return false
  return true
}

function poseFor(seed: string, resident: Resident, state: 'peeking' | 'hiding') {
  const burrow = findBurrow(seed, resident.burrowId)
  if (burrow) return burrowPose(burrow, state)
  if (resident.home) return poseAt(resident.home, state)
  return resident.position
}

// Stable surface candidates. Current density is checked again whenever a resident searches.
export function residentHomeSites(world: World, seed: string, limit = rules.homeCandidates): Home[] {
  const homes: Home[] = []
  const offset = hashSeed(`${seed}:resident-homes`) / 4294967296
  for (let i = 0; i < rules.homeCandidateSamples && homes.length < limit; i += 1) {
    const y = 1 - (2 * i + 1) / rules.homeCandidateSamples
    const ring = Math.sqrt(1 - y * y)
    const angle = (i + offset) * 2.399963229728653
    const direction: Vec3 = [Math.cos(angle) * ring, y, Math.sin(angle) * ring]
    const candidate = surfacePoint(world, direction)
    if (isValidHome(world, candidate, homes)) homes.push(candidate)
  }
  return homes
}

export function disturbanceAt(habitat: HabitatState, p: Vec3) {
  let total = 0
  for (const source of habitat.sources) {
    const f = Math.max(0, 1 - distance(source.position, p) / rules.disturbance.radius)
    total += source.level * f * f
  }
  return total
}

// Dense nearby plants make this shy species more willing to show itself. Antennas do not count.
export function plantCoverAt(structures: RunState['structures'], p: Vec3) {
  const { radius, fullAt } = rules.look.plants
  let cover = 0
  for (const structure of structures) {
    if (structure.kind !== 'plant') continue
    const proximity = Math.max(0, 1 - distance(structure.position, p) / radius)
    cover += proximity * proximity
  }
  return Math.min(1, cover / fullAt)
}

export function recordDisturbance(store: Store, position: Vec3, kind: 'manual' | 'robot', excavated: boolean) {
  const d = rules.disturbance
  store.setState(state => {
    const sources = state.habitat.sources.map(source => ({ ...source }))
    const near = sources.find(source => distance(source.position, position) < d.merge)
    const amount = (kind === 'manual' ? d.manual : d.robot) * surfaceOf(state.seed).noise
    if (near) near.level = Math.min(d.cap, near.level + amount)
    else sources.push({ position, level: Math.min(d.cap, amount) })
    let candidates = state.habitat.candidates
    if (excavated && !candidates.some(candidate => distance(candidate, position) < rules.search.candidateMerge)) {
      candidates = [...candidates, position].slice(-rules.search.candidateLimit)
    }
    return { habitat: { ...state.habitat, sources: sources.sort((a, b) => b.level - a.level).slice(0, d.maxSources), candidates } }
  })
}

function makeResident(seed: string, index: number, home: Home, burrow: Burrow | null): Resident {
  const state = burrow ? 'hiding' as const : 'peeking' as const
  const { wanderEvery } = temperamentFor(seed)
  const resident: Resident = {
    id: `resident-${index}`,
    // D-068: every creature is a unique individual for life, whichever planet it ends up on.
    creatureId: `${seed}#resident-${index}`, species: planetSpecies(seed), origin: seed, life: 'native',
    comfort: 0.9, belonging: 1, bias: ((hashSeed(`${seed}:resident:${index}:bias`) % 201) / 100 - 1) * tuning.migration.bias,
    arrivedTick: 0, lifeTick: 0, request: null, passport: [{ kind: 'born', planet: seed, tick: 0 }],
    // D-053: stable per-resident variation makes individuals readable within one population.
    size: rules.size[0] + (hashSeed(`${seed}:resident:${index}:size`) % 101) / 100 * (rules.size[1] - rules.size[0]),
    home, burrowId: burrow?.id ?? null,
    position: home, state, path: [], homeValid: true, peek: home,
    quietTicks: 0, disturbedTicks: 0, lastMoveTick: -Infinity,
    nextCheck: index % rules.checkEvery,
    nextWander: wanderEvery + index * 40,
    searchRetries: 0,
  }
  resident.position = poseFor(seed, resident, state)
  resident.peek = poseFor(seed, resident, 'peeking')
  return resident
}

// RES-01, D-052/D-054: one resident starts inside each open burrow; the rest are scattered on the surface.
// D-059: a species' `population` scales how many start on the surface.
export function spawnResidents(seed: string): Resident[] {
  const field = createPlanetField(seed)
  const spacing = VOXEL_WORLD_SIZE / (tuning.grid.resolution - 1)
  // Match PlanetWorld's nearest-sample density reads without constructing and meshing a second world.
  const snap = (value: number, centered: boolean) => Math.round((value + (centered ? HALF : 0)) / spacing) * spacing - (centered ? HALF : 0)
  const world = { densityAt: (x: number, y: number, z: number) => field(snap(x, true), snap(y, false), snap(z, true)) }
  const burrows = burrowSites(seed).filter(burrow => burrowOpen(world, burrow))
  const homes = residentHomeSites(world, seed).filter(home => burrows.every(burrow => distance(home, burrow.pocket) >= rules.minHomeSpacing))
  const rolled = Math.round(temperamentFor(seed).population * surfaceOf(seed).population
    * (rules.initialCount[0] + hashSeed(`${seed}:residents:count`) % (rules.initialCount[1] - rules.initialCount[0] + 1)))
  const surfaceCount = Math.max(0, Math.min(homes.length, Math.max(rolled, burrows.length) - burrows.length))
  return [
    ...burrows.map((burrow, index) => makeResident(seed, index, burrow.pocket, burrow)),
    ...homes.slice(0, surfaceCount).map((home, index) => makeResident(seed, burrows.length + index, home, null)),
  ]
}

// `blocked` is the point that must be open ground at the end of the walk; it is `final` unless the caller says otherwise.
function walkSurface(world: World, from: Vec3, toward: Vec3, final: Vec3, blocked: Vec3 = final) {
  const a = unit(from), b = unit(toward)
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b))))
  const steps = Math.max(1, Math.ceil(angle * Math.max(Math.hypot(...from), Math.hypot(...toward)) / rules.pathStep))
  const points: Vec3[] = []
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps
    const sin = Math.sin(angle)
    const direction = sin < 1e-5 ? a : unit(add(scale(a, Math.sin((1 - t) * angle) / sin), scale(b, Math.sin(t * angle) / sin)))
    const ground = groundRadius(world, direction)
    if (!ground) return null
    const point = scale(direction, ground + rules.surfaceLift)
    if (solid(world, point)) return null
    // D-083: nor may the straight step between two route points pass through rock (a cliff edge, a pit rim). The first
    // step starts from where the creature sits, which may be sunk in its own home, so it is not checked.
    const previous = points.at(-1)
    if (previous && solid(world, mix(previous, point, 0.5))) return null
    points.push(point)
  }
  if (solid(world, blocked)) return null
  points.push(final)
  return points
}

function throughTunnel(burrow: Burrow, fromMouth: boolean) {
  const steps = Math.max(2, Math.ceil(distance(burrow.mouth, burrow.pocket) / rules.pathStep))
  const points: Vec3[] = []
  for (let i = 1; i <= steps; i += 1) points.push(mix(burrow.mouth, burrow.pocket, fromMouth ? i / steps : 1 - i / steps))
  return points
}

// D-068: a visitor's walk ends on the surface point of its new home. The sunk pose it then takes is below ground by design,
// so only a native's route (unchanged) is rejected when that pose is solid.
// D-075: a walk that follows a worn road when one is close and not a long way round, else the straight one.
function walkRoad(world: World, state: RunState, from: Vec3, toward: Vec3, final: Vec3, blocked: Vec3 = final) {
  const via = roadRoute(world, state, from, toward)
  if (via) {
    const points: Vec3[] = []
    let at = from
    for (const node of via) {
      const lifted = scale(unit(node), Math.hypot(...node) + rules.surfaceLift)
      const leg = walkSurface(world, at, lifted, lifted)
      if (!leg) { points.length = 0; break }
      points.push(...leg)
      at = lifted
    }
    const last = points.length ? walkSurface(world, at, toward, final, blocked) : null
    if (last) return [...points, ...last]
  }
  return walkSurface(world, from, toward, final, blocked)
}

function routeTo(world: World, state: RunState, from: Vec3, home: Home, burrowId: string | null, leavingId: string | null, visitor = false) {
  const seed = state.seed
  const leaving = findBurrow(seed, leavingId)
  const exit = leaving && leaving.id !== burrowId ? throughTunnel(leaving, false) : []
  const start = exit.at(-1) ?? from
  const burrow = findBurrow(seed, burrowId)
  if (!burrow) {
    const walk = walkRoad(world, state, start, home, poseAt(home, 'hiding'), visitor ? home : undefined)
    return walk ? [...exit, ...walk] : null
  }
  const outside = walkRoad(world, state, start, burrow.mouth, burrow.mouth)
  if (!outside) return null
  const tunnel = throughTunnel(burrow, true)
  tunnel[tunnel.length - 1] = burrowPose(burrow, 'hiding')
  return [...exit, ...outside, ...tunnel]
}

// D-051: nearby occupied homes make a candidate more attractive, without overriding habitat constraints.
export function homePreferenceScore(candidate: Home, origin: Vec3, companionHomes: readonly Home[], bonus: number = rules.companionBonus) {
  const companions = companionHomes.filter(home => distance(home, candidate) <= rules.companionRadius).length
  return companions * bonus - distance(candidate, origin) * rules.distanceCost
}

interface Destination { home: Home; burrowId: string | null }

// D-054: a free burrow outranks open ground, but an occupied burrow is never a choice.
function destinations(world: World, state: RunState, resident: Resident, residents: Resident[], wander: boolean): Destination[] {
  const origin = resident.home ?? resident.position
  const claimed = residents.filter(other => other.id !== resident.id && other.home).map(other => other.home!)
  const taken = new Set(residents.filter(other => other.id !== resident.id && other.burrowId).map(other => other.burrowId!))
  const burrows: Destination[] = []
  for (const burrow of burrowSites(state.seed)) {
    if (taken.has(burrow.id) || burrow.id === resident.burrowId) continue
    if (disturbanceAt(state.habitat, burrow.pocket) >= rules.quietLevel || !burrowOpen(world, burrow)) continue
    if (claimed.some(home => distance(home, burrow.pocket) < rules.minHomeSpacing)) continue
    burrows.push({ home: burrow.pocket, burrowId: burrow.id })
  }
  const seen = new Set<string>()
  const surface: Destination[] = []
  const edited = state.habitat.candidates.map(candidate => surfacePoint(world, candidate))
  for (const candidate of [...residentHomeSites(world, state.seed), ...edited]) {
    const key = candidate.map(value => value.toFixed(3)).join(',')
    if (seen.has(key)) continue
    seen.add(key)
    if (distance(candidate, origin) < rules.minHomeSpacing) continue
    if (disturbanceAt(state.habitat, candidate) >= rules.quietLevel) continue
    if (!isValidHome(world, candidate, claimed)) continue
    surface.push({ home: candidate, burrowId: null })
  }
  const { companionBonus, burrowBonus } = temperamentOf(resident.species)
  // D-069: a visitor leans toward ground that suits its species, such as a patch laid for it.
  const pull = (destination: Destination) => resident.origin !== state.seed && suits(state, resident.species, destination.home) ? tuning.migration.fitPull : 0
  const score = (destination: Destination) => homePreferenceScore(destination.home, origin, claimed, companionBonus) + (destination.burrowId ? burrowBonus : 0) + pull(destination)
  const ordered = [...burrows, ...surface].sort((a, b) => score(b) - score(a)
    || distance(a.home, origin) - distance(b.home, origin)
    || a.home[0] - b.home[0] || a.home[1] - b.home[1] || a.home[2] - b.home[2])
  if (!wander) {
    const nearby = ordered.filter(destination => distance(destination.home, origin) <= rules.search.radius)
    return nearby.length ? nearby : ordered
  }
  const hole = ordered.find(destination => destination.burrowId && distance(destination.home, origin) <= rules.search.radius)
  if (hole) return [hole]
  const stroll = ordered.filter(destination => !destination.burrowId && distance(destination.home, origin) <= rules.search.radius)
  if (!stroll.length) return []
  // D-068: a visitor looking for better ground goes to the best place it knows; a native just wanders.
  const turn = resident.origin !== state.seed ? 0 : hashSeed(`${resident.id}:${state.habitat.tick}:wander`) % stroll.length
  return [stroll[turn]]
}

/** Where a resident searching now would go: the home it would choose, with the way there (null if none). */
export const homeItWouldFind = (world: World, state: RunState, resident: Resident) => nearestHome(world, state, resident, state.residents)

function nearestHome(world: World, state: RunState, resident: Resident, residents: Resident[], wander = false) {
  for (const destination of destinations(world, state, resident, residents, wander)) {
    const path = routeTo(world, state, resident.position, destination.home, destination.burrowId, resident.burrowId, resident.origin !== state.seed)
    if (path) return { ...destination, path }
  }
  return null
}

function moveToward(position: Vec3, target: Vec3, speed: number) {
  const gap = distance(position, target)
  if (gap <= speed) return { position: target, arrived: true }
  return { position: add(position, scale(add(target, scale(position, -1)), speed / gap)), arrived: false }
}

/**
 * D-126: a free place near enough that is clearly better for this resident than its home, with the way there; or null.
 * Better is measured by its comfort score's terms for the place itself (ground, home, quiet, plants), weighted as its kind
 * weighs them. Company is left out of the comparison (it still counts in comfort): neighbours that each want to be
 * elsewhere, such as solitary Sentinels, would otherwise keep moving away from one another.
 */
/**
 * D-126: what a place offers this resident: its comfort terms, weighted as its kind weighs them. Company counts for a
 * kind that seeks company (Facets come to others); for a solitary kind it is left out, or neighbours that each want to
 * be alone (Sentinels) would keep moving away from one another.
 */
export function placeValue(state: RunState, resident: Resident, home: Home, burrowId: string | null, residents: Resident[] = state.residents) {
  const { weights, solitary } = speciesHabitat[resident.species]
  const t = siteTerms(state, { ...resident, home, burrowId, homeValid: true }, residents)
  return weights.fit * t.fit + weights.stable * t.stable + weights.quiet * t.quiet + weights.plants * t.plants + (solitary ? 0 : weights.company * t.company)
}

export function betterHome(world: World, state: RunState, resident: Resident, residents: Resident[]) {
  if (!resident.home) return null
  const { radius, betterBy } = rules.relocate
  const value = (home: Home, burrowId: string | null) => placeValue(state, resident, home, burrowId, residents)
  const here = value(resident.home, resident.burrowId)
  let best: (Destination & { score: number }) | null = null
  for (const destination of destinations(world, state, resident, residents, false)) {
    if (distance(destination.home, resident.home) > radius) continue
    const score = value(destination.home, destination.burrowId)
    if (score >= here + betterBy && (!best || score > best.score)) best = { ...destination, score }
  }
  if (!best) return null
  // Its walk is checked to the new home's surface point, as a visitor's is (D-068): the sunk pose it then takes is below
  // ground by design, and a native's own check would reject every open home for it.
  const path = routeTo(world, state, resident.position, best.home, best.burrowId, resident.burrowId, true)
  return path ? { ...best, path, from: here } : null
}

/** D-126: the free places a resident would weigh against its home (the same list it searches). */
export function freePlaces(world: World, state: RunState, resident: Resident) {
  if (!resident.home) return []
  return destinations(world, state, resident, state.residents, false).filter(d => distance(d.home, resident.home!) <= rules.relocate.radius)
}

function beginSearch(world: World, state: RunState, resident: Resident, residents: Resident[], wander = false) {
  const found = nearestHome(world, state, resident, residents, wander)
  if (found) return { ...resident, home: found.home, burrowId: found.burrowId, homeValid: true, path: found.path, state: 'moving' as const, searchRetries: 0 }
  if (wander) return resident
  // D-083: from an open burrow it climbs out along its tunnel and searches from the mouth; it is never lifted through rock.
  const leaving = findBurrow(state.seed, resident.burrowId)
  if (leaving && burrowOpen(world, leaving)) {
    const mouth = add(leaving.mouth, scale(unit(leaving.mouth), rules.surfaceLift))
    return { ...resident, home: null, burrowId: null, homeValid: false, peek: null, path: [...throughTunnel(leaving, false), mouth],
      state: 'searching' as const, searchRetries: Math.min(rules.maxSearchRetries, resident.searchRetries + 1),
      nextCheck: state.habitat.tick + rules.searchRetryTicks }
  }
  // Out in the open it stays where it stands; only one sunk in its own shallow home steps up onto the ground above it.
  const ground = surfacePoint(world, resident.home ?? resident.position)
  return { ...resident, home: null, burrowId: null, homeValid: false, peek: null, path: [],
    position: solid(world, resident.position) ? add(ground, scale(unit(ground), rules.surfaceLift)) : resident.position, state: 'searching' as const,
    searchRetries: Math.min(rules.maxSearchRetries, resident.searchRetries + 1),
    nextCheck: state.habitat.tick + rules.searchRetryTicks }
}

function stepResident(world: World, state: RunState, resident: Resident, residents: Resident[]): Resident {
  // A Sentinel the player called on the Star Poacher: systems/poacher.ts moves it until it is home again.
  if (resident.onDuty) return resident
  let r = { ...resident, path: [...resident.path] }
  const tick = state.habitat.tick
  const nature = temperamentOf(r.species)
  if (r.state === 'moving') {
    const target = r.path[0]
    if (!target) return { ...r, state: 'hiding', position: poseFor(state.seed, r, 'hiding'), quietTicks: 0, nextWander: tick + nature.wanderEvery }
    const step = moveToward(r.position, target, nature.speed)
    r.position = step.position
    if (step.arrived) r.path = r.path.slice(1)
    if (r.path.length === 0) {
      r.state = 'hiding'; r.position = poseFor(state.seed, r, 'hiding'); r.quietTicks = 0; r.disturbedTicks = 0
      r.lastMoveTick = tick; r.nextCheck = tick; r.nextWander = tick + nature.wanderEvery
    }
    return r
  }

  const here = r.home ?? r.position
  const level = disturbanceAt(state.habitat, here)
  r.disturbedTicks = level > nature.retreatLevel ? r.disturbedTicks + 1 : Math.max(0, r.disturbedTicks - 2)
  r.quietTicks = level < rules.quietLevel ? r.quietTicks + 1 : 0
  const due = tick >= r.nextCheck
  if (r.state === 'searching') {
    // Still climbing out of the burrow it lost: walk that first.
    if (r.path.length) {
      const step = moveToward(r.position, r.path[0], nature.speed)
      return { ...r, position: step.position, path: step.arrived ? r.path.slice(1) : r.path }
    }
    if (!due || r.searchRetries >= rules.maxSearchRetries) return r
    return beginSearch(world, state, r, residents)
  }
  if (due) {
    r.nextCheck = tick + rules.checkEvery
    const occupied = residents.filter(other => other.id !== r.id && other.home).map(other => other.home!)
    const burrow = findBurrow(state.seed, r.burrowId)
    r.homeValid = burrow ? burrowOpen(world, burrow) && !shaved(world, burrow.mouth) : !!r.home && isValidHome(world, r.home, occupied)
    if (!r.homeValid) return beginSearch(world, state, r, residents)
  }
  // Leave ongoing work instead of waiting in place. A taken burrow stays taken.
  // D-095: a species that stands its ground does not leave; blocked for that long, it goes on strike where it is.
  if (r.disturbedTicks >= nature.fleeTicks && tick - r.lastMoveTick >= rules.cooldownTicks) {
    if (!nature.stand) return beginSearch(world, state, r, residents)
    r.state = 'hiding'
  }
  // D-126: a calm resident not at ease, now and then (each on its own beat), weighs the free places nearby; a clearly
  // better one wins it over.
  const { every, below } = rules.relocate
  if (r.homeValid && r.comfort < below && r.disturbedTicks === 0 && tick - r.lastMoveTick >= rules.relocate.cooldown
    && (tick + hashSeed(`${r.id}:relocate`)) % every === 0) {
    const better = betterHome(world, state, r, residents)
    if (better) return { ...r, home: better.home, burrowId: better.burrowId, homeValid: true, peek: null, path: better.path, state: 'moving', searchRetries: 0, lastMoveTick: tick }
  }
  // A visitor that is content where it is stays put; one that is not may go looking (D-068).
  const content = r.origin !== state.seed && r.comfort >= tuning.migration.keepAbove
  if (!r.burrowId && r.state === 'peeking' && r.disturbedTicks === 0 && tick >= r.nextWander && !content) {
    r.nextWander = tick + nature.wanderEvery
    const strolling = beginSearch(world, state, r, residents, true)
    if (strolling !== r) return strolling
  }
  if (level > nature.retreatLevel && !nature.stand) r.state = 'hiding'
  else if (r.state === 'hiding' && r.quietTicks >= nature.quietTicks) r.state = 'peeking'
  if (r.home) {
    const pose = r.state === 'hiding' || r.state === 'peeking' ? r.state : 'peeking'
    r.peek = poseFor(state.seed, r, 'peeking')
    r.position = moveToward(r.position, poseFor(state.seed, r, pose), nature.speed).position
  }
  return r
}

export function stepResidents(world: World, store: Store) {
  const state = store.getState()
  const tick = state.habitat.tick + 1
  const sources = state.habitat.sources.map(source => ({ ...source, level: source.level * rules.disturbance.decay }))
    .filter(source => source.level > 0.01)
  const next = { ...state, habitat: { ...state.habitat, tick, sources } }
  const residents: Resident[] = []
  for (const resident of state.residents) {
    residents.push(stepResident(world, next, resident, [...residents, ...state.residents.slice(residents.length + 1)]))
  }
  store.setState({ habitat: next.habitat, residents })
  recordPitResidents(store)
}

// D-046: removed support ejects a sunk resident; added terrain carries it outward to the new surface.
export function reconcileResidentsAfterGroundChange(world: World, store: Store, center: Vec3, radius: number) {
  recordPitResidents(store)
  const current = store.getState().residents
  const occupiedFor = (id: string) => current.filter(other => other.id !== id && other.home).map(other => other.home!)
  const seed = store.getState().seed
  const residents = current.map(resident => {
    const anchor = resident.home ?? resident.position
    if (distance(anchor, center) > radius + rules.bodyRadius * resident.size) return resident
    if (resident.burrowId) {
      const burrow = findBurrow(seed, resident.burrowId)
      if (burrow && burrowOpen(world, burrow)) return resident
      const opening = surfacePoint(world, anchor)
      return { ...resident, burrowId: null, home: null, homeValid: false, peek: null, path: [], state: 'searching' as const,
        position: add(opening, scale(unit(opening), rules.surfaceLift)), searchRetries: 0,
        nextCheck: store.getState().habitat.tick }
    }
    const surface = surfacePoint(world, anchor)
    const delta = Math.hypot(...surface) - Math.hypot(...anchor)
    if (resident.home && delta > STEP / 4 && isValidHome(world, surface, occupiedFor(resident.id))) {
      const state = resident.state === 'peeking' ? 'peeking' : 'hiding'
      return { ...resident, home: surface, homeValid: true, peek: poseAt(surface, 'peeking'),
        position: poseAt(surface, state), searchRetries: 0 }
    }
    if (!resident.home || delta < -STEP / 4 || !isValidHome(world, resident.home, occupiedFor(resident.id))) {
      return { ...resident, home: null, homeValid: false, peek: null, path: [], state: 'searching' as const,
        position: add(surface, scale(unit(surface), rules.surfaceLift)), searchRetries: 0,
        nextCheck: store.getState().habitat.tick }
    }
    return resident.state === 'searching'
      ? { ...resident, searchRetries: 0, nextCheck: store.getState().habitat.tick }
      : resident
  })
  if (residents.some((resident, index) => resident !== current[index])) store.setState({ residents })
}

// D-068: where a visitor first stands: a seeded point on the ground. It searches for a home from here.
export function arrivalSpot(world: World, creatureId: string, arrivals: number): Vec3 {
  const h = hashSeed(`${creatureId}:arrive:${arrivals}`)
  const y = ((h % 2001) / 1000) - 1
  const angle = (((h >>> 11) % 6283) / 1000)
  const ring = Math.sqrt(1 - y * y)
  const ground = surfacePoint(world, [Math.cos(angle) * ring, y, Math.sin(angle) * ring])
  return add(ground, scale(unit(ground), rules.surfaceLift))
}

export function residentSummary(residents: Resident[]) {
  return {
    total: residents.length,
    peeking: residents.filter(resident => resident.state === 'peeking').length,
    hiding: residents.filter(resident => resident.state === 'hiding').length,
    moving: residents.filter(resident => resident.state === 'moving').length,
    searching: residents.filter(resident => resident.state === 'searching').length,
  }
}
