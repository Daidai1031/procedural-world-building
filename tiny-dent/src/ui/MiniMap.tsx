import { useEffect, useState, type MutableRefObject } from 'react'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import { createPlanetField, type PlanetWorld } from '../world/planet'
import { groundRadius, mapDirection, mapPoint } from '../systems/exploration'
import { HALF, type Vec3 } from '../systems/geometry'
import { resourceColors } from '../config/resourceColors'
import { tuning } from '../config/tuning'
import { PoacherGlyph } from './PoacherGlyph'
import { DepotMarks } from './DepotMarks'

// The world map, kept small in the side rail so the whole planet is always in view. Pressing it brings up the large map in the
// middle of the screen (ui/WorldMap.tsx); closing that shrinks back to this. It is coarse (32 x 16) and only looks at the ground
// again when the terrain has changed, so it costs almost nothing while nothing is being dug.
const cols = 32, rows = 16
const directions = Array.from({ length: cols * rows }, (_, i) => mapDirection((i % cols + 0.5) * 800 / cols, (Math.floor(i / cols) + 0.5) * 400 / rows))
const originals = new WeakMap<PlanetWorld, number[]>()
function baseline(world: PlanetWorld, seed: string) {
  let found = originals.get(world)
  if (!found) {
    const field = createPlanetField(seed)
    const spacing = HALF * 2 / (tuning.grid.resolution - 1)
    const initial = { densityAt: (x: number, y: number, z: number) => field(
      Math.round((x + HALF) / spacing) * spacing - HALF, Math.round(y / spacing) * spacing, Math.round((z + HALF) / spacing) * spacing - HALF) }
    found = directions.map(d => groundRadius(initial, d))
    originals.set(world, found)
  }
  return found
}

type Store = ReturnType<typeof createRunStore>
function poacherSpot(store: Store): Vec3 | null {
  const state = store.getState()
  const body = state.poachers?.[0]
  if (body && !body.aboard) return body.position
  const trace = registryFor(store).poachers.getState().lastSeen
  return trace && trace.planet === state.seed ? trace.spot : null
}

export function MiniMap({ world, useRunStore, positionRef, onOpen }: {
  world: PlanetWorld; useRunStore: Store; positionRef: MutableRefObject<Vec3 | null>; onOpen: () => void
}) {
  const seed = useRunStore(state => state.seed)
  const clusters = useRunStore(state => state.resourceClusters)
  const collected = useRunStore(state => state.collectedIds)
  const depot = useRunStore(state => state.depot)
  const [heights, setHeights] = useState(() => directions.map(d => groundRadius(world, d)))
  const [live, setLive] = useState<{ player: Vec3 | null; poacher: Vec3 | null }>({ player: null, poacher: null })
  useEffect(() => {
    let seen = world.edits
    setHeights(directions.map(d => groundRadius(world, d)))
    const timer = window.setInterval(() => {
      if (world.edits !== seen) { seen = world.edits; setHeights(directions.map(d => groundRadius(world, d))) }
      setLive({ player: positionRef.current, poacher: poacherSpot(useRunStore) })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [world, useRunStore, positionRef])
  const original = baseline(world, seed)
  return <button type="button" className="mini-map" onClick={onOpen} title="World map & landing" aria-label="World map and landing. Press to enlarge.">
    <svg viewBox="0 0 800 400" aria-hidden="true">
      <rect width="800" height="400" fill="#d8d4c8" />
      {heights.map((height, index) => {
        const change = height - original[index]
        const shade = Math.max(48, Math.min(82, 64 + (height - 2) * 25))
        const color = Math.abs(change) > 0.08 ? change < 0 ? '#b97658' : '#d0ad62' : 'hsl(55 10% ' + shade + '%)'
        return <rect key={index} x={(index % cols) * 800 / cols} y={Math.floor(index / cols) * 400 / rows} width={800 / cols + 0.3} height={400 / rows + 0.3} fill={color} />
      })}
      {clusters.filter(c => !collected.includes(c.id)).map(cluster => {
        const [x, y] = mapPoint(cluster.position)
        return <circle key={cluster.id} cx={x} cy={y} r="11" fill={resourceColors[cluster.category]} stroke="#fbfaf6" strokeWidth="3" />
      })}
      <DepotMarks depot={depot} size={2.6} />
      {live.player && <circle cx={mapPoint(live.player)[0]} cy={mapPoint(live.player)[1]} r="14" fill="#426e9c" stroke="#fff" strokeWidth="4" />}
      {live.poacher && <g transform={`translate(${mapPoint(live.poacher)[0] - 32} ${mapPoint(live.poacher)[1] - 72})`}><PoacherGlyph size={64} /></g>}
    </svg>
    <span className="mini-map-expand" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 1.5h4v4M12.5 1.5 8 6M5.5 12.5h-4v-4M1.5 12.5 6 8" />
      </svg>
    </span>
  </button>
}
