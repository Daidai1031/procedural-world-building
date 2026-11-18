import { PlanetWorld, hashSeed, type PlanetConfig, type PlanetShape } from '../world/planet'
import { generateResourceClusters, randomStream } from '../world/resourceClusters'
import { surfaces, surfaceKinds } from '../content/surfaces'
import { speciesHabitat } from '../content/species'
import { fitOn } from '../systems/habitat'
import { add, distance, dot, HALF, scale, sphereDirection, unit, type Vec3 } from '../systems/geometry'
import { groundPoint, isSowable, slopeAt, surfaceNormal, type Structure } from '../systems/structures'
import { tuning } from '../config/tuning'

export const shapes: PlanetShape[] = [...tuning.planets.shapes]
export { surfaceKinds }
export const stages = ['Seed', 'Scan', 'Mine', 'Grade', 'Plant', 'Inhabit', 'End State']
export const stageTimes = [0, 80, 160, 280, 400, 480, 600]
export const defaultSettings = { seed: '1380', size: 0.34, shape: 0, material: 0, resources: 1 }
export type Settings = typeof defaultSettings
export type Metrics = { roughness: number; slope: number; low: number; high: number; level: number; lowPosition: Vec3; highPosition: Vec3 }
export type Candidate = { id: string; direction: Vec3; before: Metrics; filled?: Metrics; after: Metrics; beforePosition: Vec3; filledPosition?: Vec3; position: Vec3; beforeReason: string; reason: string; plantedAt?: number }
export type Visit = { time: number; resident: string; position: Vec3; cell: string; score: number; terms: Record<string, number> }
export type TerrainFrame = { time: number; positions: Float32Array; normals: Float32Array; sites: Record<string, Vec3> }
export const stageAt = (time: number) => stageTimes.reduce((stage, t, i) => time >= t ? i : stage, 0)

function tangent(up: Vec3): [Vec3, Vec3] {
  const east = unit(Math.abs(up[1]) < 0.9 ? [-up[2], 0, up[0]] : [1, 0, 0])
  return [east, unit([up[1] * east[2] - up[2] * east[1], up[2] * east[0] - up[0] * east[2], up[0] * east[1] - up[1] * east[0]])]
}

// Fit z = a*x + b*y + c in the local tangent plane. Symmetric rings make the normal equations diagonal.
export function measure(world: PlanetWorld, direction: Vec3, reach: number, reference?: Vec3): Metrics {
  const center = groundPoint(world, direction), [east, north] = tangent(direction)
  const footprint = reference ?? center
  const samples: Vec3[] = [[0, 0, 0]]
  const positions: Vec3[] = [center]
  for (const ring of [0.5, 1]) for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, x = Math.cos(a) * reach * ring, y = Math.sin(a) * reach * ring
    const p = groundPoint(world, unit(add(footprint, add(scale(east, x), scale(north, y)))))
    const offset = add(p, scale(center, -1))
    samples.push([x, y, dot(offset, direction)])
    positions.push(p)
  }
  const c = samples.reduce((s, p) => s + p[2], 0) / samples.length
  const a = samples.reduce((s, p) => s + p[0] * p[2], 0) / samples.reduce((s, p) => s + p[0] ** 2, 0)
  const b = samples.reduce((s, p) => s + p[1] * p[2], 0) / samples.reduce((s, p) => s + p[1] ** 2, 0)
  return {
    roughness: Math.sqrt(samples.reduce((s, p) => s + (p[2] - a * p[0] - b * p[1] - c) ** 2, 0) / samples.length),
    slope: slopeAt(surfaceNormal(world, center), center),
    low: Math.min(...samples.map(p => p[2])), high: Math.max(...samples.map(p => p[2])),
    level: Math.hypot(...center) + c,
    lowPosition: positions[samples.reduce((best, p, i) => p[2] < samples[best][2] ? i : best, 0)],
    highPosition: positions[samples.reduce((best, p, i) => p[2] > samples[best][2] ? i : best, 0)],
  }
}

function capture(world: PlanetWorld, time: number, directions: { id: string; direction: Vec3 }[]): TerrainFrame {
  world.remeshDirty(Infinity)
  const length = world.chunks.reduce((n, c) => n + c.mesh.positions.length, 0)
  const positions = new Float32Array(length), normals = new Float32Array(length)
  let at = 0
  for (const chunk of world.chunks) {
    positions.set(chunk.mesh.positions, at)
    normals.set(chunk.mesh.normals, at)
    at += chunk.mesh.positions.length
  }
  for (let i = 1; i < length; i += 3) positions[i] -= HALF
  return { time, positions, normals, sites: Object.fromEntries(directions.map(c => [c.id, groundPoint(world, c.direction)])) }
}

