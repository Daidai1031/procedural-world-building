import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Points, PointsMaterial } from 'three'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import type { NavEdge, NavGraph } from '../graph/surfaceGraph'
import { hasNavGraph, navGraph } from '../systems/traffic'
import { planFootprints } from '../systems/footprints'
import { scale, type Vec3 } from '../systems/geometry'
import { palette } from '../config/palette'
import { tuning } from '../config/tuning'
import { useNavLayers } from '../state/navLayers'

const LIFT = 0.05
const lifted = (p: Vec3): Vec3 => scale(p, 1 + LIFT / Math.max(Math.hypot(...p), 0.1))

// Small dents, one mesh per traffic layer. A print that lands on another deepens that dent instead of floating a second disc.
// Each is the dent, a ridge of the soil it pushed up beside it, and a skirt that fades back into the ground.
function footprints(world: PlanetWorld, graph: NavGraph, edges: readonly NavEdge[]) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const shade = new Color(palette.road.road), rim = new Color(palette.road.path), sunk = new Color('#2c2a26'), heaped = new Color('#f4efe6')
  const tone = new Color(), lip = new Color(), soil = new Color(), slope = new Color()
  for (const print of planFootprints(world, graph, edges)) {
    const worn = Math.min(1, print.overlaps / 3)
    tone.copy(shade).lerp(sunk, worn)
    lip.copy(rim).lerp(sunk, worn)
    soil.copy(lip).lerp(heaped, 0.35)
    const first = colors.length / 4
    // The floor of the dent is the darkest part; the slope up to the lip is lighter, and the soil beside it lightest.
    positions.push(...print.floor)
    colors.push(tone.r * 0.7, tone.g * 0.7, tone.b * 0.7, 1)
    slope.copy(tone).lerp(lip, 0.5)
    const rings: [Vec3[], Color, number][] = [[print.rim, slope, 1], [print.ridge, soil, 1], [print.skirt, soil, 0]]
    for (const [ring, tint, alpha] of rings) for (const vertex of ring) { positions.push(...vertex); colors.push(tint.r, tint.g, tint.b, alpha) }
    for (let i = 0; i < 8; i += 1) {
      const j = (i + 1) % 8
      indices.push(first, first + 1 + i, first + 1 + j)
      for (let r = 0; r < 2; r += 1) {
        const inner = first + 1 + r * 8, outer = inner + 8
        indices.push(inner + i, outer + i, outer + j, inner + i, outer + j, inner + j)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4))
  geometry.setIndex(indices)
  return geometry
}

const ribbonMaterial = (color: string, opacity: number) => new MeshBasicMaterial({ color: new Color(color), transparent: opacity < 1, opacity, vertexColors: true, side: DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })

// RDS-09: footprints, worn tracks, heat and nodes, each its own layer. The ground graph is derived from the terrain;
// this reads the planet's heat and roads twice a second and redraws only what changed.
export function RoadsView({ world, store }: { world: PlanetWorld; store: ReturnType<typeof createRunStore> }) {
  const group = useRef<Group>(null)
  const last = useRef('')
  const built = useRef<{ paths?: Mesh; roads?: Mesh; picked?: Mesh; heat?: LineSegments; nodes?: Points }>({})
  const clock = useRef(0)
  const materials = useMemo(() => ({
    paths: ribbonMaterial('#ffffff', 0.42), roads: ribbonMaterial('#ffffff', 0.68), picked: ribbonMaterial(palette.road.pick, 0.9),
    heat: new LineBasicMaterial({ vertexColors: true }), nodes: new PointsMaterial({ color: palette.road.node, size: 3, sizeAttenuation: false }),
  }), [])
  useEffect(() => () => { Object.values(built.current).forEach(object => object?.geometry.dispose()); Object.values(materials).forEach(m => m.dispose()) }, [materials])

  useFrame((_, delta) => {
    const layers = useNavLayers.getState()
    const root = group.current
    if (!root) return
    clock.current += delta
    const state = store.getState()
    const active = (hasNavGraph(world) || layers.nodes) && (state.nav.roads.length > 0 || Object.keys(state.nav.heat).length > 0 || layers.nodes)
    if (!active) { root.visible = false; return }
    root.visible = true
    if (clock.current < 0.5 && last.current) return
    clock.current = 0
    const graph = navGraph(world, state.seed)
    const { pathAt, roadAt } = tuning.traffic
    const roads = new Set(state.nav.roads)
    const signature = [world.meshVersion, state.nav.roads.join(), Object.entries(state.nav.heat).map(([id, h]) => id + (h >= pathAt ? 'p' : h > 0 ? 't' : '')).join(), graph.edges.filter(e => !e.passable).length, layers.selected, layers.nodes, layers.heat].join('|')
    if (signature === last.current) return
    last.current = signature
    const parts = built.current
    const set = <K extends keyof typeof parts>(key: K, make: () => NonNullable<(typeof parts)[K]> | undefined) => {
      parts[key]?.geometry.dispose()
      root.remove(parts[key] as never)
      parts[key] = make() as never
      if (parts[key]) root.add(parts[key] as never)
    }
    const edgesOf = (ids: Iterable<string>) => [...ids].map(id => graph.edges[graph.byId.get(id) ?? -1]).filter(Boolean)
    const mesh = (edges: NavEdge[], material: MeshBasicMaterial) => { const m = new Mesh(footprints(world, graph, edges), material); m.renderOrder = 3; m.raycast = () => {}; m.frustumCulled = false; return m }
    const hot = edgesOf(Object.keys(state.nav.heat).filter(id => state.nav.heat[id] > 0 && !roads.has(id)))
    set('paths', () => mesh(hot.filter(e => e.passable), materials.paths))
    set('roads', () => mesh(edgesOf(roads).filter(e => e.passable), materials.roads))
    set('picked', () => layers.selected ? mesh(edgesOf([layers.selected]), materials.picked) : undefined)
    set('heat', () => {
      const edges = edgesOf(Object.keys(state.nav.heat))
      const positions: number[] = [], colors: number[] = []
      const cold = new Color(palette.road.cold), warm = new Color(palette.road.warm), tint = new Color()
      for (const edge of edges) {
        tint.copy(cold).lerp(warm, Math.min(1, state.nav.heat[edge.id] / roadAt))
        for (const n of [edge.a, edge.b]) { positions.push(...lifted(graph.nodes[n].pos)); colors.push(tint.r, tint.g, tint.b) }
      }
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
      const lines = new LineSegments(geometry, materials.heat)
      lines.frustumCulled = false
      lines.raycast = () => {}
      return lines
    })
    set('nodes', () => {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new Float32BufferAttribute(graph.nodes.filter(n => n.valid).flatMap(n => lifted(n.pos)), 3))
      const points = new Points(geometry, materials.nodes)
      points.frustumCulled = false
      points.raycast = () => {}
      return points
    })
  })
  // Layer switches only show or hide what is already built, so toggling one never rebuilds.
  useFrame(() => {
    const layers = useNavLayers.getState()
    const parts = built.current
    if (parts.paths) parts.paths.visible = layers.paths
    if (parts.roads) parts.roads.visible = layers.roads
    if (parts.heat) parts.heat.visible = layers.heat
    if (parts.nodes) parts.nodes.visible = layers.nodes
  })
  return <group ref={group} visible={false} />
}
