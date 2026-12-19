// Renders the five Design-process cover images into home/design/cards/ from the game's own models.
// Needs the game's dependencies (npm ci --prefix tiny-dent) and a Chrome or Chromium with WebGL.
//   node deployment/render-posters.mjs [--chrome /path/to/chrome]
// playwright-core and sharp are not deployment dependencies: install them anywhere and point POSTER_TOOLS at that folder,
//   e.g. npm i --prefix /tmp/poster-tools playwright-core sharp && POSTER_TOOLS=/tmp/poster-tools node deployment/render-posters.mjs
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tools = createRequire(path.join(process.env.POSTER_TOOLS ?? process.cwd(), 'node_modules', 'noop.js'))
const { chromium } = tools('playwright-core')
const sharp = tools('sharp')
// The home scene builds with the game's Vite; the poster page does too.
const { createServer } = await import(pathToFileURL(fileURLToPath(new URL('../tiny-dent/node_modules/vite/dist/node/index.js', import.meta.url))).href)

const here = fileURLToPath(new URL('.', import.meta.url))
const out = new URL('./home/design/cards/', import.meta.url)
await mkdir(out, { recursive: true })
const flag = process.argv.indexOf('--chrome')
const executablePath = flag > 0 ? process.argv[flag + 1] : process.env.CHROME_PATH
const server = await createServer({ configFile: here + 'home-scene/posters/vite.config.mjs', server: { port: 5199 }, logLevel: 'warn' })
await server.listen()
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } })
page.on('console', m => m.type() === 'error' && console.error(m.text()))
for (const card of ['residents', 'drifter', 'robots', 'plants', 'ui']) {
  await page.goto(`http://localhost:5199/?card=${card}`)
  await page.waitForSelector('body[data-ready]', { state: 'attached', timeout: 120000 })
  if (await page.getAttribute('body', 'data-ready') === 'error') throw new Error('Cover failed: ' + card)
  const png = await page.locator('#card').screenshot({ omitBackground: true })
  await sharp(png).resize(800, 800).webp({ quality: 86, alphaQuality: 90 }).toFile(fileURLToPath(new URL(card + '.webp', out)))
  console.log('rendered', card)
}
await browser.close()
await server.close()
