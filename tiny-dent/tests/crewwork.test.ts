import assert from 'node:assert/strict'
import test from 'node:test'
import { CrewSim, roles } from '../src/cinematic/crewwork/crewSim'
import { buildTimeline, frameAt } from '../src/cinematic/crewwork/timeline'
import { distance } from '../src/systems/geometry'
import { tracingSurveys } from '../src/systems/surveyTrace'
import { tuning } from '../src/config/tuning'

// One baked run for every test: the robots take the area in turn, each after the last.
const sim = new CrewSim()
const plan = sim.bake(Infinity)!
const timeline = buildTimeline(plan)
const state = (tick: number) => { sim.seek(tick); return sim.store.getState() }
const firstDecision = (role: typeof roles[number]) => {
  const at = plan.traces.filter(x => x.role === role && x.tick === plan.decide[role])
  return (at.find(x => x.trace.chosen) ?? at[at.length - 1]).trace
}

test('CIN-18: the four robots take the area in turn, each starting where the last stopped', () => {
  for (let i = 0; i < roles.length; i++) {
    const role = roles[i]
    assert.ok(plan.decide[role] > plan.start[role] && plan.end[role] > plan.decide[role], `${role} decides and works`)
    if (i > 0) assert.equal(plan.start[role], plan.end[roles[i - 1]])
  }
  assert.equal(tracingSurveys(), false, 'the game never collects decisions')
})

test('CIN-18: each robot works the ground the one before left', () => {
  // D-123: the Miner carries its soil to the warehouse, and the Leveler's first trip is there to fetch some.
  const afterMiner = state(plan.end.miner)
  assert.ok(afterMiner.robots[0].collectedMinerals > 0 && afterMiner.inventory.soil > 0, 'the Miner delivers ore and soil')
  let fetched = false
  for (let t = plan.start.leveler; t < plan.end.leveler && !fetched; t += 5) fetched = state(t).builders[0].load! > 0 && state(t).inventory.soil < afterMiner.inventory.soil
  assert.ok(fetched, "the Leveler loads the Miner's soil at the warehouse")
  const afterLeveler = state(plan.end.leveler)
  assert.ok(plan.jobs.some(j => j.kind === 'flatten') && plan.jobs.some(j => j.kind === 'fill'), 'the Leveler levels and fills')
  assert.ok(afterLeveler.preparedSites.length > 0)
  // The Gardener tries the Leveler's repaired ground before anywhere else, and plants there.
  const garden = firstDecision('gardener')
  assert.ok(garden.candidates.every(c => c.prepared), 'its first survey is of prepared ground')
  assert.ok(garden.chosen && garden.candidates.some(c => c.prepared && c.point === garden.chosen))
  const end = state(plan.end.rigger)
  assert.ok(end.structures.some(s => s.kind === 'plant') && end.structures.some(s => s.kind === 'antenna'))
})

test('CIN-18: the decisions drawn are the ones the robots made, by their own measures', () => {
  const ore = firstDecision('miner')
  const nearest = ore.candidates.filter(c => c.score !== null).sort((a, b) => b.score! - a.score!)[0]
  assert.equal(ore.chosen, nearest.point, 'the Miner takes the nearest ore in its area')
  // D-123: the Leveler's first job levels the ground farthest off its neighbourhood level.
  const level = firstDecision('leveler')
  assert.equal(level.job, 'flatten')
  const farthest = level.candidates.filter(c => c.score !== null).sort((a, b) => b.score! - a.score!)[0]
  assert.equal(level.chosen, farthest.point)
  for (const c of level.candidates) if (c.score !== null) assert.ok(Math.abs(c.level! - Math.hypot(...c.point)) > tuning.builder.minBumpHeight)
  const mast = firstDecision('rigger')
  const highest = mast.candidates.filter(c => c.score !== null).sort((a, b) => Math.hypot(...b.point) - Math.hypot(...a.point))[0]
  assert.equal(mast.chosen, highest.point, 'the Rigger takes the highest open ground')
  const antenna = state(plan.end.rigger).structures.find(s => s.kind === 'antenna')!
  assert.ok(distance(antenna.position, highest.point) < 0.3, 'and raises its mast there')
})

test('CIN-18: the clock maps video time to ticks in order, holding still on each first decision', () => {
  assert.ok(timeline.duration > 30 && timeline.duration < 46, `about 40 s (${timeline.duration.toFixed(1)})`)
  let last = -1
  for (let t = 0; t <= timeline.duration; t += 1 / 30) {
    const f = frameAt(timeline, t)
    assert.ok(f.tick >= last, `ticks never go back (t = ${t.toFixed(2)})`)
    last = f.tick
    if (f.stage === 'decide') assert.equal(f.tick, plan.decide[f.role!])
  }
  assert.equal(frameAt(timeline, timeline.duration).tick, plan.end.rigger)
  for (const turn of timeline.turns) assert.ok(turn.work <= 4.6 + 1e-9 && Number.isInteger(turn.speed))
})

