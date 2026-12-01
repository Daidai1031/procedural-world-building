// D-119: runs every cinematic episode headless and prints when each visible change first happens, so shots can be
// placed on measured ticks. Usage: npx tsx scripts/cinematic-milestones.ts [episodeId] [ticks]
import { readFileSync } from 'node:fs'
import { EpisodeSim } from '../src/cinematic/sim/episodeSim'
import { planetConfig } from '../src/world/planet'
import type { Episode } from '../src/cinematic/model'

const episodes: Episode[] = JSON.parse(readFileSync(new URL('../cinematic/data/episodes.json', import.meta.url), 'utf8'))
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null
const cap = Number(process.argv[3]) || 0

for (const episode of episodes.filter(e => !only || e.id === only)) {
  const length = cap || episode.length
  const sim = new EpisodeSim({ ...episode, length })
  const seen = new Map<string, number>()
  const mark = (name: string, ok: boolean) => { if (ok && !seen.has(name)) seen.set(name, sim.tick) }
  const started = performance.now()
  const samples: string[] = []
  while (sim.tick < length) {
    sim.step()
    const s = sim.store.getState()
    const plants = s.structures.filter(x => x.kind !== 'antenna').length
    const antennas = s.structures.filter(x => x.kind === 'antenna').length
    mark('first plant', plants > 0)
    mark('10 plants', plants >= 10)
    mark('100 plants', plants >= 100)
    mark('first antenna', antennas > 0)
    mark('station built', !!s.depot?.stationBuilt)
    mark('warehouse built', !!s.depot?.warehouseBuilt)
    mark('silo', s.depot?.warehouseSize === 'large')
    mark('first patch', s.patches.length > 0)
    mark('road', s.nav.roads.length > 0)
    mark('bankrupt', s.economy.bankrupt)
    if (sim.tick % 9000 === 0) samples.push(`  t=${sim.tick / 30 / 60}min plants=${plants} antennas=${antennas} residents=${s.residents.length} roads=${s.nav.roads.length} capital=${Math.round(s.metrics.capital)} remaining=${(sim.world.planetRemaining * 100).toFixed(1)}%`)
  }
  const ms = performance.now() - started
  const config = planetConfig(episode.seed)
  console.log(`\n${episode.id} ${episode.seed} ${config.surface}/${config.shape} r=${config.radius.toFixed(2)} — ${length} ticks in ${(ms / 1000).toFixed(1)} s (${(length / ms * 1000).toFixed(0)} ticks/s)`)
  for (const [name, tick] of seen) console.log(`  ${name}: tick ${tick} (${(tick / 30 / 60).toFixed(1)} min)`)
  for (const line of samples) console.log(line)
}
