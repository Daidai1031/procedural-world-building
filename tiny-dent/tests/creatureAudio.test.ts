import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { CreatureAudio, calls, groundGain, moodCall, movements } from '../src/audio/creatureAudio'
import levels from '../src/audio/creatureLevels.json'
import { setVolume, unlockSound } from '../src/audio/surfaceAudio'

test('all 24 resident sounds have a measured trim, matching credit and production asset', () => {
  const clips = [...Object.values(calls), ...Object.values(movements).flat()].sort()
  const root = 'public/audio/sfx/creatures/'
  const disk = readdirSync(root).flatMap(dir => readdirSync(root + dir).map(name => dir + '/' + name))
  assert.deepEqual(clips, disk.sort())
  assert.deepEqual(clips, Object.keys(levels).sort())
  const credits = readFileSync('public/audio/CREDITS.md', 'utf8')
  for (const clip of clips) {
    assert.ok(credits.includes(clip), clip)
    assert.ok(levels[clip].peak192k + levels[clip].gainDb <= -5.99)
  }
  assert.deepEqual(Object.values(calls).map(file => file.slice(-6, -4)), ['01', '02', '03', '04', '07', '10'])
  assert.deepEqual(['happy', 'excited', 'shine', 'lonely', 'sad', 'melt', 'angry', 'hide'].map(moodCall),
    ['happy', 'happy', 'happy', 'sad', 'sad', 'sad', undefined, undefined])
  assert.equal(groundGain(0.1), 1)
  assert.equal(groundGain(2), 0)
  assert.ok(groundGain(0.5) > groundGain(1))
})

test('voice budget, spatial blend, encounter priority and superseded loads', async () => {
  const settings = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => settings.get(key) ?? null, setItem: (key: string, val: string) => settings.set(key, val),
  } })
  const started: Source[] = []
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value }, cancelScheduledValues() {} })
  class Source {
    stopped = false
    connect(node: unknown) { return node }
    disconnect() {}
    start() { started.push(this) }
    stop() { this.stopped = true }
  }
  class Context {
    state = 'running'
    currentTime = 0
    sampleRate = 48000
    createBuffer() { return { getChannelData: () => new Float32Array(128) } }
    createGain() { return { context: this, gain: param(), connect: (node: unknown) => node, disconnect() {} } }
    createDynamicsCompressor() { return { threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(), connect() {} } }
    createBufferSource() { return new Source() }
    async decodeAudioData() { return { duration: 0.5 } }
    async resume() {}
  }
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Context })
  const urls: string[] = []
  const restoreFetch = globalThis.fetch
  globalThis.fetch = async url => { urls.push(String(url)); return new Response(new ArrayBuffer(1)) }
  const flush = () => new Promise(resolve => setImmediate(resolve))
  try {
    const audio = new CreatureAudio()
    audio.world(true)
    audio.event('locked', 'facet', [0, 0, 0], 'happy')
    audio.signature('facet')
    assert.equal(urls.length, 0)
    unlockSound()
    for (let i = 0; i < 30; i++) audio.event(String(i), 'cairn', [0, 0, 0], 'greeting')
    await flush()
    assert.equal(started.length, 2)
    const voice = [...audio['voices']][0]
    assert.ok(Math.abs(voice.gain!.gain.value / voice.level - 0.04) < 1e-5)
    audio.listener([0, 0, 0], 0.1)
    assert.ok(voice.gain!.gain.value / voice.level > 0.04 && voice.gain!.gain.value / voice.level < 1)
    audio.listener([0, 0, 0], 10)
    assert.ok(Math.abs(voice.gain!.gain.value / voice.level - 1) < 1e-5)
    setVolume(0.5)
    audio.listener([0, 0, 0], 1)
    assert.ok(Math.abs(voice.gain!.gain.value / voice.level - 0.5) < 1e-5)
    audio.conversation(true)
    assert.ok(started.every(s => s.stopped))
    audio.event('other', 'moss', [0, 0, 0], 'greeting')
    audio.speak('dissatisfied', [0, 0, 0])
    audio.speak('sad', [0, 0, 0])
    await flush()
    assert.equal(started.length, 3)
    audio.speak('satisfied', [0, 0, 0])
    audio.conversation(false)
    await flush()
    assert.equal(started.length, 3)
    audio.event('migrant', 'moss', [0, 0, 0], 'greeting')
    audio.world(false)
    await flush()
    assert.equal(started.length, 3)
    audio.world(true)
    audio.event('migrant', 'moss', [0, 0, 0])
    await flush()
    assert.match(urls.at(-1)!, /creatures\/moss\//)
    settings.set('tiny-dent:sound', 'off')
    audio.listener(undefined, 1)
    assert.ok(started.every(s => s.stopped))
    audio.event('muted', 'facet', [0, 0, 0], 'greeting')
    assert.equal(audio['voices'].size, 0)
    settings.clear()
    const opening = new CreatureAudio()
    const beforeOpening = started.length
    opening.world(true)
    opening.signature('facet')
    opening.signature('cairn')
    opening.signature('facet')
    await flush()
    assert.equal(started.length, beforeOpening + 2, 'title signatures share the two-voice limit')
    assert.match(urls.at(-2)!, /creatures\/facet\//)
    assert.match(urls.at(-1)!, /creatures\/cairn\//)
    const openingVoice = [...opening['voices']][0]
    const clip = urls.at(-2)!.split('/creatures/')[1] as keyof typeof levels
    assert.ok(Math.abs(openingVoice.gain!.gain.value - 0.045 * 10 ** (levels[clip].gainDb / 20)) < 1e-6, 'quiet species sound respects its measured trim')
    settings.set('tiny-dent:sound', 'off')
    opening.listener(undefined, 0.1)
    assert.ok(started.slice(beforeOpening).every(source => source.stopped), 'muting stops the title sounds')
    opening.signature('facet')
    await flush()
    assert.equal(started.length, beforeOpening + 2)
    settings.clear()
    setVolume(0)
    opening.signature('facet')
    await flush()
    assert.equal(started.length, beforeOpening + 2)
    setVolume(1)
    opening.signature('cairn')
    opening.world(false)
    await flush()
    assert.equal(started.length, beforeOpening + 2, 'leaving the title cancels a pending load')
    opening.signature('facet')
    await flush()
    assert.equal(started.length, beforeOpening + 2)
    globalThis.fetch = async () => new Response(null, { status: 404 })
    audio.preview('crystal')
    await flush()
    assert.equal(audio['voices'].size, 0)
  } finally { globalThis.fetch = restoreFetch }
})
