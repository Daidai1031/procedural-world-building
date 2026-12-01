import { tuning } from '../config/tuning'
import { residentSpecies } from '../content/residents'
import { planetSpecies } from './residents'
import { experiences, satisfactionReasons, type HistoryLine, type Reason } from './satisfaction'
import type { Resident, RunState } from '../state/runState'
import { plantKind, plantStage, type Structure } from './structures'
import { vegetation } from '../content/vegetation'
import { hashSeed } from '../world/planet'
import { add, distance, dot, HALF, scale, unit, type Vec3 } from './geometry'
import { actorName, formatClock, pitAt, type Pit } from './history'
import { materials } from '../content/materials'
import { currentVisit, goodsCount, takenByPlanet, totalTaken, type Goods, type PoacherLedger, type PoacherVisit } from './poacherLedger'
import type { PoacherBody } from './poacher'

const visit = tuning.drifter.visit

export interface VisitPose {
  feet: Vec3
  heading: Vec3
  shown: boolean
  /** D-107: the Drifter is sitting, so another player's visit can show it. */
  sitting?: boolean
}

export type AudienceManner = 'follow' | 'watch'
export interface AudiencePlace {
  id: string
  manner: AudienceManner
  /** Unit direction from the planet center through the spot where this resident should stand. */
  direction: Vec3
}

export interface FieldFact { label: string; value: string }
export interface FieldCard {
  id: string
  kicker: string
  title: string
  body: string
  /** D-082: the record behind it, one line each: when it appeared, who made it, how it is doing. */
  facts?: FieldFact[]
  /** D-099: why a resident is as satisfied as it is, one line per term of its score. */
  reasons?: Reason[]
  /** D-099: what a resident has been through, oldest first, ending with how it is now. */
  history?: HistoryLine[]
  /** D-113: something the visitor can do about what the card shows. */
  action?: { id: 'call-sentinel'; label: string; hint: string; enabled: boolean }
}