// D-125/D-126 (B03), one story: a newcomer settles alone, with no one of its kind and no plants near; the Gardener plants
// by a free place among others; not at ease, it finds that place clearly better and moves there; its comfort rises.
test('CIN-30: a lonely newcomer moves to a planted place among others once it is clearly better, and its comfort rises', async () => {
  const { siteTerms } = await import('../src/systems/migration')
  const { placeValue } = await import('../src/systems/residents')
  const { satisfactionReasons } = await import('../src/systems/satisfaction')
  const { tuning } = await import('../src/config/tuning')
  const r = plan.resident
  assert.equal(r.land, plan.end.rigger, 'B03 starts where the robots end: the newcomer lands')
  assert.ok(r.start > r.land, 'it settles after landing')
  assert.ok(r.target && r.from && r.planted > r.start && r.moved! > r.planted && r.arrived! > r.moved! && r.end > r.arrived!, 'it planted, set off, arrived, settled')
  const at = (tick: number) => { const s = state(tick); const x = s.residents.find(y => y.id === r.id)!; return { s, x } }
  const first = at(r.start)
  const alone = siteTerms(first.s, first.x, first.s.residents)
  assert.ok(first.x.home && alone.company === 0 && alone.plants < 0.05, 'no one of its kind and no plants at its first home')
  assert.equal(first.x.feeling?.name ?? 'lonely', 'lonely')
  assert.ok(first.x.comfort < tuning.residents.relocate.below, 'not at ease')
  // The planting is by the free place, not round its home.
  const sown = at(r.planted).s.structures.filter(p => p.kind === 'plant' && p.by === 'gardener-0' && p.bornTick >= r.start)
  assert.ok(sown.length >= 2 && sown.every(p => distance(p.position, r.target!) < 1.0))
  // Just before it set off, the place led its home by betterBy, by the rule it moves by.
  const go = at(r.moved! - 1)
  assert.ok(placeValue(go.s, go.x, r.target!, null) - placeValue(go.s, go.x, go.x.home!, go.x.burrowId) >= tuning.residents.relocate.betterBy - 1e-9)
  const last = at(r.end)
  assert.ok(distance(last.x.home!, r.target!) < 1e-6 && last.x.state !== 'moving', 'it lives in the new place')
  assert.ok(last.x.comfort > first.x.comfort + 0.05, 'its comfort rose')
  const plantsRow = (x: typeof first) => satisfactionReasons(x.s, x.x, x.s.residents).find(y => y.label === 'Plants')!
  assert.ok(plantsRow(last).points > plantsRow(first).points, 'and its card says so')
  assert.ok(last.s.structures.some(p => p.kind === 'plant' && p.bornTick > r.arrived!), 'the Gardener planted on round its new home')
  const there = siteTerms(last.s, last.x, last.s.residents)
  assert.ok(there.company >= 0.5 && there.plants > alone.plants, 'company and plants at its new home')
  assert.equal(last.x.feeling?.name, 'happy')
})

test('CIN-30: the B03 clock plays its landing, holds on it settled, then plays the planting, the wait, the move and the settling in order', async () => {
  const { residentFrameAt, residentSeconds, residentBeats } = await import('../src/cinematic/crewwork/timeline')
  let last = -1
  for (let t = 0; t <= residentSeconds; t += 1 / 30) {
    const f = residentFrameAt(plan, t)
    assert.ok(f.tick >= last)
    last = f.tick
    if (t < residentBeats.approach) assert.ok(f.tick >= plan.resident.land && f.tick <= plan.resident.start)
    else if (t < residentBeats.approach + residentBeats.terms) assert.equal(f.tick, plan.resident.start)
    if (f.stage === 'move') assert.ok(f.tick >= plan.resident.moved! && f.tick <= plan.resident.arrived!)
  }
  assert.equal(residentFrameAt(plan, residentSeconds).tick, plan.resident.end)
})

test('D-126: natives do not shuffle between homes in an ordinary game', async () => {
  const { createRunStore } = await import('../src/state/runState')
  const { registryFor } = await import('../src/state/planets')
  const { stepSimulation } = await import('../src/systems/simulation')
  for (const seed of ['1380', '1380/signal-2']) {
    const store = createRunStore(seed), world = registryFor(store).world(seed)
    let moves = 0
    for (let i = 0; i < 6000; i++) {
      const before = store.getState().residents.map(x => x.state)
      stepSimulation(world, store)
      store.getState().residents.forEach((x, k) => { if (x.state === 'moving' && before[k] !== 'moving' && x.origin === seed) moves++ })
    }
    assert.equal(moves, 0, seed)
  }
})
