import { create } from 'zustand'
import { tuning } from '../config/tuning'
import { escapeSystem, openSystem, useSystemView } from '../state/systemView'
import { useSession } from '../state/session'
import { cancelAutopilot, startAutopilot } from '../systems/autopilot'
import { travelTo } from '../systems/signal'
import { planetConfig, type PlanetWorld } from '../world/planet'
import { hitchMs, usePerf, type Sample } from './perfStore'

// Debug only (?debug=1&perf=1). Two tests that drive the game by themselves and write down what each step cost.
//
// The material test travels to one spherical planet of each material, in turn. Planets of similar size and relief are
// picked so that material is the main difference, and each is visited twice, the second time in reverse order, so
// that "it was first" is not mistaken for "it is expensive".
//
// The view test stays on the current planet and walks through the ways of looking at it: the bird's-eye view, the whole
// system, standing on the ground, and every switch between them, with rotating and walking in between.
//
// Wherever robots are mentioned, Autopilot is on with the most of every kind (tuning.autopilot.maxPerKind).

const ENTER_SECONDS = 12
const SETTLE_SECONDS = 4
const STEADY_SECONDS = 6
const ROBOT_SECONDS = 8
const WARM_SECONDS = 6
const ROUNDS = 2
// Closest to this radius and relief wins, per material.
const TARGET = { radius: 0.25, relief: 0.08 }

export interface SuitePlanet { seed: string; material: string; radius: number; relief: number }
export interface SuiteRow extends SuitePlanet {
  round: number; phase: string; view: string
  fps: number; minFps: number; frameMs: number; worstMs: number; renderMs: number; calls: number; triangles: number; pixels: string
  hitches: number; biggestMs: number; biggestRenderMs: number; dirty: number; remeshMs: number
  /** Most frames took about a second: the window was in the background or covered, so the numbers mean nothing. */
  throttled: boolean
}

type Patch = Partial<{ running: boolean; status: string; rows: SuiteRow[]; viewRows: SuiteRow[]; stop: boolean }>
export const useSuite = create<{ running: boolean; status: string; rows: SuiteRow[]; viewRows: SuiteRow[]; stop: boolean; set: (patch: Patch) => void }>(set => ({
  running: false, status: '', rows: [], viewRows: [], stop: false, set: patch => set(patch),
}))

export function pickPlanets(): SuitePlanet[] {
  const best = new Map<string, SuitePlanet & { score: number }>()
  for (let i = 0; i < 800; i += 1) {
    const seed = `perf/signal-${i}`
    const config = planetConfig(seed)
    if (config.shape !== 'sphere') continue
    const score = Math.abs(config.radius - TARGET.radius) + Math.abs(config.relief - TARGET.relief)
    const held = best.get(config.surface)
    if (!held || score < held.score) best.set(config.surface, { seed, material: config.surface, radius: +config.radius.toFixed(2), relief: +config.relief.toFixed(2), score })
  }
  return tuning.planets.surfaces.flatMap(kind => best.get(kind) ?? [])
}

const sleep = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))
const nextFrame = () => new Promise<void>(resolve => window.requestAnimationFrame(() => resolve()))
const debugWindow = () => window as unknown as { __world?: PlanetWorld & { dirtyChunkCount: number; lastRemeshMs: number }; __landAnywhere?: () => boolean; __returnToOrbit?: () => void }
const store = () => useSession.getState().store
const stopped = () => useSuite.getState().stop
const viewOf = () => document.querySelector('main')?.getAttribute('data-view') ?? ''

// The world is replaced when the app remounts after travelling; wait for the one for this seed.
async function worldFor(seed: string) {
  for (let i = 0; i < 40; i += 1) {
    const world = debugWindow().__world
    if (world && world.seed === seed) return world
    await sleep(100)
  }
  return null
}

const fullCrew = () => ({ miner: tuning.autopilot.maxPerKind, gardener: tuning.autopilot.maxPerKind, rigger: tuning.autopilot.maxPerKind, builder: tuning.autopilot.maxPerKind })
async function crewOn(seed: string) {
  const world = await worldFor(seed)
  return !!world && startAutopilot(store(), world, fullCrew())
}

type Point = { sample: Sample; dirty: number; remesh: number }

