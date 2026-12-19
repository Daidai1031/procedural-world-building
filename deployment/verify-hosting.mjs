import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// TECH-05: exercise Firebase's actual router, not a mock of the rewrite rules.
const origin = process.env.HOSTING_TEST_URL ?? 'http://127.0.0.1:5002'
const home = await readFile(new URL('./public/index.html', import.meta.url), 'utf8')
const guidebook = await readFile(new URL('./public/guidebook/index.html', import.meta.url), 'utf8')
const game = await readFile(new URL('./public/game/index.html', import.meta.url), 'utf8')
const cinematic = await readFile(new URL('./public/game/cinematic/index.html', import.meta.url), 'utf8')
const chapter = await readFile(new URL('./public/world-systems/index.html', import.meta.url), 'utf8')
for (const [route, expected] of [
  ['/', home],
  ['/world-systems', chapter],
  ['/world-systems/', chapter],
  ['/world-systems/?seed=1380', chapter],
  ['/guidebook', guidebook],
  ['/guidebook/', guidebook],
  ['/guidebook/lesson/voxels', guidebook],
  ['/guidebook/lesson/shaders/distance-and-fresnel', guidebook],
  ['/lesson/voxels', guidebook],
  ['/lesson/voxels/from-height-fields-to-volumes?test=1', guidebook],
  ['/game', game],
  ['/game/', game],
  ['/game/?seed=1380&debug=1', game],
  ['/game/survey/test?seed=1380', game],
  ['/game/cinematic', cinematic],
  ['/game/cinematic/', cinematic],
  ['/game/cinematic/?clean', cinematic],
  ['/cinematic', cinematic],
  ['/gamebook', home],
]) {
  const response = await fetch(new URL(route, origin))
  assert.equal(response.status, 200, route)
  assert.match(response.headers.get('content-type'), /text\/html/, route)
  assert.equal(await response.text(), expected, route)
  console.log('PASS ' + route)
}
const checkedAssets = new Set()
for (const html of [home, chapter, guidebook, game, cinematic]) {
  const assets = [...html.matchAll(/(?:src|href)="([^"<>]+\.(?:js|css))"/g)].map(match => match[1])
  assert.ok(assets.length > 0)
  for (const asset of assets) {
    if (checkedAssets.has(asset)) continue
    checkedAssets.add(asset)
    const response = await fetch(new URL(asset, origin))
    assert.equal(response.status, 200, asset)
    assert.doesNotMatch(response.headers.get('content-type'), /text\/html/, asset)
    const expected = await readFile(new URL('./public' + asset, import.meta.url))
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected, asset)
    console.log('PASS asset ' + asset)
    if (/\.(?:js|mjs)$/.test(asset)) {
      for (const imported of expected.toString().matchAll(/(?:from|import)\s*["'](\.[^"']+\.(?:js|mjs))["']/g)) {
        assets.push(new URL(imported[1], new URL(asset, origin)).pathname)
      }
    }
  }
}

for (const match of home.matchAll(/(?:href|src)="(\/(?:design|images)\/[^"]+)"/g)) {
  const route = match[1]
  const expected = await readFile(new URL('./public' + route, import.meta.url))
  const response = await fetch(new URL(route, origin))
  assert.equal(response.status, 200, route)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected, route)
  if (route.endsWith('.html')) assert.ok(expected.toString().includes('href="/#design"'), route)
  console.log('PASS study ' + route)
}
