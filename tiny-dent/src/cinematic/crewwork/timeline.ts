import type { SurveyTrace } from '../../systems/surveyTrace'
import { roles, type Plan, type Role } from './crewSim'

/**
 * D-122: the B02 clock. Each robot's turn is five beats: it arrives over the area, scans (its real scan ticks), holds on
 * its first decision while the candidates it weighed are drawn and the winner lights up, works on at a stated speed-up
 * (its later decisions flash as they happen), and holds a moment on the result. Video time maps to simulation ticks
 * piecewise: a hold is a span of video at one tick.
 */
export const beats = { arrive: 0.8, scan: 0.5, decide: 2.4, result: 0.4 }
export const introSeconds = 2.2
export const outroSeconds = 2
/** The longest a robot's work is allowed on screen; it is sped up by a whole factor to fit. */
const maxWork = 3.6

export type Stage = 'intro' | 'arrive' | 'scan' | 'decide' | 'work' | 'result' | 'outro'
export interface Turn { role: Role; start: number; end: number; speed: number; work: number }
export interface Timeline { turns: Turn[]; duration: number; plan: Plan }

export function buildTimeline(plan: Plan): Timeline {
  let at = introSeconds
  const turns = roles.map(role => {
    const ticks = Math.max(0, plan.end[role] - plan.decide[role])
    const speed = Math.max(1, Math.ceil(ticks / 30 / maxWork))
    const work = ticks / 30 / speed
    const start = at
    at += beats.arrive + beats.scan + beats.decide + work + beats.result
    return { role, start, end: at, speed, work }
  })
  return { turns, duration: at + outroSeconds, plan }
}

export interface Frame {
  stage: Stage
  role: Role | null
  /** The simulation tick on screen. */
  tick: number
  /** 0..1 through the current beat. */
  beat: number
  speed: number
  /** The decision drawn, with how far its reveal has gone (0..1) and how strongly it shows (fades after it is made). */
  decision: { trace: SurveyTrace; reveal: number; strength: number; first: boolean } | null
  /** Roles whose turn has started (their cards are on screen). */
  shown: Role[]
  /** Seconds since the sequence started, and since this turn started. */
  t: number
  local: number
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

export function frameAt(timeline: Timeline, t: number): Frame {
  const { plan, turns, duration } = timeline
  t = Math.max(0, Math.min(duration, t))
  const base = { decision: null, speed: 1, t }
  if (t < introSeconds) return { ...base, stage: 'intro', role: null, tick: plan.start.miner, beat: t / introSeconds, shown: [], local: t }
  const turn = turns.find(x => t < x.end)
  if (!turn) return { ...base, stage: 'outro', role: null, tick: plan.end.rigger, beat: clamp01((t - turns[turns.length - 1].end) / outroSeconds), shown: roles, local: t - turns[turns.length - 1].end }
  const { role, speed } = turn
  const shown = roles.slice(0, roles.indexOf(role) + 1)
  const local = t - turn.start
  const start = plan.start[role], decide = plan.decide[role], end = plan.end[role]
  // At its first decision a robot may survey more than once (the Leveler looks for holes, then bumps): show the one that chose.
  const atDecide = plan.traces.filter(x => x.role === role && x.tick === decide)
  const first = (atDecide.find(x => x.trace.chosen) ?? atDecide[atDecide.length - 1])?.trace ?? null
  const marks = [beats.arrive, beats.arrive + beats.scan, beats.arrive + beats.scan + beats.decide, beats.arrive + beats.scan + beats.decide + turn.work]
  if (local < marks[0]) return { ...base, stage: 'arrive', role, tick: start, beat: local / beats.arrive, shown, local, speed }
  if (local < marks[1]) {
    const k = (local - marks[0]) / beats.scan
    return { ...base, stage: 'scan', role, tick: Math.round(start + (decide - start) * k), beat: k, shown, local, speed }
  }
  if (local < marks[2]) {
    const k = (local - marks[1]) / beats.decide
    return { ...base, stage: 'decide', role, tick: decide, beat: k, shown, local, speed,
      decision: first && { trace: first, reveal: clamp01(k / 0.75), strength: 1, first: true } }
  }
  if (local < marks[3]) {
    const k = turn.work > 0 ? (local - marks[2]) / turn.work : 1
    const tick = Math.round(decide + (end - decide) * k)
    // The latest decision at or before this tick: the first one fades out, later ones flash and fade.
    const latest = [...plan.traces].reverse().find(x => x.role === role && x.tick <= tick && x.tick >= decide)
    const age = latest ? (tick - latest.tick) / 30 / speed : Infinity
    const strength = latest ? clamp01(1 - age / 1.1) : 0
    return { ...base, stage: 'work', role, tick, beat: k, shown, local, speed,
      decision: latest && strength > 0 ? { trace: latest.trace, reveal: 1, strength, first: latest.tick === decide } : null }
  }
  return { ...base, stage: 'result', role, tick: end, beat: (local - marks[3]) / beats.result, shown, local, speed }
}

/**
 * D-125/D-126: the B03 clock, from the end of B02, one story. A newcomer steps off the train and settles alone while the
 * camera comes to it (approach); the five terms of
 * its comfort are read in turn and Plants is kept (terms); the Gardener plants by a free place nearby (planting); time
 * passes while the resident weighs that place against its home (search); it moves there (move); and the Gardener plants
 * on round its new home while its comfort follows (settle). Ticks are held at the robots' end through the first two
 * beats; each later beat plays its stretch of the run at a whole speed-up and holds on its last tick.
 */
export const residentBeats = { approach: 3.4, terms: 5, planting: 3, search: 2.2, move: 3, settle: 5 }
export type ResidentStage = keyof typeof residentBeats
export interface ResidentFrame { stage: ResidentStage; beat: number; tick: number; speed: number; local: number }
export const residentSeconds = Object.values(residentBeats).reduce((a, b) => a + b, 0)

export function residentFrameAt(plan: Plan, local: number): ResidentFrame {
  const { land, start, planted, end } = plan.resident
  const moved = plan.resident.moved ?? end, arrived = plan.resident.arrived ?? end
  local = Math.max(0, Math.min(residentSeconds, local))
  const speedOf = (ticks: number, seconds: number) => Math.max(1, Math.ceil(ticks / 30 / seconds))
  // Each played beat: from tick a to tick b, fitting in all but a little of the beat.
  const spans: Record<ResidentStage, [number, number] | null> = {
    approach: [land, start], terms: null, planting: [start, planted], search: [planted, moved], move: [moved, arrived], settle: [arrived, end],
  }
  let at = 0
  for (const stage of Object.keys(residentBeats) as ResidentStage[]) {
    const seconds = residentBeats[stage]
    if (local < at + seconds || stage === 'settle') {
      const k = local - at, span = spans[stage]
      if (!span) return { stage, beat: k / seconds, tick: start, speed: 1, local }
      const speed = speedOf(span[1] - span[0], seconds - 0.4)
      return { stage, beat: Math.min(1, k / seconds), tick: Math.min(span[1], Math.round(span[0] + k * 30 * speed)), speed, local }
    }
    at += seconds
  }
  return { stage: 'settle', beat: 1, tick: end, speed: 1, local }
}