// Collects each new one-second sample the probe publishes, and the terrain rebuild figures alongside it.
async function collect(seconds: number, label: string, planet: SuitePlanet, during?: () => Promise<void>) {
  const points: Point[] = []
  let last: Sample | null = null
  const end = performance.now() + seconds * 1000
  const action = during?.()
  while (performance.now() < end) {
    await sleep(250)
    if (stopped()) break
    useSuite.getState().set({ status: `${label} (${planet.material}) · ${Math.max(0, Math.round((end - performance.now()) / 1000))} s left` })
    const sample = usePerf.getState().sample
    if (sample && sample !== last) { last = sample; points.push({ sample, dirty: debugWindow().__world?.dirtyChunkCount ?? 0, remesh: debugWindow().__world?.lastRemeshMs ?? 0 }) }
  }
  await action
  return points
}

function summarise(planet: SuitePlanet, round: number, phase: string, view: string, points: Point[]): SuiteRow {
  const mean = (pick: (p: Point) => number) => points.length ? points.reduce((sum, p) => sum + pick(p), 0) / points.length : 0
  const hitches = usePerf.getState().hitches
  const biggest = hitches.reduce((m, h) => h.frameMs > m.frameMs ? h : m, { at: 0, frameMs: 0, renderMs: 0 })
  const last = points[points.length - 1]?.sample
  return {
    ...planet, round, phase, view,
    fps: +mean(p => p.sample.fps).toFixed(1), minFps: points.length ? Math.min(...points.map(p => p.sample.fps)) : 0,
    frameMs: +mean(p => p.sample.frameMs).toFixed(1), worstMs: Math.round(Math.max(0, ...points.map(p => p.sample.worstMs))),
    renderMs: +mean(p => p.sample.renderMs).toFixed(1), calls: last?.calls ?? 0, triangles: last?.triangles ?? 0, pixels: last?.pixels ?? '',
    hitches: hitches.length, biggestMs: Math.round(biggest.frameMs), biggestRenderMs: Math.round(biggest.renderMs),
    dirty: +mean(p => p.dirty).toFixed(1), remeshMs: +mean(p => p.remesh).toFixed(1),
    throttled: points.length > 0 && points.filter(p => p.sample.frameMs >= 900).length > points.length / 2,
  }
}

function finish() {
  const { rows, viewRows, stop } = useSuite.getState()
  const throttled = [...rows, ...viewRows].some(r => r.throttled)
  // For a console or a script: everything the tests recorded.
  Object.assign(window, { __suiteResult: { rows, viewRows } })
  useSuite.getState().set({ running: false, status: throttled ? 'Done, but the window looked throttled. Keep it in front and run again.' : stop ? 'Stopped.' : 'Done.' })
}

export async function runSuite() {
  const suite = useSuite.getState()
  if (suite.running) return
  if (viewOf() !== 'orbit') { suite.set({ status: 'Return to orbit first (the test starts from the orbit view).' }); return }
  const planets = pickPlanets()
  suite.set({ running: true, stop: false, rows: [], status: 'Warming up…' })
  try {
    // One planet that is not measured: the first draw of anything pays for compiling shaders.
    travelTo(store(), 'perf/warm/signal-0')
    await sleep(WARM_SECONDS * 1000)
    for (let round = 1; round <= ROUNDS && !stopped(); round += 1) {
      const order = round % 2 === 1 ? planets : [...planets].reverse()
      for (const planet of order) {
        if (stopped()) break
        const add = (phase: string, points: Point[]) => useSuite.getState().set({ rows: [...useSuite.getState().rows, summarise(planet, round, phase, 'Orbit (whole planet)', points)] })
        usePerf.getState().clearHitches()
        travelTo(store(), planet.seed)
        await sleep(300)
        if (store().getState().seed !== planet.seed) { useSuite.getState().set({ status: `Could not travel to ${planet.seed}.`, stop: true }); break }
        add('Entering a new planet', await collect(ENTER_SECONDS, `round ${round} entering`, planet))
        await collect(SETTLE_SECONDS, `round ${round} settling`, planet)
        usePerf.getState().clearHitches()
        add('Orbit idle', await collect(STEADY_SECONDS, `round ${round} idle`, planet))
        // The full crew, started on a planet that has already settled. It is stood down again so that the next visit
        // to this planet begins the way the first one did.
        usePerf.getState().clearHitches()
        const started = await crewOn(planet.seed)
        add('Auto mode - robots working', started ? await collect(ROBOT_SECONDS, `round ${round} robots 4x4`, planet) : [])
        cancelAutopilot(store())
      }
    }
  } finally { finish() }
}

