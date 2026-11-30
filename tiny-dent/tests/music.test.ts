import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { MusicManager, getMusicVolume, setMusicVolume } from '../src/audio/musicManager'
import { compensationDb, musicTiming, nextTrack, previewTrack, sceneMusic, trackGain, trackPaths, trackUrl } from '../src/audio/musicTracks'
import measurements from '../src/audio/musicLoudness.json'

class Param {
  value = 0
  cancelAndHoldAtTime() {}
  linearRampToValueAtTime(value: number) { this.value = value }
}
class Node {
  gain = new Param()
  connect(node: Node) { return node }
  disconnect() {}
}
class Context {
  currentTime = 0
  state = 'running'
  destination = new Node()
  createGain() { return new Node() }
  createMediaElementSource() { return new Node() }
  async resume() {}
  async close() { this.state = 'closed' }
}
class Audio extends EventTarget {
  src = ''
  preload = ''
  ended = false
  duration = 100
  currentTime = 0
  paused = true
  play() {
    return new Promise<void>(resolve => this.addEventListener('canplay', () => {
      this.paused = false
      resolve()
    }, { once: true }))
  }
  pause() { this.paused = true }
  load() {}
  removeAttribute() { this.src = '' }
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
function setup() {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } })
  const context = new Context(), audios: Audio[] = []
  const manager = new MusicManager('/game/', () => context as unknown as AudioContext, () => { const audio = new Audio(); audios.push(audio); return audio as unknown as HTMLAudioElement })
  const ready = async () => { audios.at(-1)!.dispatchEvent(new Event('canplay')); await flush() }
  const advance = (seconds: number) => { context.currentTime += seconds; manager['tick']() }
  return { manager, context, audios, ready, advance, values }
}

