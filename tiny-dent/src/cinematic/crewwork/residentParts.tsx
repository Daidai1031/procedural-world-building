import { useEffect, useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute, Line, LineDashedMaterial, LineLoop, Vector3 } from 'three'
import { tuning } from '../../config/tuning'
import { residentSpecies } from '../../content/residents'
import type { Resident, RunState } from '../../state/runState'
import { unit, type Vec3 } from '../../systems/geometry'
import { placeValue, plantCoverAt, temperamentOf } from '../../systems/residents'
import { satisfactionReasons } from '../../systems/satisfaction'
import { groundPoint } from '../../systems/structures'
import { peekRhythm } from '../../views/ResidentsView'
import type { PlanetWorld } from '../../world/planet'
import { excerpt, type Excerpt } from '../planetgen/snippets'
import { robotIds, type CrewSim, type Plan } from './crewSim'
import { residentBeats, residentSeconds, type ResidentFrame } from './timeline'

/**
 * D-125/D-126: the B03 sequence's own parts, one story: the resident's comfort and its five reasons; the Gardener
 * planting by a free place nearby; the resident weighing that place against its home and moving there; and its comfort
 * following the plants round its new home. Here: the camera, the marks drawn on the ground (how far plants count, the
 * free place, the way there, and dashed lines from the new plants to it: influence, not action), and its card in the
 * game's own terms (the field card's "Why this much").
 */
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k) }
const reach = tuning.residents.look.plants.radius
const { betterBy } = tuning.residents.relocate

export const subjectOf = (sim: CrewSim) => sim.store.getState().residents.find(r => r.id === sim.plan!.resident.id)
export const homeOf = (resident: Resident | undefined): Vec3 | null => resident ? resident.home ?? resident.position : null
/** Where it is drawn: at its burrow's mouth, which can be off its home record. */
export const seenAt = (resident: Resident | undefined): Vec3 | null => resident ? resident.position : null

/**
 * A pose on the planet looking at `look`: from the side away from the work area (or, given `side`, from across that
 * line, so a walk along it crosses the screen), `wide` 0 close .. 2.3 far.
 */
function pose(look: Vec3, center: Vec3, wide: number, side?: Vec3) {
  const up = new Vector3(...unit(look))
  const away = side ? new Vector3().crossVectors(new Vector3(...side), up) : new Vector3(...look).sub(new Vector3(...center))
  away.addScaledVector(up, -away.dot(up))
  if (away.lengthSq() < 1e-6) away.set(1, 0, 0).addScaledVector(up, -up.x)
  away.normalize()
  const elev = (32 + 14 * Math.min(1, wide)) * Math.PI / 180, dist = 2.3 + 1.6 * wide
  const position = new Vector3(...look).addScaledVector(away, Math.cos(elev) * dist).addScaledVector(up, Math.sin(elev) * dist)
  // Aiming a little to one side of it (measured on screen) puts it right of centre, clear of the card.
  const right = new Vector3().crossVectors(up, away).normalize()
  const target = new Vector3(...look).addScaledVector(up, 0.05).addScaledVector(right, side ? -0.35 : -0.07)
  return { position, target, up }
}

/** Two poses blended about the planet's centre: direction and distance apart, so the camera never cuts through it. */
function blend(a: ReturnType<typeof pose>, b: ReturnType<typeof pose>, k: number) {
  const length = a.position.length() + (b.position.length() - a.position.length()) * k
  return {
    position: a.position.clone().normalize().lerp(b.position.clone().normalize(), k).normalize().multiplyScalar(length),
    target: a.target.clone().lerp(b.target, k), up: a.up.clone().lerp(b.up, k).normalize(),
  }
}

/**
 * The camera through B03, on the planet: close on the resident; wide across the way from its home to the free place
 * while the Gardener plants there and it weighs and makes the move; close again on its new home, pulled wider at the end.
 */