// --- The view test ---

const pointer = (canvas: HTMLElement, type: string, x: number, y: number, buttons: number) =>
  canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 2, buttons, clientX: x, clientY: y }))

// A right-button drag across the canvas: the orbit and the system view both turn with it. Moving over the planet also
// makes the game probe the ground under the pointer, as it does for a player.
async function rotate(ms: number) {
  const canvas = document.querySelector('canvas')
  if (!canvas) return
  const box = canvas.getBoundingClientRect()
  let x = box.left + box.width / 2, y = box.top + box.height / 2
  pointer(canvas, 'pointerdown', x, y, 2)
  const end = performance.now() + ms
  for (let step = 0; performance.now() < end && !stopped(); step += 1) {
    await nextFrame()
    x += 4; y += Math.sin(step / 40) * 3
    pointer(canvas, 'pointermove', x, y, 2)
  }
  pointer(canvas, 'pointerup', x, y, 0)
}

const key = (type: 'keydown' | 'keyup', name: string) => window.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }))
// Walks like a player: forward, strafe right, back, strafe left.
async function walk() {
  for (const [name, ms] of [['w', 2000], ['d', 1500], ['s', 1500], ['a', 1500]] as const) {
    if (stopped()) break
    key('keydown', name)
    await sleep(ms)
    key('keyup', name)
  }
}

async function waitForPhase(phase: string, ms: number) {
  const end = performance.now() + ms
  while (performance.now() < end && useSystemView.getState().phase !== phase && !stopped()) await sleep(100)
}

interface ViewStep { phase: string; view: string; seconds: number; act?: () => Promise<void> }
const viewSteps: ViewStep[] = [
  { phase: 'Orbit idle', view: 'Orbit (whole planet)', seconds: 6 },
  { phase: 'Orbit rotating', view: 'Orbit (whole planet)', seconds: 8, act: () => rotate(8000) },
  { phase: 'To system view', view: 'System view', seconds: 6, act: async () => { openSystem() } },
  { phase: 'System view idle', view: 'System view', seconds: 5 },
  { phase: 'System view rotating', view: 'System view', seconds: 6, act: () => rotate(6000) },
  { phase: 'System view to orbit', view: 'Orbit (whole planet)', seconds: 6, act: async () => { escapeSystem(); await waitForPhase('orbit', 5000) } },
  { phase: 'Landing on the surface', view: 'Surface (landed)', seconds: 6, act: async () => { debugWindow().__landAnywhere?.() } },
  { phase: 'Surface - idle', view: 'Surface (landed)', seconds: 5 },
  { phase: 'Surface walking', view: 'Surface (landed)', seconds: 7, act: walk },
  { phase: 'Surface to orbit', view: 'Orbit (whole planet)', seconds: 8, act: async () => { debugWindow().__returnToOrbit?.() } },
]

export async function runViewTest() {
  const suite = useSuite.getState()
  if (suite.running) return
  if (viewOf() !== 'orbit') { suite.set({ status: 'Return to orbit first (the test starts from the orbit view).' }); return }
  const seed = store().getState().seed
  const config = planetConfig(seed)
  const planet: SuitePlanet = { seed, material: config.surface, radius: +config.radius.toFixed(2), relief: +config.relief.toFixed(2) }
  suite.set({ running: true, stop: false, viewRows: [], status: 'Starting the full crew…' })
  try {
    if (!await crewOn(seed)) { suite.set({ status: 'Could not start Autopilot.', stop: true }); return }
    await sleep(SETTLE_SECONDS * 1000)
    for (const step of viewSteps) {
      if (stopped()) break
      usePerf.getState().clearHitches()
      const points = await collect(step.seconds, step.phase, planet, step.act)
      useSuite.getState().set({ viewRows: [...useSuite.getState().viewRows, summarise(planet, 1, step.phase, step.view, points)] })
    }
  } finally {
    key('keyup', 'w'); key('keyup', 'a'); key('keyup', 's'); key('keyup', 'd')
    // Leave the planet the way it was found: orbit view, crew stood down.
    if (viewOf() === 'surface') debugWindow().__returnToOrbit?.()
    if (useSystemView.getState().phase !== 'orbit') escapeSystem()
    cancelAutopilot(store())
    finish()
  }
}

