import { tuning } from '../config/tuning'
import { registryFor } from '../state/planets'
import type { createRunStore } from '../state/runState'
import { distance, type Vec3 } from './geometry'
import { crewNames } from '../content/crew'

type RunStore = ReturnType<typeof createRunStore>
const rules = tuning.history

// D-082: one clock for the whole system, advanced once per background step whatever the active planet is doing.
export const worldTick = (store: RunStore) => registryFor(store).clock.getState().tick
export function advanceClock(store: RunStore) {
  const { clock } = registryFor(store)
  clock.setState({ tick: clock.getState().tick + 1 })
}

export function formatClock(tick: number) {
  const minutes = tuning.clock.startMinute + Math.floor(tick / tuning.clock.ticksPerMinute)
  const day = Math.floor(minutes / (24 * 60)) + 1
  const of = minutes % (24 * 60)
  return `Day ${day} · ${String(Math.floor(of / 60)).padStart(2, '0')}:${String(of % 60).padStart(2, '0')}`
}

// Who did it, in words. Ids are `miner-0`, `gardener-2`, `plant-14`; people count from one.
export function actorName(actor: string) {
  if (actor === 'player') return 'You, from orbit'
  if (actor === 'ground') return 'The ground itself, healing over'
  const match = /^([a-z]+)-(\d+)$/.exec(actor)
  if (!match) return actor
  const [, kind, index] = match
  if (kind === 'plant') return `Seeded by plant ${Number(index) + 1}`
  const name = kind in crewNames ? crewNames[kind as keyof typeof crewNames] : `${kind[0].toUpperCase()}${kind.slice(1)}`
  return `${name} ${Number(index) + 1}`
}

export interface PitFill { by: string; at: number }
// A hollow in the ground and its story: who dug it and when, and every hand that filled it since.
export interface Pit {
  id: string
  centre: Vec3
  radius: number
  dugBy: string[]
  firstAt: number
  lastAt: number
  digs: number
  fills: PitFill[]
}

export function recordDig(store: RunStore, centre: Vec3, radius: number, by: string) {
  const at = worldTick(store)
  store.setState(state => {
    const { pits } = state
    const open = pits.findIndex(pit => pit.radius < rules.maxRadius && distance(pit.centre, centre) <= pit.radius + rules.mergeGap)
    if (open >= 0) {
      const pit = pits[open]
      const reach = Math.min(rules.maxRadius, Math.max(pit.radius, distance(pit.centre, centre) + radius))
      const next: Pit = { ...pit, radius: reach, lastAt: at, digs: pit.digs + 1,
        dugBy: pit.dugBy.includes(by) ? pit.dugBy : [...pit.dugBy, by] }
      return { pits: pits.map((other, index) => index === open ? next : other) }
    }
    const pit: Pit = { id: `pit-${state.pitCounter}`, centre, radius, dugBy: [by], firstAt: at, lastAt: at, digs: 1, fills: [] }
    return { pits: [...pits, pit].slice(-rules.maxPits), pitCounter: state.pitCounter + 1 }
  })
}

export function recordFill(store: RunStore, centre: Vec3, radius: number, by: string) {
  const at = worldTick(store)
  const repeat = rules.repeatMinutes * tuning.clock.ticksPerMinute
  const { pits } = store.getState()
  if (!pits.some(pit => distance(pit.centre, centre) <= pit.radius + radius)) return
  store.setState({
    pits: pits.map(pit => {
      if (distance(pit.centre, centre) > pit.radius + radius) return pit
      const last = pit.fills[pit.fills.length - 1]
      if (last && last.by === by && at - last.at <= repeat) return { ...pit, fills: [...pit.fills.slice(0, -1), { by, at }] }
      return { ...pit, fills: [...pit.fills, { by, at }].slice(-rules.maxFills) }
    }),
  })
}

// The pit under a point on the ground, newest first when two overlap.
export function pitAt(pits: readonly Pit[], point: Vec3) {
  let best: Pit | null = null
  for (const pit of pits) if (distance(pit.centre, point) <= pit.radius + rules.pickSlack && (!best || pit.lastAt >= best.lastAt)) best = pit
  return best
}