export function residentCamera(sim: CrewSim, center: Vec3, frame: ResidentFrame) {
  const { from, target } = sim.plan!.resident
  const subject = seenAt(subjectOf(sim)) ?? from ?? center
  const close = pose(subject, center, frame.stage === 'settle' ? smooth((frame.beat * residentBeats.settle - (residentBeats.settle - 3)) / 3) : 0)
  if (!from || !target) return close
  const walk = pose(new Vector3(...from).lerp(new Vector3(...target), 0.5).toArray() as Vec3, center, 2.3,
    new Vector3(...target).sub(new Vector3(...from)).toArray() as Vec3)
  const k = frame.stage === 'planting' ? smooth(frame.beat * residentBeats.planting / 1.6)
    : frame.stage === 'search' || frame.stage === 'move' ? 1
    : frame.stage === 'settle' ? 1 - smooth(frame.beat * residentBeats.settle / 2.2) : 0
  return blend(close, walk, k)
}

function dashed(points: Vector3[], loop: boolean) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points.flatMap(p => p.toArray()), 3))
  const material = new LineDashedMaterial({ color: '#e2a21f', dashSize: 0.07, gapSize: 0.05, transparent: true, depthTest: false })
  const line = loop ? new LineLoop(geometry, material) : new Line(geometry, material)
  line.computeLineDistances()
  line.renderOrder = 6
  line.frustumCulled = false
  return line
}