test('all scene mappings, ice alternation, assets and production paths', () => {
  for (const phase of ['wave', 'reveal', 'customize']) assert.equal(sceneMusic(phase, 'metal'), 'menu')
  for (const phase of ['landing', 'welcome', 'overview']) assert.equal(sceneMusic(phase, 'rock'), 'opening')
  for (const surface of ['rock', 'metal', 'plastic', 'fur', 'ice'] as const) assert.equal(sceneMusic('done', surface), surface)
  assert.equal(sceneMusic('done', 'rock', true), 'space')
  assert.equal(nextTrack('ice', 'ice'), 'icy')
  assert.equal(nextTrack('ice', 'icy'), 'ice')
  assert.equal(nextTrack('metal', 'ice'), 'metal')
  const credits = readFileSync('public/audio/CREDITS.md', 'utf8')
  const creditedMusic = [...credits.matchAll(/^- File: `(music\/[^\s`]+)`$/gm)].map(match => match[1])
  assert.equal(creditedMusic.length, 11)
  for (const path of creditedMusic) {
    const preview = previewTrack(path)
    assert.ok(preview && Number.isFinite(trackGain(preview)), path)
    assert.ok(existsSync(`public/audio/${path}`), path)
  }
  for (const [track, path] of Object.entries(trackPaths)) {
    assert.ok(existsSync(`public/audio/music/${path}`))
    assert.ok(credits.includes(path))
    assert.equal(trackUrl('/game/', track as keyof typeof trackPaths), `/game/audio/music/${path}`)
    assert.ok(!path.includes('reserve'))
  }
})
test('measured compensation reaches target and respects true peak', () => {
  for (const measurement of Object.values(measurements)) {
    assert.ok(Math.abs(compensationDb(measurement.lufs, measurement.truePeakDb) - measurement.gainDb) < 0.001)
    assert.ok(measurement.truePeakDb + measurement.gainDb <= -2)
    assert.ok(Math.abs(measurement.lufs + measurement.gainDb + 23) < 0.01)
  }
})
test('gesture starts once; continuous menu and ready-before-fade; latest rapid request wins', async () => {
  const { manager, audios, ready, advance } = setup()
  try {
    manager.setScene('menu'); assert.equal(audios.length, 0)
    manager.unlock(); await flush(); await ready(); advance(3)
    manager.setScene('menu'); manager.unlock(); await flush(); assert.equal(audios.length, 1)
    manager.setScene('opening'); assert.equal(audios[0].paused, false)
    manager.setScene('metal'); await flush()
    assert.equal(audios[1].src, '')
    await ready()
    const obsolete = manager['voices'][1]
    assert.equal(obsolete.gain.gain.value, 0)
    manager.setScene('ice'); advance(2); await flush()
    assert.equal(obsolete.gain.gain.value, 0, 'superseded music must stay silent')
    assert.equal(obsolete.audio.paused, true)
    await ready(); advance(2); advance(2)
    assert.equal(manager['voices'].length, 1)
    assert.equal(manager['voices'][0].track, 'ice')
    assert.ok(audios.slice(0, -1).every(audio => audio.paused))
  } finally { manager.dispose() }
})

test('incoming music stays silent until the outgoing track is stopped', async () => {
  const { manager, audios, ready, advance } = setup()
  try {
    manager.unlock(); await ready(); advance(musicTiming.intro)
    const menu = manager['voices'][0]
    manager.setScene('opening')
    assert.equal(menu.gain.gain.value, trackGain('menu'), 'wait for incoming playback to be ready')
    await ready()
    const opening = manager['voices'][1]
    assert.equal(opening.gain.gain.value, 0)
    audios[1].currentTime = 0.8
    advance(0.9)
    assert.equal(opening.gain.gain.value, 0)
    assert.equal(audios[0].paused, false)
    advance(0.2)
    assert.equal(audios[0].paused, true)
    assert.equal(opening.gain.gain.value, trackGain('opening'))
    assert.equal(audios[1].currentTime, 0)
  } finally { manager.dispose() }
})
test('the floating intro starts menu audio without a gesture when the context is running', async () => {
  const { manager, audios, ready, advance } = setup()
  try {
    manager.unlock()
    assert.equal(audios.length, 1)
    assert.equal(audios[0].currentTime, 2.9)
    await ready()
    advance(0.8)
    assert.equal(manager['fade'], null)
    assert.equal(audios[0].paused, false)
  } finally { manager.dispose() }
})
test('unsupported/missing incoming audio retains current; first failure falls back to space', async () => {
  const { manager, audios, ready, advance } = setup()
  try {
    manager.unlock(); await flush(); audios[0].dispatchEvent(new Event('error')); await flush()
    assert.ok(audios.at(-1)!.src.endsWith('vaporware.mp3'))
    await ready(); advance(3)
    manager.setScene('rock'); audios.at(-1)!.dispatchEvent(new Event('error')); await flush()
    assert.equal(manager['voices'][0].track, 'space')
    assert.equal(manager['voices'][0].audio.paused, false)
    audios.find(audio => audio.src.endsWith('vaporware.mp3'))!.ended = true
    advance(1)
    assert.equal(manager['requested'], 'space', 'an unavailable planet track cannot strand playback after the retained track ends')
  } finally { manager.dispose() }
})
test('overlapping dialogue, mute and independent persisted volume do not restart tracks', async () => {
  const { manager, audios, ready, advance, values } = setup()
  try {
    assert.equal(getMusicVolume(), 0.25)
    setMusicVolume(0.65); assert.equal(getMusicVolume(), 0.65)
    values.set('tiny-dent:volume', '0.8')
    manager.unlock(); await flush(); await ready(); advance(3)
    const a = manager.dialogue(), b = manager.dialogue()
    assert.equal(manager['duck']!.gain.value, 0.78)
    a(); assert.equal(manager['duck']!.gain.value, 0.78)
    b(); assert.equal(manager['duck']!.gain.value, 1)
    values.set('tiny-dent:sound', 'off'); manager.syncVolume(); assert.equal(manager['master']!.gain.value, 0)
    values.set('tiny-dent:sound', 'on'); manager.syncVolume(); assert.equal(manager['master']!.gain.value, 0.325)
    manager.setPreviewing(true)
    manager.syncVolume()
    assert.equal(manager['master']!.gain.value, 0)
    manager.setPreviewing(false)
    assert.equal(manager['master']!.gain.value, 0.325)
    assert.equal(audios[0].paused, false)
    assert.equal(values.get('tiny-dent:volume'), '0.8')
    assert.equal(audios.length, 1)
  } finally { manager.dispose() }
})
test('menu loop uses a silent handoff, ice ends naturally, and disposal cancels loads', async () => {
  const { manager, audios, ready, advance, context } = setup()
  try {
  manager.unlock(); await flush(); await ready(); advance(3)
  audios[0].currentTime = 98; advance(0.1); await ready()
  assert.equal(manager['voices'][1].gain.gain.value, 0)
  advance(1.6)
  assert.equal(manager['voices'].length, 1); assert.equal(audios[0].paused, true)
  assert.equal(audios[1].currentTime, 2.9)
  advance(1.6)
  manager.setScene('ice'); await ready(); advance(2.1); advance(2.1)
  audios.at(-1)!.ended = true; advance(1)
  assert.equal(manager['requested'], 'icy')
  assert.ok(manager['quietUntil'] - Date.now() >= 14000)
  manager.setScene('metal'); manager.dispose(); await flush()
  assert.equal(manager['voices'].length, 0); assert.equal(context.state, 'closed')
  } finally { manager.dispose() }
})
