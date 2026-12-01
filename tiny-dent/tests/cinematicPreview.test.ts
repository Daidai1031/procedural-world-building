import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { EpisodeSim } from '../src/cinematic/sim/episodeSim'
import { preparePreview, presentPreview, previewFrame, previewStats } from '../src/cinematic/sim/preview'
import type { Episode, Shot } from '../src/cinematic/model'

const source: Shot = JSON.parse(readFileSync(new URL('../cinematic/data/shots/a01-06.json', import.meta.url), 'utf8'))
const episode: Episode = { id: 'preview-test', title: 'Preview', seed: '1380', wish: 'home', strategy: '', length: 90,
  actions: [{ tick: 0, kind: 'autopilot', counts: { miner: 1, gardener: 1, rigger: 1, builder: 1 } }] }
const shot: Shot = { ...source, id: 'preview-test', episode: episode.id, duration: 0.5,
  script: { ...source.script, sim: { from: 0, to: 90, ease: 'none' } } }

test('prepared preview reads cached terrain and simulation without stepping or rebuilding during playback', () => {
  const plan = preparePreview([shot], [episode])
  let done = 0
  while (done < episode.length) done = plan.step(episode, Infinity)
  assert.equal(previewStats().frames, 7)
  const sim = new EpisodeSim(episode)
  const originalSeek = sim.seek.bind(sim)
  let seeks = 0, rebuilds = 0
  sim.seek = () => { seeks++; throw new Error('preview attempted to simulate') }
  sim.world.remeshDirty = () => { rebuilds++; throw new Error('preview attempted to mesh') }
  const start = performance.now()
  for (let i = 0; i < 300; i++) assert.equal(presentPreview(sim, (i % 91)), true)
  const elapsed = performance.now() - start
  assert.equal(seeks, 0); assert.equal(rebuilds, 0)
  console.log(`300 cached preview samples: ${elapsed.toFixed(1)}ms; buffers ${(previewStats().bufferBytes / 1048576).toFixed(1)}MiB`)
  assert.equal(presentPreview(sim, 45), true)
  const exact = new EpisodeSim(episode); exact.seek(45)
  assert.deepEqual(sim.store.getState(), exact.store.getState())
  assert.deepEqual(sim.world.captureSim().density, exact.world.captureSim().density)
  originalSeek(60)
  exact.seek(60)
  assert.deepEqual(sim.store.getState(), exact.store.getState(), 'exact simulation resumes from a real snapshot after preview')
  assert.equal(presentPreview(sim, 100), false)
})

test('replay reuses a completed cache and replacing the episode drops stale tracks', () => {
  const before = previewFrame(episode, 45)
  const replay = preparePreview([shot], [episode])
  assert.equal(replay.step(episode, Infinity), episode.length)
  assert.equal(previewFrame(episode, 45), before)
  assert.equal(previewFrame({ ...episode, actions: [] }, 45), null, 'editing the episode cannot reuse stale simulated frames')
  const next = { ...episode, id: 'another-preview' }
  preparePreview([{ ...shot, episode: next.id }], [next])
  assert.equal(previewFrame(episode, 45), null)
})