/** A dashed circle on the ground round `at`. */
function circle(world: PlanetWorld, at: Vec3, radius: number) {
  const up = new Vector3(...unit(at))
  const east = new Vector3().crossVectors(up, Math.abs(up.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize()
  const north = new Vector3().crossVectors(east, up).normalize()
  const points: Vector3[] = []
  for (let i = 0; i < 120; i++) {
    const a = i / 120 * Math.PI * 2
    const p = new Vector3(...at).addScaledVector(east, Math.cos(a) * radius).addScaledVector(north, Math.sin(a) * radius)
    const g = new Vector3(...groundPoint(world, unit(p.toArray() as Vec3)))
    points.push(g.addScaledVector(g.clone().normalize(), 0.03))
  }
  return dashed(points, true)
}

const disposeLine = (line: Line | null | undefined) => { line?.geometry.dispose(); (line?.material as LineDashedMaterial | undefined)?.dispose() }
const show = (line: Line | null, opacity: number) => { if (line) { (line.material as LineDashedMaterial).opacity = opacity; line.visible = opacity > 0.01 } }

/**
 * The marks: how far plants count round its home (it moves with the home); the free place, ringed, and the way there,
 * from the planting until it has moved; and, round its new home, a dashed line from each new plant to it.
 */
export function ResidentMarks({ sim, world, frame }: { sim: CrewSim; world: PlanetWorld; frame: ResidentFrame }) {
  const plan = sim.plan!
  const { from, target } = plan.resident
  const home = homeOf(subjectOf(sim))
  const ring = useMemo(() => home ? circle(world, home, reach) : null, [home?.[0], home?.[1], home?.[2], world]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => disposeLine(ring), [ring])
  const spot = useMemo(() => target ? circle(world, target, 0.25) : null, [target, world])
  useEffect(() => () => disposeLine(spot), [spot])
  const route = useMemo(() => {
    if (!from || !target) return null
    const a = new Vector3(...from), b = new Vector3(...target), points: Vector3[] = []
    for (let i = 0; i <= 24; i++) {
      const g = new Vector3(...groundPoint(world, unit(a.clone().lerp(b, i / 24).toArray() as Vec3)))
      points.push(g.addScaledVector(g.clone().normalize(), 0.05))
    }
    return dashed(points, false)
  }, [from, target, world])
  useEffect(() => () => disposeLine(route), [route])
  const arrived = plan.resident.arrived ?? Infinity
  const plants = sim.store.getState().structures.filter(s => s.kind === 'plant' && s.by === robotIds.gardener && s.bornTick >= arrived)
  const key = plants.map(p => p.id).join(',')
  const links = useMemo(() => home ? plants.map(p => {
    const a = new Vector3(...p.position), b = new Vector3(...home)
    return dashed([a.addScaledVector(a.clone().normalize(), 0.08), b.addScaledVector(b.clone().normalize(), 0.12)], false)
  }) : [], [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => links.forEach(disposeLine), [links])
  const stage = frame.stage
  show(ring, 0.9 * (stage === 'terms' ? smooth((frame.beat - 0.72) / 0.12) : stage === 'approach' ? 0 : 1))
  show(spot, stage === 'planting' || stage === 'search' ? 0.95 : 0)
  show(route, stage === 'search' ? 0.95 * smooth(frame.beat * 3) : stage === 'move' ? 0.95 : 0)
  for (const l of links) show(l, stage === 'settle' ? 0.85 : 0)
  return <>
    {ring && <primitive object={ring} />}
    {spot && <primitive object={spot} />}
    {route && <primitive object={route} />}
    {links.map((l, i) => <primitive key={i} object={l} />)}
  </>
}

/** The terms in the order the storyboard reads them: what it stands on, its home, quiet, company, and plants last. */
const order = ['Ground', 'Home', 'Quiet', 'Company', 'Plants']

/** The rows lit: each in turn through the first part of Terms, then the two it lacks, Company and Plants, from there on. */
const kept = [3, 4]
function litRows(frame: ResidentFrame): number[] {
  if (frame.stage === 'approach') return []
  if (frame.stage === 'terms' && frame.beat < 0.72) return frame.beat < 0.06 ? [] : [Math.min(4, Math.floor((frame.beat - 0.06) / 0.66 * 5))]
  return kept
}

/** How often and how long it peeks, from the game's own rule for its kind and the plants about its home. */
function rhythm(state: RunState, resident: Resident) {
  const nature = temperamentOf(resident.species).look
  const cover = Math.min(1, plantCoverAt(state.structures, homeOf(resident)!) * nature.plants)
  return peekRhythm(resident.id, resident.burrowId ? tuning.residents.look.climb : tuning.residents.look.rise, cover, nature)
}

/** D-127: the interface goes in the last second, leaving the planet alone for B04 to take up. */
export const outroFade = (frame: ResidentFrame) => smooth((residentSeconds - frame.local) / 1)

/** The label over it on screen. */
export function residentLabel(sim: CrewSim, frame: ResidentFrame) {
  const resident = subjectOf(sim)
  if (!resident) return ''
  if (frame.stage === 'approach') return 'a newcomer'
  if (resident.state === 'moving') return 'moving to a better place'
  if (frame.stage === 'settle') return 'its new home'
  return `newcomer · ${resident.feeling?.name ?? residentSpecies[resident.species].name}`
}

export function ResidentOverlay({ sim, frame, before }: { sim: CrewSim; frame: ResidentFrame; before: { comfort: number; timeOut: number; period: number } | null }) {
  const state = sim.store.getState()
  const resident = subjectOf(sim)
  if (!resident) return null
  const { from, target } = sim.plan!.resident
  const reasons = satisfactionReasons(state, resident, state.residents)
  const rows = order.map(label => reasons.find(r => r.label === label)).filter(r => !!r)
  const lit = litRows(frame)
  const focus = frame.stage !== 'approach' && (frame.stage !== 'terms' || frame.beat >= 0.72)
  const appear = frame.stage === 'approach' ? smooth((frame.beat - 0.35) / 0.45) : 1
  const now = rhythm(state, resident)
  // While it weighs the free place against its home: what each offers, by the rule it moves by (D-126).
  const weighing = (frame.stage === 'planting' || frame.stage === 'search') && from && target
  const here = weighing ? Math.round(placeValue(state, resident, from!, resident.burrowId) * 100) : 0
  const there = weighing ? Math.round(placeValue(state, resident, target!, null) * 100) : 0
  const was = before && frame.stage === 'settle'
  return <div className="pg-overlay" style={{ opacity: outroFade(frame) }}>
    <div className="pg-left" style={{ opacity: appear, translate: `0 calc(-50% + ${(1 - appear) * 0.8}cqw)` }}>
      <h1 className="pg-title"><span className="pg-banner">03</span>Residents respond</h1>
      <p className="pg-seed">{residentSpecies[resident.species].name} · feeling <b>{resident.feeling?.name ?? '—'}</b> · {resident.state}</p>
      <section className="pg-row rs-card" data-active="">
        <span className="pg-banner">Comfort</span>
        <span className="pg-value">{Math.round(resident.comfort * 100)}%{was && <small className="rs-was"> was {Math.round(before.comfort * 100)}%</small>}</span>
        <div className="rs-bar"><i style={{ width: `${resident.comfort * 100}%` }} /></div>
        <h3 className="rs-why">Why this much</h3>
        <ul className="rs-reasons">
          {rows.map((reason, i) => <li key={reason.label} data-tone={reason.tone} data-lit={lit.includes(i) || undefined} data-dim={(focus && !kept.includes(i)) || undefined}>
            <span className="rs-points">{reason.points}/{reason.of}</span>
            <span><b>{reason.label}.</b> {reason.text}</span>
          </li>)}
        </ul>
        {weighing && <p className="rs-weigh">Its home <b>{here}</b> · the place among others <b>{there}</b> · it moves at <b>+{Math.round(betterBy * 100)}</b>
          {there - here >= betterBy * 100 && <span className="rs-go"> better by {there - here}</span>}</p>}
        {focus && !weighing && <p className="rs-peek">Peeks out <b>{now.timeOut.toFixed(1)} s</b> of every <b>{now.period.toFixed(1)} s</b>
          {was && <small className="rs-was"> was {before.timeOut.toFixed(1)} s of {before.period.toFixed(1)} s</small>}</p>}
      </section>
    </div>
    {frame.stage !== 'approach' && <aside className="pg-code" style={{ opacity: appear }}>
      <span className="pg-banner">Resident · code</span>
      {codeOf().map((e, i) => <figure key={i}>
        <figcaption>{e.file} · {e.line}</figcaption>
        <pre>{e.lines.map((l, j) => <code key={j} data-key={l.key || undefined}>{l.text || ' '}</code>)}</pre>
      </figure>)}
    </aside>}
    <Note frame={frame} />
  </div>
}

function Note({ frame }: { frame: ResidentFrame }) {
  const focus = frame.stage !== 'terms' || frame.beat >= 0.72
  const notes: Partial<Record<ResidentFrame['stage'], [string, string]>> = {
    approach: ['A newcomer', 'off the train, it settles where it lands'],
    terms: focus ? ['Company · Plants', 'no one of its kind and no plants near its home'] : ['Five conditions', 'each weighted by its kind'],
    planting: [`×${frame.speed}`, 'the Gardener plants by a free spot among others'],
    search: [`×${frame.speed}`, `not at ease (comfort under ${Math.round(tuning.residents.relocate.below * 100)}%): once settled a minute, every ${tuning.residents.relocate.every / 30} s it weighs the places near it`],
    move: [`×${frame.speed}`, 'clearly better there, with company and plants: it moves'],
    settle: [`×${frame.speed}`, 'its new home: neighbours, and trees still growing · comfort follows'],
  }
  const note = notes[frame.stage]
  return note ? <p className="pg-cut cw-note"><span className="pg-banner">{note[0]}</span> {note[1]}</p> : null
}

/** The rules the story follows: not at ease, it weighs places (company and plants among their terms), and moves to a clearly better one; comfort is eased in. */
function codeOf(): Excerpt[] {
  return [
    excerpt('src/systems/residents.ts', 'if (r.homeValid && r.comfort < below', 1),
    excerpt('src/systems/residents.ts', 'return weights.fit * t.fit + weights.stable * t.stable', 1),
    excerpt('src/systems/residents.ts', 'if (score >= here + betterBy', 1),
    excerpt('src/systems/residents.ts', 'const proximity = Math.max(0, 1 - distance(structure.position, p) / radius)', 2, ['const proximity', 'cover += proximity']),
    excerpt('src/systems/migration.ts', 'return resident.home ? clamp01(w.fit * t.fit', 1),
    excerpt('src/systems/migration.ts', 'let next: Resident = { ...resident, comfort:', 1),
  ]
}

/** The card's "was" values: the resident as it was when the Gardener began. */
export function beforeOf(sim: CrewSim, plan: Plan) {
  const at = sim.tick
  sim.seek(plan.resident.start)
  const state = sim.store.getState(), resident = subjectOf(sim)
  const out = resident ? { comfort: resident.comfort, ...rhythm(state, resident) } : null
  sim.seek(at)
  return out
}

