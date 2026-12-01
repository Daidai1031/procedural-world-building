import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EpisodeSim } from '../src/cinematic/sim/episodeSim'
import { developmentEpisode, developmentTick } from '../src/cinematic/sim/systemDevelopment'
import { overviewConnections, overviewLayout, overviewPlanets, overviewReveal } from '../src/cinematic/systemComposition'
import { planetPosition } from '../src/systems/system'
import { parentSeed, systemArcs, systemLayout } from '../src/systems/systemView'
import { visibleRadius } from '../src/world/planet'
import { Vector3 } from 'three'
import { cameraPose, easeOf, type Episode, type Shot } from '../src/cinematic/model'

test('the overview continues Home and staggers real autonomous development across the discovered worlds', () => {
  const episodes: Episode[] = JSON.parse(readFileSync(new URL('../cinematic/data/episodes.json', import.meta.url), 'utf8'))
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-07-system.json', import.meta.url), 'utf8'))
  const previous: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-06.json', import.meta.url), 'utf8'))
  assert.equal(previous.duration, 8)
  assert.ok(previous.script.drifter.planetOrbit!.at <= 4)
  const home = new EpisodeSim(episodes.find(e => e.id === shot.episode)!)
  home.seek(shot.script.sim.from)
  const worlds = overviewPlanets(home.episode.seed).filter(p => !p.active)
  const before = home.world.captureSim().density.slice()
  home.seek(shot.script.sim.to)
  assert.ok(home.tick - shot.script.sim.from > shot.duration * 30 * 10)
  assert.ok(home.world.captureSim().density.some((v, i) => v !== before[i]), 'Home continues being excavated during 07')
  assert.ok(worlds.length > 1)
  for (const [index, planet] of worlds.entries()) {
    if (!planet.visited) continue
    assert.equal(developmentTick(7200, index, 7200), 0)
    const tick = developmentTick(shot.script.sim.to, index, 7200)
    assert.ok(tick > 1000, 'every world has time to develop')
    const shortlyAfterLaunch = 7200 + 180 + index * 240 + 100
    if (index) assert.ok(developmentTick(shortlyAfterLaunch, index, 7200) < developmentTick(shortlyAfterLaunch, index - 1, 7200), 'launches are staggered')
    const sim = new EpisodeSim(developmentEpisode(planet.seed))
    sim.seek(tick)
    const state = sim.store.getState()
    assert.equal(state.robots.length, 1)
    assert.equal(state.gardeners.length, 1)
    assert.ok(state.robots[0].collectedMinerals > 0 || state.builders[0].done > 0, `${planet.seed}: real terrain work`)
    assert.ok(state.structures.some(s => s.kind === 'plant'), `${planet.seed}: real vegetation`)
    const stateAtEnd = JSON.stringify(state)
    sim.seek(100); sim.seek(tick)
    assert.equal(JSON.stringify(sim.store.getState()), stateAtEnd, 'scrubbing reproduces the same development')
  }
})

test('ten worlds form a branching network, reveal in order, and leave four untouched', () => {
  const planets = overviewPlanets('1380'), layout = overviewLayout('1380')
  assert.equal(planets.length, 10)
  assert.equal(planets.filter(p => !p.visited).length, 4)
  assert.equal(planets.filter(p => p.visited).length, 6)
  const arcs = overviewConnections(planets)
  assert.equal(arcs.length, 9)
  assert.equal(arcs.filter(arc => arc.from === planets[0].seed || arc.to === planets[0].seed).length, 2, 'Home opens two discovery branches')
  assert.deepEqual(arcs, systemArcs(planets), 'connections use the actual game discovery tree')
  assert.deepEqual(layout, systemLayout(planets, '1380'), 'positions use the actual game layout')
  for (const planet of planets) {
    assert.deepEqual(planet.position, planetPosition(planet.seed))
    assert.equal(planet.parent, parentSeed(planet.seed))
  }
  for (const arc of arcs) assert.equal(arc.from, parentSeed(arc.to), 'every world connects to its discoverer')
  assert.ok(new Set(arcs.map(arc => arc.from)).size > 2, 'connections have several branches')
  for (let i = 0; i < planets.length; i++) for (let j = i + 1; j < planets.length; j++) {
    const a = planets[i], b = planets[j]
    const distance = new Vector3(...layout.positions[a.seed]).distanceTo(new Vector3(...layout.positions[b.seed]))
    assert.ok(distance >= visibleRadius(a.seed) + visibleRadius(b.seed) + 0.3)
  }
  for (let t = 0; t <= 7.5; t += 0.05) {
    const fades = planets.slice(1).map((_, i) => overviewReveal(i, t))
    for (let i = 1; i < fades.length; i++) assert.ok(fades[i] <= fades[i - 1], 'later planets never precede earlier ones')
  }
  assert.ok(overviewReveal(0, 1.1) > 0 && overviewReveal(0, 1.1) < 1)
  assert.equal(overviewReveal(1, 1.1), 0)
  for (let i = 0; i < 9; i++) assert.equal(overviewReveal(i, 7.5), 1)
  const shot: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-07-system.json', import.meta.url), 'utf8'))
  for (let t = 0; t <= shot.duration; t += 1 / 60) {
    const view = cameraPose(shot.script.camera, shot.duration, t, easeOf(shot.script.camera.ease))
    const position = new Vector3(...view.position)
    for (const planet of planets) {
      const gap = position.distanceTo(new Vector3(...layout.positions[planet.seed])) - visibleRadius(planet.seed)
      assert.ok(gap > 0.4, `camera stays outside ${planet.seed} at ${t.toFixed(2)}: ${gap}`)
    }
  }
  assert.ok(developmentTick(9000, 0, 7200) > 2000, 'development advances rapidly')
})
