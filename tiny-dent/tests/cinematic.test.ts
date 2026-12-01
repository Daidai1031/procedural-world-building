import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { EpisodeSim, SnapshotBank, SNAPSHOT_EVERY } from '../src/cinematic/sim/episodeSim'
import { findSeed, matchesWish } from '../src/cinematic/sim/planetFinder'
import { tuning } from '../src/config/tuning'
import { planetConfig } from '../src/world/planet'
import { cameraAt, defaultOwners, drifterTurn, orbitBetween, validateOwners, type Episode } from '../src/cinematic/model'

const episodes: Episode[] = JSON.parse(readFileSync(new URL('../cinematic/data/episodes.json', import.meta.url), 'utf8'))

function fingerprint(sim: EpisodeSim) {
  const world = sim.world.captureSim()
  let hash = 0
  for (let i = 0; i < world.density.length; i += 1) hash = (hash * 31 + Math.round(world.density[i] * 1e6)) | 0
  for (let i = 0; i < world.wear.length; i += 1) hash = (hash * 31 + Math.round(world.wear[i] * 1e6)) | 0
  const state = sim.store.getState()
  return { tick: sim.tick, hash, state: JSON.stringify(state), clock: sim.registry.clock.getState().tick }
}

test('CIN-01: every stored episode seed still matches what it asked for', () => {
  for (const episode of episodes) {
    if (episode.wish === 'home') { assert.deepEqual(planetConfig(episode.seed), tuning.planets.home, episode.id); continue }
    assert.ok(matchesWish(episode.seed, episode.wish), `${episode.id}: ${episode.seed}`)
    assert.equal(findSeed(episode.wish), episode.seed, `${episode.id} is the first match`)
  }
})

test('CIN-02: a tick reached by scrubbing back and forth equals the same tick played straight through', () => {
  const episode = { ...episodes.find(e => e.id === 'fur-gardeners')!, length: SNAPSHOT_EVERY * 2 + 400 }
  const straight = new EpisodeSim(episode)
  while (straight.tick < episode.length) straight.step()
  const bank = new SnapshotBank()
  const scrubbed = new EpisodeSim(episode, bank)
  scrubbed.seek(SNAPSHOT_EVERY + 700)
  scrubbed.seek(300)
  scrubbed.seek(SNAPSHOT_EVERY * 2 + 100)
  scrubbed.seek(SNAPSHOT_EVERY - 5)
  scrubbed.seek(episode.length)
  const a = fingerprint(straight), b = fingerprint(scrubbed)
  assert.equal(b.tick, a.tick)
  assert.equal(b.hash, a.hash, 'same ground')
  assert.equal(b.clock, a.clock)
  assert.equal(b.state, a.state, 'same run state')
})

test('CIN-03: each channel has exactly one owner', () => {
  assert.deepEqual(validateOwners(defaultOwners()), [])
  assert.ok(validateOwners({ ...defaultOwners(), camera: 'both' }).length > 0)
  const { sim: _sim, ...missing } = defaultOwners()
  assert.ok(validateOwners(missing).length > 0)
})

test('CIN-05: a scripted camera move goes round the planet, never through it', () => {
  const from: [number, number, number] = [3, 0.5, 1], to: [number, number, number] = [-2.5, 0.4, -1.6]
  for (let i = 0; i <= 20; i++) {
    const p = orbitBetween(from, to, i / 20)
    const expected = Math.hypot(...from) + (Math.hypot(...to) - Math.hypot(...from)) * i / 20
    assert.ok(Math.abs(Math.hypot(...p) - expected) < 1e-9)
  }
  assert.deepEqual(orbitBetween(from, to, 0).map(c => +c.toFixed(9)), from)
  assert.deepEqual(orbitBetween(from, to, 1).map(c => +c.toFixed(9)), to)
})

test('CIN-05: the camera orbits its moving look-at; a pure sideways move stays a sideways move', () => {
  const key = (position: [number, number, number], lookAt: [number, number, number]) => ({ position, lookAt, fov: 40 })
  const at = cameraAt(key([1, 0, 2], [1, 0, 1]), key([0.8, 0, 2], [0.8, 0, 1]), 0.5, [0.9, 0, 1])
  assert.deepEqual(at.map(c => +c.toFixed(9)), [0.9, 0, 2])
})

test('CIN-09: in a Drifter turn the head leads, then the upper body, then the whole body', () => {
  const early = drifterTurn(1, 4)
  assert.ok(early.head > early.chest && early.chest >= early.body)
  assert.deepEqual(drifterTurn(-1, 4), { head: 0, chest: 0, body: 0 })
  assert.deepEqual(drifterTurn(4, 4), { head: 1, chest: 1, body: 1 })
})
