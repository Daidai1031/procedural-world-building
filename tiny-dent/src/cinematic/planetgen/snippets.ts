import planetSource from '../../world/planet.ts?raw'
import tuningSource from '../../config/tuning.ts?raw'
import clustersSource from '../../world/resourceClusters.ts?raw'
import surfacesSource from '../../content/surfaces.ts?raw'
import minerSource from '../../systems/miner.ts?raw'
import builderSource from '../../systems/builder.ts?raw'
import placerSource from '../../systems/placer.ts?raw'
import migrationSource from '../../systems/migration.ts?raw'
import residentsSource from '../../systems/residents.ts?raw'
import residentsViewSource from '../../views/ResidentsView.tsx?raw'
import type { PlanetConfig } from '../../world/planet'
import type { Segment } from './timeline'

/**
 * D-121: the code beside each variable is read from the real source files at run time and found by an anchor string,
 * so its line numbers always match the source. A missing anchor shows as such rather than as stale code.
 */
const files = {
  'src/world/planet.ts': planetSource,
  'src/config/tuning.ts': tuningSource,
  'src/world/resourceClusters.ts': clustersSource,
  'src/content/surfaces.ts': surfacesSource,
  'src/systems/miner.ts': minerSource,
  'src/systems/builder.ts': builderSource,
  'src/systems/placer.ts': placerSource,
  'src/systems/migration.ts': migrationSource,
  'src/systems/residents.ts': residentsSource,
  'src/views/ResidentsView.tsx': residentsViewSource,
} as const
export type File = keyof typeof files

export interface Excerpt { file: File; line: number; lines: { text: string; key: boolean }[] }

/** `count` lines starting at the first line containing `anchor`; lines containing any of `keys` are highlighted. */
export function excerpt(file: File, anchor: string, count: number, keys: string[] = [anchor]): Excerpt {
  const all = files[file].replace(/\r\n/g, '\n').split('\n')
  const at = all.findIndex(l => l.includes(anchor))
  if (at < 0) return { file, line: 0, lines: [{ text: `// anchor not found: ${anchor}`, key: true }] }
  const lines = all.slice(at, at + count)
  // Strip the common indent so a short excerpt reads well.
  const indent = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)![0].length))
  return { file, line: at + 1, lines: lines.map(text => ({ text: text.slice(indent), key: keys.some(k => text.includes(k)) })) }
}

export function excerptsFor(segment: Segment['id'], config: PlanetConfig): Excerpt[] {
  switch (segment) {
    case 'intro': return [
      excerpt('src/config/tuning.ts', "home: { radius: 0.34", 1),
      excerpt('src/world/planet.ts', 'export function planetConfig', 13, ["if (!seed.includes('/signal-')) return home", 'const hash = hashSeed']),
    ]
    case 'size': return [
      excerpt('src/config/tuning.ts', 'radius: [0.17, 0.38]', 1, ['radius: [0.17, 0.38]']),
      excerpt('src/world/planet.ts', 'const radius = VOXEL_WORLD_SIZE * config.radius', 1),
      excerpt('src/world/planet.ts', 'return Math.hypot(x, y, z) - radius', 1),
    ]
    case 'relief': return [
      excerpt('src/config/tuning.ts', 'radius: [0.17, 0.38]', 2, ['relief: [0, 0.2]', 'smoothBelow']),
      excerpt('src/world/planet.ts', 'const relief = (fractalNoise3D', 2, ['const relief']),
      excerpt('src/world/planet.ts', "relief: shape !== 'sphere' || rough < smoothBelow", 1),
    ]
    case 'shape': return [
      excerpt('src/config/tuning.ts', "shapes: ['sphere'", 1),
      excerpt('src/world/planet.ts', 'export function shapeDistance', 1),
      // The branch for the shape on screen: its test and the distance it returns.
      config.shape === 'sphere'
        ? excerpt('src/world/planet.ts', 'return Math.hypot(x, y, z) - radius', 1)
        : excerpt('src/world/planet.ts', `if (shape === '${config.shape}')`, config.shape === 'apple' || config.shape === 'nail' ? 8 : 5, [`if (shape === '${config.shape}')`, 'return ']),
    ]
    case 'material': return [
      excerpt('src/config/tuning.ts', "surfaces: ['rock'", 1),
      excerpt('src/world/planet.ts', 'this.surface = config.surface', 1),
      excerpt('src/content/surfaces.ts', `${config.surface}: {`, 7, ['look:']),
    ]
    case 'resources': return [
      excerpt('src/world/resourceClusters.ts', 'const count = config.minerals === 0', 1),
      excerpt('src/world/resourceClusters.ts', 'for (let step = 0; step < 14', 6, ['const middle', 'inside = middle']),
      excerpt('src/world/resourceClusters.ts', 'const depth = index === 0', 2, ['const depth', 'const distance']),
    ]
    case 'outro': return [excerpt('src/world/planet.ts', 'export class PlanetWorld', 1)]
  }
}