export type FieldKind = 'resident' | 'plant' | 'antenna' | 'poacher'
export interface FieldTarget {
  id: string
  kind: FieldKind
  /** D-082: the structure itself, for its record. */
  structure?: Structure
  position: Vec3
  manner?: AudienceManner | 'home'
  stage?: number
  /** D-068: the whole creature, so a visitor's card can say where it is from and how it feels. */
  creature?: Resident
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

// Nearest residents come to the Drifter. A stable third of them walk behind him; the rest stand in a ring and watch.
// Membership uses each resident's simulated position, so they drift home again once he walks out of `notice`.
export function audiencePlaces(residents: readonly { id: string; position: Vec3 }[], pose: VisitPose): AudiencePlace[] {
  const up = unit(pose.feet)
  const along = dot(pose.heading, up)
  const forward = unit([pose.heading[0] - up[0] * along, pose.heading[1] - up[1] * along, pose.heading[2] - up[2] * along])
  if (Math.hypot(...forward) < 1e-6) return []
  const right = unit(cross(up, forward))
  const near = residents
    .map((resident) => ({ ...resident, gap: distance(resident.position, pose.feet) }))
    .filter((resident) => resident.gap <= visit.notice)
    .sort((a, b) => a.gap - b.gap || (a.id < b.id ? -1 : 1))
    .slice(0, visit.audience)
  const followers = near.filter((resident) => hashRole(resident.id) === 'follow').slice(0, visit.follow.length)
  const following = new Set(followers.map((resident) => resident.id))
  const watchers = near.filter((resident) => !following.has(resident.id))
  const place = (rightN: number, forwardN: number): Vec3 =>
    unit(add(pose.feet, add(scale(right, rightN), scale(forward, forwardN))))
  return [
    ...followers.map((resident, index) => {
      const [x, z] = visit.follow[index]
      return { id: resident.id, manner: 'follow' as const, direction: place(x, z) }
    }),
    ...watchers.map((resident, index) => {
      // Centered on straight behind (−forward). The arc stays in the rear, so nobody walks up to his face.
      const span = Math.PI * 0.9
      const angle = -Math.PI / 2 + (index - (watchers.length - 1) / 2) * (span / Math.max(watchers.length, 1))
      return {
        id: resident.id, manner: 'watch' as const,
        direction: place(Math.cos(angle) * visit.watchRadius, Math.sin(angle) * visit.watchRadius),
      }
    }),
  ]
}

const hashRole = (id: string): AudienceManner => hashSeed(`${id}:visit`) % 3 === 0 ? 'follow' : 'watch'

// Distance along a unit ray to a sphere, or null when the sphere is missed or behind the origin.
export function rayDistance(origin: Vec3, direction: Vec3, center: Vec3, radius: number): number | null {
  const dir = unit(direction)
  const w: Vec3 = [origin[0] - center[0], origin[1] - center[1], origin[2] - center[2]]
  const b = dot(w, dir)
  const c = dot(w, w) - radius * radius
  const disc = b * b - c
  if (disc < 0) return null
  const root = Math.sqrt(disc)
  if (-b - root > 1e-3) return -b - root
  if (-b + root > 1e-3) return -b + root
  return null
}

export function pickFieldTarget(origin: Vec3, direction: Vec3, targets: readonly FieldTarget[], range: number,
  occluder?: { position: Vec3; radius: number } | null): FieldTarget | null {
  const block = occluder ? rayDistance(origin, direction, occluder.position, occluder.radius) : null
  let best: FieldTarget | null = null
  let bestT = range
  for (const target of targets) {
    const t = rayDistance(origin, direction, target.position, visit.pickRadius[target.kind])
    if (t == null || t >= bestT || (block != null && t > block)) continue
    best = target
    bestT = t
  }
  return best
}

const plantNames = ['Sprout', 'Young growth', 'Mature stand']
// The number a person would give it: ids count from zero, people from one.
const numberOf = (id: string) => { const match = /(\d+)$/.exec(id); return match ? Number(match[1]) + 1 : null }
const when = (tick: number | undefined) => tick === undefined ? 'Before records began' : formatClock(tick)

function structureFacts(structure: Structure | undefined, verb: string): FieldFact[] {
  if (!structure) return []
  return [
    { label: verb, value: when(structure.bornAt) },
    { label: 'By', value: structure.by ? actorName(structure.by) : 'Unknown' },
  ]
}

/** D-099: what a resident's satisfaction is judged from, so its card can say why. */
export interface CardSite { state: Pick<RunState, 'seed' | 'habitat' | 'patches' | 'structures'>; residents: readonly Resident[] }

export function fieldCardFor(target: FieldTarget, seed: string, nameOf: (seed: string) => string = id => id, site?: CardSite): FieldCard {
  if (target.kind === 'plant') {
    const grown = target.structure?.grownAt ?? []
    const number = numberOf(target.id)
    return {
      id: target.id, kicker: `Vegetation · ${vegetation[plantKind(seed, target.id)].name}${number ? ` · plant ${number}` : ''}`,
      title: plantNames[target.stage ?? 0] ?? plantNames[2],
      body: 'A Gardener sows the first ones; after that they seed the ground themselves.',
      facts: [
        ...structureFacts(target.structure, 'Appeared'),
        ...plantNames.slice(1).map((name, index) => ({ label: `Became ${name.toLowerCase()}`,
          value: grown[index] !== undefined ? formatClock(grown[index]) : (target.stage ?? 0) > index ? 'Before records began' : 'Not yet' })),
      ],
    }
  }
  if (target.kind === 'antenna') {
    return {
      id: target.id, kicker: 'Signal tower', title: 'Lattice mast',
      body: 'Three legs, a dish and a blinking lamp. Broadcasts leave the planet from towers like this.',
      facts: structureFacts(target.structure, 'Raised'),
    }
  }
  const species = residentSpecies[target.creature?.species ?? planetSpecies(seed)]
  const kicker = target.manner === 'follow' ? 'Following the Drifter'
    : target.manner === 'watch' ? 'Watching the Drifter' : target.creature && target.creature.life !== 'native' ? 'Visitor' : 'Native life'
  const creature = target.creature
  const number = numberOf(creature?.creatureId ?? target.id)
  const facts: FieldFact[] = creature ? [
    { label: 'Resident', value: `No. ${number ?? '?'}${creature.origin !== seed ? ` of ${nameOf(creature.origin)}` : ''}` },
    { label: 'Satisfaction', value: `${Math.round(creature.comfort * 100)}%` },
  ] : []
  return { id: target.id, kicker, title: species.name, body: species.nature, facts,
    reasons: creature && site ? satisfactionReasons(site.state, creature, site.residents) : undefined,
    history: creature ? experiences(creature, seed, nameOf) : undefined }
}

const goodsWords = (goods: Goods) => {
  // The cast keeps this typed the same when @theatre/core's global Object.entries overload is in the program (D-119).
  const parts = (Object.entries(goods) as [string, number | undefined][]).filter(([, amount]) => (amount ?? 0) > 0)
    .map(([key, amount]) => key === 'ore' ? `${amount} ore` : `${amount} ${materials[key as keyof typeof materials].name.toLowerCase()}`)
  return parts.length ? parts.join(', ') : 'nothing'
}

const endWords: Record<NonNullable<PoacherVisit['how']>, string> = {
  sailed: 'Left in his own craft.',
  'caught-by-patrol': 'A Nut Sentinel spotted him and a cart took him away.',
  'caught-by-player': 'You caught him and a cart took him away.',
  'slipped-away': 'Slipped away before a cart could reach him.',
}

// D-113: the Star Poacher's card. Everything on it is read from his record; nothing is made up when it is opened.
export function poacherCard(ledger: PoacherLedger, body: PoacherBody | null, reach: boolean, nameOf: (seed: string) => string = id => id,
  call: { sentinelHere: boolean; busy: boolean } = { sentinelHere: false, busy: false }): FieldCard {
  const planetWords = Object.entries(takenByPlanet(ledger)).map(([seed, goods]) => `${nameOf(seed)}: ${goodsWords(goods)}`)
  const history: HistoryLine[] = []
  history.push({ text: ledger.firstSeen ? 'Arrived from beyond the charted system.' : 'No one has seen him yet.' })
  for (const visit of ledger.visits) {
    history.push({ when: formatClock(visit.arrivedAt), text: `Landed on ${nameOf(visit.planet)}.` })
    if (goodsCount(visit.taken) > 0) history.push({ text: `Took ${goodsWords(visit.taken)}.` })
    if (visit.leftAt !== null && visit.how) history.push({ when: formatClock(visit.leftAt), text: endWords[visit.how] })
  }
  const here = currentVisit(ledger)
  history.push({ text: here ? `Now: on ${nameOf(here.planet)}${body?.seizedBy ? ', waiting for a cart.' : '.'}` : ledger.place.kind === 'space' ? 'Now: in outer space.' : 'Now: nowhere yet.' })
  const caught = body?.seizedBy
  return {
    id: ledger.id, kicker: 'Visitor · Poacher', title: 'The Star Poacher',
    body: 'He is quite sure the planet will not mind. He takes what no one has dug yet, and leaves the hole.',
    facts: [
      { label: 'Carrying now', value: goodsWords(ledger.carried) },
      { label: 'Taken in all', value: goodsWords(totalTaken(ledger)) },
      ...planetWords.map((value, index) => ({ label: index === 0 ? 'By planet' : '', value })),
      { label: 'Caught so far', value: String(ledger.arrests) },
      ...(goodsCount(ledger.confiscated) > 0 ? [{ label: 'Confiscated', value: goodsWords(ledger.confiscated) }] : []),
    ],
    history,
    // 2026-11-29: the player calls a Nut Sentinel, which comes and holds him; where none lives, the cart brings one.
    action: body && !caught ? {
      id: 'call-sentinel', label: call.busy ? 'A Sentinel is on its way' : 'Call a Sentinel', enabled: reach && !call.busy && !body.pending,
      hint: call.busy ? 'Stay close and watch.' : !reach ? 'Come closer to call one and watch.'
        : call.sentinelHere ? 'A Nut Sentinel lives here. It will come and hold him.' : 'No Sentinel lives here. The cart will bring one.',
    } : undefined,
  }
}

// D-082: a pit's card reads its record: when it was dug, by whom, and who has filled it since.
export function pitCard(pit: Pit, seed?: string, nameOf: (seed: string) => string = id => id): FieldCard {
  const dug = pit.lastAt - pit.firstAt >= tuning.clock.ticksPerMinute
    ? `${formatClock(pit.firstAt)} to ${formatClock(pit.lastAt).split(' · ')[1]}` : formatClock(pit.firstAt)
  return {
    id: pit.id, kicker: `Ground record · pit ${numberOf(pit.id) ?? ''}`.trim(), title: pit.fills.length ? 'Filled pit' : 'Open pit',
    body: pit.fills.length ? 'Ground was taken out here, and later put back.' : 'Ground was taken out here, and nobody has put it back.',
    facts: [
      { label: 'Dug', value: dug },
      { label: 'Dug by', value: pit.dugBy.map(actorName).join(', ') },
      { label: 'Cuts', value: String(pit.digs) },
      { label: 'Lived here', value: pit.residents?.length ? pit.residents.map(resident =>
        `${residentSpecies[resident.species].name} · No. ${numberOf(resident.creatureId) ?? '?'}${resident.origin !== seed ? ` of ${nameOf(resident.origin)}` : ''}`
      ).join(', ') : 'None recorded' },
      ...(pit.fills.length ? pit.fills.map(fill => ({ label: 'Filled', value: `${actorName(fill.by)} · ${formatClock(fill.at)}` }))
        : [{ label: 'Filled', value: 'Never' }]),
    ],
  }
}

// Where a ray first meets solid ground, by marching the density field and refining the crossing.
export function groundHit(origin: Vec3, direction: Vec3, densityAt: (x: number, y: number, z: number) => number, range: number) {
  const dir = unit(direction)
  const solid = (t: number) => densityAt(origin[0] + dir[0] * t, origin[1] + dir[1] * t + HALF, origin[2] + dir[2] * t) < 0
  const step = 0.01
  for (let t = step; t <= range; t += step) {
    if (!solid(t)) continue
    let low = t - step, high = t
    for (let i = 0; i < 6; i += 1) { const mid = (low + high) / 2; if (solid(mid)) high = mid; else low = mid }
    return { distance: high, point: add(origin, scale(dir, high)) }
  }
  return null
}

function structureCenter(structure: Structure): Vec3 {
  return add(structure.position, scale(structure.normal, structure.kind === 'antenna' ? 0.2 : 0.06))
}

// What a click can land on: residents where they are drawn, plants and towers on their anchors, and the Drifter's
// chest as an occluder so a click on him does not open whoever is standing behind.
export function inspectVisit(origin: Vec3, direction: Vec3, input: {
  seed: string
  residents: readonly ({ id: string; position: Vec3 } & Partial<Resident>)[]
  nameOf?: (seed: string) => string
  shown: ReadonlyMap<string, Vec3>
  structures: readonly Structure[]
  tick: number
  pose: VisitPose | null
  pits?: readonly Pit[]
  /** D-099: with both, a resident's card says why it is as satisfied as it is. */
  habitat?: RunState['habitat']
  patches?: RunState['patches']
  /** D-113: the Star Poacher's body on this planet and his record. With both, he can be clicked. */
  poachers?: readonly PoacherBody[]
  ledger?: PoacherLedger
  /** A Sentinel already called on him, if any. */
  deputy?: RunState['deputy']
  densityAt?: (x: number, y: number, z: number) => number
}): FieldCard | null {
  const manners = new Map((input.pose?.shown ? audiencePlaces(input.residents, input.pose) : []).map((place) => [place.id, place.manner]))
  const targets: FieldTarget[] = [
    ...input.residents.map((resident) => ({
      id: resident.id, kind: 'resident' as const,
      position: input.shown.get(resident.id) ?? resident.position,
      manner: manners.get(resident.id) ?? 'home' as const,
      creature: resident.creatureId ? resident as Resident : undefined,
    })),
    ...input.structures.map((structure) => ({
      id: structure.id, kind: structure.kind, position: structureCenter(structure),
      stage: structure.kind === 'plant' ? plantStage(structure, input.tick) : undefined, structure,
    })),
    ...(input.ledger ? (input.poachers ?? []).filter(body => !body.aboard).map(body => ({ id: body.id, kind: 'poacher' as const, position: add(body.position, scale(unit(body.position), 0.1)) })) : []),
  ]
  const occluder = input.pose?.shown
    ? { position: add(input.pose.feet, scale(unit(input.pose.feet), visit.chest)), radius: visit.bodyRadius }
    : null
  const ground = input.densityAt ? groundHit(origin, direction, input.densityAt, visit.pickRange) : null
  const hit = pickFieldTarget(origin, direction, targets, ground ? ground.distance + Math.max(...Object.values(visit.pickRadius)) : visit.pickRange, occluder)
  const site: CardSite | undefined = input.habitat && input.patches
    ? { state: { seed: input.seed, habitat: input.habitat, patches: input.patches, structures: input.structures as Structure[] },
      residents: input.residents.filter((resident): resident is Resident => 'creatureId' in resident) } : undefined
  if (hit?.kind === 'poacher' && input.ledger) {
    const body = input.poachers?.find(candidate => candidate.id === hit.id)
    const reach = !!body && !!input.pose?.shown && distance(body.position, input.pose.feet) <= tuning.poacher.callReach
    const sentinelHere = input.residents.some(resident => 'species' in resident && resident.species === 'sentinel' && resident.life !== 'traveling')
    return poacherCard(input.ledger, body ?? null, reach, input.nameOf, { sentinelHere, busy: !!input.deputy })
  }
  if (hit) return fieldCardFor(hit, input.seed, input.nameOf, site)
  // Nothing standing there: the ground itself may remember being dug.
  const pit = ground && input.pits ? pitAt(input.pits, ground.point) : null
  return pit ? pitCard(pit, input.seed, input.nameOf) : null
}