export function buildReplay(settings: Settings) {
  const config: PlanetConfig = { radius: settings.size, relief: settings.shape === 0 ? tuning.planets.home.relief : 0,
    shape: shapes[settings.shape], surface: surfaceKinds[settings.material], minerals: settings.resources, residents: 1, water: 0 }
  const world = new PlanetWorld(settings.seed, config)
  const frames: TerrainFrame[] = []
  const reach = Math.max(0.3, settings.size * 1.55)
  const random = randomStream(hashSeed(`${settings.seed}:chapter`))
  const clusters = generateResourceClusters(settings.seed, config)
  const origin = groundPoint(world, unit([0.55, 0.3, 1]))
  // A bounded survey, not omniscience: only deposits under the front hemisphere's survey cap are revealed.
  const scanRadius = settings.size * HALF * 1.8
  const detected = clusters.filter(c => distance(c.position, origin) <= scanRadius)
  const targets = [...detected].sort((a, b) => distance(a.position, origin) - distance(b.position, origin) || a.id.localeCompare(b.id)).slice(0, 5)
  const directions = [...clusters.map(m => ({ id: m.id, direction: unit(m.position) })),
    ...Array.from({ length: 96 }, (_, i) => ({ id: `surface-${i}`, direction: sphereDirection(i, 96) }))]
  frames.push(capture(world, 0, directions))
  let stock = 0
  const mines = targets.map((cluster, index) => {
    const direction = unit(cluster.position), start = groundPoint(world, direction)
    const time = 172 + index * 20
    // Radial tunnel in bounded brush steps, using the same density edit as the Miner.
    const depth = Math.max(0.15, Math.hypot(...start) - Math.hypot(...cluster.position))
    let removed = 0
    for (let d = 0; d <= depth + 0.05; d += 0.09) {
      const p = add(start, scale(direction, -d))
      const edit = world.edit('dig', { x: p[0], y: p[1] + HALF, z: p[2] }, 0.23)
      removed += edit.removedSamples
    }
    stock += removed
    frames.push(capture(world, time, directions))
    return { ...cluster, direction, start, time, removed, depth }
  })
  // Candidate IDs and sampling radius stay fixed before and after construction.
  const candidates: Candidate[] = directions.filter(c => c.id.startsWith('surface-') || targets.some(t => t.id === c.id)).map(({ id, direction }) => {
    const before = measure(world, direction, reach)
    const position = groundPoint(world, direction)
    const beforeReason = before.slope > tuning.gardener.plantMaxSlope ? 'Slope exceeds game planting limit'
      : before.roughness > reach * 0.2 ? 'Residual exceeds chapter roughness limit'
      : !isSowable(world, [], 'plant', position, surfaceNormal(world, position)) ? 'Unanchored ground' : 'Suitable terrain before spacing checks'
    return { id, direction, before, after: before, beforePosition: position, position, beforeReason, reason: '' }
  })
  const constructible = candidates.filter(c => Math.hypot(...c.position) > reach * 1.5 && c.before.low > -reach * 1.8)
  const ranked = [...constructible].sort((a, b) => b.before.roughness - a.before.roughness || a.id.localeCompare(b.id))
  const chosen = stock > 0 ? ranked[0] : undefined
  const initialStock = stock
  const grading: { time: number; kind: string; added: number; removed: number }[] = []
  if (chosen) {
    let added = 0, removed = 0
    for (let step = 0; step < 8; step++) {
      const metric = measure(world, chosen.direction, reach, chosen.beforePosition)
      if (Math.hypot(...metric.lowPosition) >= chosen.before.level - 0.08) break
      const before = world.exportEdits(), p = metric.lowPosition
      const fill = world.edit('add', { x: p[0], y: p[1] + HALF, z: p[2] }, reach * 0.7)
      // A chapter job may only spend the soil recovered in this experiment.
      if (fill.addedSamples > stock) { world.importEdits(before); break }
      stock -= fill.addedSamples; added += fill.addedSamples; removed += fill.removedSamples
    }
    grading.push({ time: 330, kind: 'Fill', added, removed })
    frames.push(capture(world, 330, directions))
    for (const c of candidates) {
      c.filled = measure(world, c.direction, reach, c.beforePosition)
      c.filledPosition = groundPoint(world, c.direction)
    }
    const plane = scale(chosen.direction, chosen.before.level)
    const flat = world.edit('flatten', { x: plane[0], y: plane[1] + HALF, z: plane[2] }, reach, 'radial', true)
    stock += flat.removedSamples
    grading.push({ time: 370, kind: 'Flatten', added: flat.addedSamples, removed: flat.removedSamples })
    frames.push(capture(world, 370, directions))
  }
  const structures: Structure[] = []
  for (const candidate of candidates) {
    candidate.after = measure(world, candidate.direction, reach, candidate.beforePosition)
    candidate.position = groundPoint(world, candidate.direction)
  }
  // The game prioritizes prepared ground, then flattest sites; retain rejected sites for inspection.
  const plantingOrder = [...candidates].sort((a, b) => {
    const prepared = (c: Candidate) => chosen && distance(c.position, chosen.position) < reach ? 1 : 0
    return prepared(b) - prepared(a) || a.after.slope - b.after.slope || a.id.localeCompare(b.id)
  })
  for (const c of plantingOrder) {
    const normal = surfaceNormal(world, c.position)
    c.reason = Math.hypot(...c.position) < reach ? 'No solid surface' : !surfaces[config.surface].plantable ? 'Material cannot support plants'
      : c.after.slope > tuning.gardener.plantMaxSlope ? 'Slope exceeds game planting limit'
      : c.after.roughness > reach * 0.2 ? 'Residual exceeds chapter roughness limit'
      : !isSowable(world, structures, 'plant', c.position, normal) ? 'Unanchored or too close to another plant'
      : structures.length >= 12 ? 'Suitable; outside this experiment’s 12-plant budget' : 'Selected'
    if (c.reason === 'Selected') {
      c.plantedAt = 410 + structures.length * 5
      structures.push({ id: c.id, kind: 'plant', position: c.position, normal, bornTick: c.plantedAt })
    }
  }
  const walkable = candidates.filter(c => Math.hypot(...c.position) > reach && Math.tan(c.after.slope) <= tuning.traffic.maxSlope)
  const visits: Visit[] = []
  const residents: string[] = []
  const weights = speciesHabitat.facet.weights
  if (walkable.length > 1) for (let n = 0; n < 3; n++) {
    const id = `facet-${n}`
    let node = walkable[Math.floor(random() * walkable.length)]
    residents.push(id)
    for (let time = 484; time <= 600; time += 4) {
      if (time > 484) {
        const near = walkable.filter(c => c !== node && distance(c.position, node.position) < settings.size * HALF * 1.4)
          .filter(c => Math.abs(Math.hypot(...c.position) - Math.hypot(...node.position)) / Math.max(0.01, distance(c.position, node.position)) <= tuning.traffic.maxSlope)
          .sort((a, b) => distance(a.position, node.position) - distance(b.position, node.position)).slice(0, 4)
        if (!near.length) continue
        node = near[Math.floor(random() * near.length)]
      }
      const plants = structures.filter(p => distance(p.position, node.position) < 1.2).length
      const disturbance = mines.reduce((v, m) => Math.max(v, Math.max(0, 1 - distance(m.start, node.position) / 0.9)), 0)
      const terms = { fit: fitOn('facet', config.surface), stable: Math.max(0, 1 - node.after.roughness / reach),
        quiet: Math.max(0, 1 - disturbance * surfaces[config.surface].noise * (600 - time) / 120), company: 0, plants: Math.min(1, plants / 3) }
      const score = Object.entries(weights).reduce((s, [key, weight]) => s + weight * terms[key as keyof typeof terms], 0)
      visits.push({ time, resident: id, position: [...node.position], cell: node.id, score, terms })
    }
  }
  for (const visit of visits) {
    const otherPositions = residents.filter(id => id !== visit.resident).map(id => visits.filter(v => v.resident === id && v.time <= visit.time).at(-1))
    visit.terms.company = Math.min(1, otherPositions.filter(v => v && distance(v.position, visit.position) < tuning.migration.companyRadius).length / tuning.migration.companyFull)
    visit.score = Object.entries(weights).reduce((s, [key, weight]) => s + weight * visit.terms[key], 0)
  }
  visits.sort((a, b) => a.time - b.time || a.resident.localeCompare(b.resident))
  return { settings: { ...settings }, config, frames, clusters, origin, scanRadius, detected, mines, candidates, ranked: ranked.map(c => c.id),
    chosen: chosen?.id, grading, initialStock, stock, reach, structures, residents, visits }
}
export type Replay = ReturnType<typeof buildReplay>

// Pure prefix projection. Backwards scrubbing never needs to undo a mutable heatmap.
export function replayAt(replay: Replay, time: number) {
  const visits = replay.visits.filter(v => v.time <= time)
  const cells = new Map<string, { count: number; mean: number; position: Vec3 }>()
  for (const visit of visits) {
    const cell = cells.get(visit.cell) ?? { count: 0, mean: 0, position: visit.position }
    cell.mean = (cell.mean * cell.count + visit.score) / (cell.count + 1)
    cell.count++
    cells.set(visit.cell, cell)
  }
  return { time, frame: [...replay.frames].reverse().find(f => f.time <= time)!, visits, cells,
    creatures: replay.residents.flatMap(id => { const last = [...visits].reverse().find(v => v.resident === id); return last ? [last] : [] }),
    mines: replay.mines.filter(m => m.time <= time), plants: replay.candidates.filter(c => c.plantedAt !== undefined && c.plantedAt <= time) }
}
