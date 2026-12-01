import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

// D-119: dev-only file access for Cinematic Mode. GET load returns every data file, POST save writes them back.
// Only the fixed files and shots/<id>.json can be written, so a request cannot reach anything else on disk.
const dataDir = fileURLToPath(new URL('./data/', import.meta.url))
const shotsDir = join(dataDir, 'shots')
const shotId = /^[a-z0-9][a-z0-9-]{0,63}$/

const readJson = (file: string, fallback: unknown) => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return fallback } }
const writeJson = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)

function load() {
  mkdirSync(shotsDir, { recursive: true })
  const shots = readdirSync(shotsDir).filter(name => name.endsWith('.json')).map(name => readJson(join(shotsDir, name), null)).filter(Boolean)
  const theatre = readJson(join(dataDir, 'theatre-state.json'), {})
  return {
    project: readJson(join(dataDir, 'project.json'), { order: [], export: { width: 1920, height: 1080, fps: 30 } }),
    episodes: readJson(join(dataDir, 'episodes.json'), []),
    shots, theatre: Object.keys(theatre).length ? theatre : null,
  }
}

function save(body: { project: unknown; episodes: unknown; shots: { id: string }[]; theatre: unknown }) {
  if (!Array.isArray(body.shots) || !Array.isArray(body.episodes) || typeof body.project !== 'object') throw new Error('bad payload')
  for (const shot of body.shots) if (!shotId.test(shot.id)) throw new Error(`bad shot id ${shot.id}`)
  mkdirSync(shotsDir, { recursive: true })
  writeJson(join(dataDir, 'project.json'), body.project)
  writeJson(join(dataDir, 'episodes.json'), body.episodes)
  writeJson(join(dataDir, 'theatre-state.json'), body.theatre ?? {})
  const keep = new Set(body.shots.map(shot => `${shot.id}.json`))
  for (const name of readdirSync(shotsDir)) if (name.endsWith('.json') && !keep.has(name)) rmSync(join(shotsDir, name))
  for (const shot of body.shots) writeJson(join(shotsDir, `${shot.id}.json`), shot)
}

export function cinematicDev(): Plugin {
  return {
    name: 'tiny-dent-cinematic-dev',
    apply: 'serve',
    configureServer(server) {
      // The data files are read through this endpoint, not imported, so saving them must not reload the page.
      server.watcher.unwatch(join(dataDir, '**'))
      server.middlewares.use((request, response, next) => {
        const url = request.url?.split('?')[0] ?? ''
        if (url === '/cinematic' || url === '/cinematic/' || url === '/game/cinematic') {
          response.statusCode = 302
          response.setHeader('location', '/game/cinematic/')
          return response.end()
        }
        if (url === '/game/__cinematic/load' && request.method === 'GET') {
          response.setHeader('content-type', 'application/json')
          return response.end(JSON.stringify(load()))
        }
        if (url === '/game/__cinematic/save' && request.method === 'POST') {
          let raw = ''
          request.on('data', chunk => { raw += chunk })
          request.on('end', () => {
            try { save(JSON.parse(raw)); response.end('ok') } catch (error) { response.statusCode = 400; response.end(String(error)) }
          })
          return
        }
        next()
      })
    },
  }
}
