import type { Resident, RunState, createRunStore } from '../state/runState'
import { satisfactionReasons, type Reason } from './satisfaction'
import { tuning } from '../config/tuning'
import { placeGardener, setGardenerJob, spawnGardener, startGardener } from './gardener'
import { placeBuilder, spawnBuilder, startBuilder } from './builder'
import { distance } from './geometry'
import type { CrewKind } from './autopilot'
import type { PlanetWorld } from '../world/planet'

const words: Record<string, string> = {
  Plants: "There aren't enough plants I like near my home. Could you grow some here?",
  Quiet: "The digging and machines are too loud here. I need a little quiet.",
  Home: "My home is gone or damaged. I don't have a safe place to stay.",
  Ground: "This ground doesn't suit me. I miss the ground I grew up on.",
  Company: "I don't have the space or company I need here.",
}

export function encounterReasons(state: RunState, resident: Resident): Reason[] {
  return satisfactionReasons(state, resident, state.residents)
    .filter(reason => reason.points < reason.of)
    .sort((a, b) => (b.of - b.points) - (a.of - a.points))
}

export function encounterWords(reason: Reason): string {
  if (reason.label === 'Company') return `It's hard to feel at home. ${reason.text.replaceAll('its', 'my').replaceAll('of my kind', 'like me')}`
  return words[reason.label] ?? reason.text
}

export function sendEncounterGardener(store: ReturnType<typeof createRunStore>, world: PlanetWorld, creatureId: string): boolean {
  const state = store.getState()
  const resident = state.residents.find(resident => resident.creatureId === creatureId)
  if (!resident || state.gardeners.length >= tuning.autopilot.maxPerKind) return false
  const index = Math.max(-1, ...state.gardeners.map(robot => Number(robot.id.split('-').at(-1)))) + 1
  const robot = spawnGardener(state.seed, index)
  store.setState({ gardeners: [...state.gardeners, robot],
    loadout: { ...state.loadout, activeTool: 'auto' },
    autopilot: { ...state.autopilot, counts: { ...state.autopilot.counts, gardener: state.gardeners.length + 1 } } })
  setGardenerJob(store, 'plant')
  placeGardener(store, world, robot.id, resident.home ?? resident.position, tuning.gardener.area.default)
  return startGardener(store, robot.id)
}

export const encounterCrewLists = { miner: 'robots', gardener: 'gardeners', rigger: 'riggers', builder: 'builders' } as const

export function reduceEncounterCrew(store: ReturnType<typeof createRunStore>, creatureId: string, kind: CrewKind): boolean {
  const state = store.getState()
  const resident = state.residents.find(resident => resident.creatureId === creatureId)
  const list = encounterCrewLists[kind]
  if (!resident || !state[list].length) return false
  const anchor = resident.home ?? resident.position
  // Recall the closest working robot first; idle crew produces no new disturbance.
  const robot = [...state[list]].sort((a, b) => {
    const idle = (phase: string) => ['idle', 'paused', 'stopped'].includes(phase) ? 1 : 0
    return idle(a.phase) - idle(b.phase) || distance(a.area?.center ?? a.position, anchor) - distance(b.area?.center ?? b.position, anchor)
  })[0]
  const crew = { ...state.autopilot.crew }
  delete crew[robot.id]
  store.setState({ [list]: state[list].filter(candidate => candidate.id !== robot.id),
    autopilot: { ...state.autopilot, crew, counts: { ...state.autopilot.counts, [kind]: state[list].length - 1 } } })
  return true
}

export function sendEncounterLeveler(store: ReturnType<typeof createRunStore>, world: PlanetWorld, creatureId: string): boolean {
  const state = store.getState()
  const resident = state.residents.find(resident => resident.creatureId === creatureId)
  if (!resident || state.builders.length >= tuning.autopilot.maxPerKind) return false
  const index = Math.max(-1, ...state.builders.map(robot => Number(robot.id.split('-').at(-1)))) + 1
  const robot = spawnBuilder(state.seed, index)
  store.setState({ builders: [...state.builders, robot],
    loadout: { ...state.loadout, activeTool: 'auto' },
    autopilot: { ...state.autopilot, counts: { ...state.autopilot.counts, builder: state.builders.length + 1 } } })
  placeBuilder(store, world, robot.id, resident.home ?? resident.position, tuning.builder.area.default)
  return startBuilder(store, robot.id)
}
