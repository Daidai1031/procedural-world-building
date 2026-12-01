// D-119: writes the starting storyboard, four shots per episode, into cinematic/data. Existing shot files with the
// same id are overwritten; run it only to reset. Usage: npx tsx scripts/cinematic-default-shots.ts [episodeId]
// With an episode id, only that episode's four shots are rewritten and the project order is left alone.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { planetConfig } from '../src/world/planet'
import { VOXEL_WORLD_SIZE } from '../src/world/voxels/voxelMath.js'
import { defaultOwners, type CameraKey, type Episode, type Shot, type Vec3 } from '../src/cinematic/model'

const data = new URL('../cinematic/data/', import.meta.url)
const episodes: Episode[] = JSON.parse(readFileSync(new URL('episodes.json', data), 'utf8'))

const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }
const turn = ([x, y, z]: Vec3, degrees: number): Vec3 => {
  const a = degrees * Math.PI / 180
  return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]
}
const times = (v: Vec3, k: number): Vec3 => v.map(c => +(c * k).toFixed(3)) as Vec3
const at = (dir: Vec3, distance: number, fov: number, lookAt: Vec3 = [0, 0, 0]): CameraKey => ({ position: times(unit(dir), distance), lookAt, fov })
const lighting = { sun: 0, key: 2, ambient: 0.55, exposure: 1 }

const only = process.argv[2] ?? null
const shots: Shot[] = []
episodes.filter(e => !only || e.id === only).forEach((episode, index) => {
  const R = planetConfig(episode.seed).radius * VOXEL_WORLD_SIZE
  const view = turn(unit([0.9, 0.42, 0.55]), index * 72)
  const end = episode.length
  const make = (n: number, title: string, duration: number, script: Partial<Shot['script']> & Pick<Shot['script'], 'camera' | 'sim'>): Shot => ({
    id: `${episode.id}-${n}`, title, episode: episode.id, duration, owners: defaultOwners(),
    script: { drifter: { visible: false, from: view, to: view, clip: 'idle', ease: 'none' }, lighting, follow: null, ...script },
  })
  shots.push(make(1, `${episode.title} — empty planet`, 5, {
    camera: { from: at(view, R * 4.4, 32), to: at(turn(view, 12), R * 3.3, 32), ease: 'power2.inOut' },
    sim: { from: 0, to: 0, ease: 'none' },
  }))
  shots.push(make(2, `${episode.title} — the crew lands`, 6, {
    camera: { from: at(turn(view, 12), R * 3.4, 36), to: at(turn(view, 40), R * 2.9, 36), ease: 'sine.inOut' },
    sim: { from: 0, to: 900, ease: 'none' },
  }))
  shots.push(make(3, `${episode.title} — time-lapse`, 12, {
    camera: { from: at(turn(view, 40), R * 3.8, 34), to: at(turn(view, 200), R * 3.6, 34), ease: 'sine.inOut' },
    sim: { from: 900, to: end - 600, ease: 'power2.in' },
  }))
  const ground = unit([view[0], view[1] * 0.4, view[2]])
  const above = unit([ground[0], ground[1] + 0.6, ground[2]])
  shots.push(make(4, `${episode.title} — on the ground`, 8, {
    camera: { from: at(turn(above, -24), R * 2.6, 32), to: at(turn(above, -10), R * 2.1, 32), ease: 'power1.inOut' },
    sim: { from: end - 600, to: end, ease: 'none' },
    drifter: { visible: true, from: turn(ground, -3), to: turn(ground, 3), clip: 'walk', ease: 'none' },
    follow: 'drifter',
  }))
})

mkdirSync(new URL('shots/', data), { recursive: true })
for (const shot of shots) writeFileSync(new URL(`shots/${shot.id}.json`, data), `${JSON.stringify(shot, null, 2)}\n`)
if (!only) writeFileSync(new URL('project.json', data), `${JSON.stringify({ order: shots.map(s => s.id), export: { width: 1920, height: 1080, fps: 30 } }, null, 2)}\n`)
try { readFileSync(new URL('theatre-state.json', data)) } catch { writeFileSync(new URL('theatre-state.json', data), '{}\n') }
console.log(`${shots.length} shots written`)