// --- Reports ---

export interface MaterialSummary { material: string; entering: SuiteRow[]; steady: SuiteRow[]; robots: SuiteRow[] }
export function summariseByMaterial(rows: SuiteRow[]): MaterialSummary[] {
  const materials = [...new Set(rows.map(r => r.material))]
  const of = (material: string, phase: string) => rows.filter(r => r.material === material && r.phase === phase)
  return materials.map(material => ({ material, entering: of(material, 'Entering a new planet'), steady: of(material, 'Orbit idle'), robots: of(material, 'Auto mode - robots working') }))
}
export const mean = (rows: SuiteRow[], pick: (r: SuiteRow) => number) => rows.length ? rows.reduce((s, r) => s + pick(r), 0) / rows.length : 0

const line = (r: SuiteRow) => `${r.phase} [${r.view}] ${r.material} ${r.seed}: ${r.fps} fps (min ${r.minFps}), frame ${r.frameMs} ms, worst ${r.worstMs} ms, CPU render ${r.renderMs} ms, ${r.calls} calls, ${r.triangles} tris, ${r.hitches} hitches (biggest ${r.biggestMs} ms, its render ${r.biggestRenderMs} ms), dirty ${r.dirty}, remesh ${r.remeshMs} ms${r.throttled ? ' [THROTTLED]' : ''}`

export function suiteReport(rows: SuiteRow[], viewRows: SuiteRow[]) {
  const out: string[] = []
  if (rows.length) {
    out.push('Material test (each material twice, second round in reverse order; robots = Autopilot, 4 of every kind)')
    for (const m of summariseByMaterial(rows)) {
      out.push(`${m.material}: entering worst frame ${mean(m.entering, r => r.worstMs).toFixed(0)} ms, ${mean(m.entering, r => r.hitches).toFixed(1)} hitches > ${hitchMs} ms`
        + ` | idle ${mean(m.steady, r => r.fps).toFixed(1)} fps, frame ${mean(m.steady, r => r.frameMs).toFixed(1)} ms, CPU render ${mean(m.steady, r => r.renderMs).toFixed(1)} ms, dirty ${mean(m.steady, r => r.dirty).toFixed(1)}, remesh ${mean(m.steady, r => r.remeshMs).toFixed(1)} ms`
        + ` | robots ${mean(m.robots, r => r.fps).toFixed(1)} fps, frame ${mean(m.robots, r => r.frameMs).toFixed(1)} ms, worst ${mean(m.robots, r => r.worstMs).toFixed(0)} ms, dirty ${mean(m.robots, r => r.dirty).toFixed(1)}, remesh ${mean(m.robots, r => r.remeshMs).toFixed(1)} ms`)
    }
    out.push('', 'Every material run:', ...rows.map(r => `round ${r.round} (r ${r.radius}, relief ${r.relief}) ${line(r)}`))
  }
  if (viewRows.length) {
    if (out.length) out.push('')
    out.push('View test (Autopilot running, 4 of every kind)', ...viewRows.map(line))
  }
  return out.join('\n')
}

// Tab-separated, in the column order of docs/data/perf-log.xlsx from Date to Hitch cause, so it can be pasted at column B.
export function suiteRowsTsv(rows: SuiteRow[], resolution: string, shadows: boolean, particles: boolean) {
  const date = new Date().toISOString().slice(0, 10)
  return rows.map(r => [date, '', r.phase, r.view, r.seed, r.material, resolution, shadows ? 'on' : 'off', particles ? 'on' : 'off',
    r.fps, r.frameMs, r.worstMs, r.renderMs, r.calls, r.triangles, r.pixels.replace('×', 'x'), r.hitches, r.biggestMs || '', r.biggestMs ? r.biggestRenderMs : '', ''].join('\t')).join('\n')
}
