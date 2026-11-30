import { useEffect, useMemo, useRef, useState, type MouseEvent, type MutableRefObject } from 'react'
import type { createRunStore } from '../state/runState'
import { createPlanetField, type PlanetWorld } from '../world/planet'
import { groundRadius, landingQuality, mapDirection, mapPoint } from '../systems/exploration'
import { LandHint, type LandTarget } from './LandHint'
import { PoacherGlyph } from './PoacherGlyph'
import { DepotMarks } from './DepotMarks'
import { registryFor } from '../state/planets'
import type { Vec3 } from '../systems/geometry'
import { HALF } from '../systems/geometry'
import { resourceColors } from '../config/resourceColors'
import { tuning } from '../config/tuning'
import { CloseX } from './kit/CloseX'
import { Icon } from './kit/Icon'

// Every robot on the planet; kinds with more than one are numbered (Autopilot fields several).
function crewPositions(state: ReturnType<ReturnType<typeof createRunStore>['getState']>) {
  return ([['Miner', state.robots], ['Gardener', state.gardeners], ['Rigger', state.riggers], ['Leveler', state.builders]] as const).flatMap(([name, list]) =>
    list.map((robot, i) => ({ position: robot.position as Vec3, label: list.length > 1 ? `${name} ${i + 1}` : name })))
}

// D-113: where the Star Poacher is on this planet, or where he was last seen leaving it uncaught.
function poacherSpot(store: ReturnType<typeof createRunStore>): { spot: Vec3; here: boolean } | null {
  const state = store.getState()
  const body = state.poachers?.[0]
  if (body && !body.aboard) return { spot: body.position, here: true }
  const trace = registryFor(store).poachers.getState().lastSeen
  return trace && trace.planet === state.seed ? { spot: trace.spot, here: false } : null
}

const cols = 64, rows = 32
const directions = Array.from({ length: cols * rows }, (_, i) => mapDirection((i % cols + 0.5) * 800 / cols, (Math.floor(i / cols) + 0.5) * 400 / rows))
const originals = new WeakMap<PlanetWorld, number[]>()
function baseline(world: PlanetWorld, seed: string) {
  if (!originals.has(world)) {
    const field = createPlanetField(seed)
    const spacing = HALF * 2 / (tuning.grid.resolution - 1)
    const initial = { densityAt: (x: number, y: number, z: number) => field(
      Math.round((x + HALF) / spacing) * spacing - HALF,
      Math.round(y / spacing) * spacing,
      Math.round((z + HALF) / spacing) * spacing - HALF) }
    originals.set(world, directions.map(d => groundRadius(initial, d)))
  }
  return originals.get(world)!
}

export function WorldMap({ world, useRunStore, positionRef, onLand, onClose }: {
  world: PlanetWorld; useRunStore: ReturnType<typeof createRunStore>;
  positionRef: MutableRefObject<Vec3 | null>; onLand: (direction: Vec3) => boolean; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const seed = useRunStore(s => s.seed)
  const clusters = useRunStore(s => s.resourceClusters)
  const collected = useRunStore(s => s.collectedIds)
  const structures = useRunStore(s => s.structures)
  const depot = useRunStore(s => s.depot)
  const remaining = useRunStore(s => s.planetRemaining)
  const [sample, setSample] = useState(() => ({ heights: directions.map(d => groundRadius(world, d)), player: positionRef.current,
    robots: crewPositions(useRunStore.getState()), poacher: poacherSpot(useRunStore) }))
  const original = useMemo(() => baseline(world, seed), [world, seed])
  const [layers, setLayers] = useState({ resources: true, development: true })
  // D-108: hovering a place asks "Landing here?"; the hold itself lives in LandHint.
  const [target, setTarget] = useState<LandTarget | null>(null)
  const lastProbe = useRef(0)
  const hover = (event: MouseEvent<SVGSVGElement>) => {
    const now = performance.now()
    if (now - lastProbe.current < 80) return
    lastProbe.current = now
    const svg = event.currentTarget, matrix = svg.getScreenCTM()
    if (!matrix) return
    const point = svg.createSVGPoint()
    point.x = event.clientX; point.y = event.clientY
    const { x, y } = point.matrixTransform(matrix.inverse())
    const direction = mapDirection(x, y)
    setTarget({ x: event.clientX, y: event.clientY, direction, ok: landingQuality(world, direction) <= 0.13 })
  }
  useEffect(() => {
    dialog.current?.showModal()
    const timer = window.setInterval(() => {
      const state = useRunStore.getState()
      setSample({ heights: directions.map(d => groundRadius(world, d)), player: positionRef.current,
        robots: crewPositions(state), poacher: poacherSpot(useRunStore) })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [world, useRunStore, positionRef])
  const mined = clusters.filter(c => c.category === 'mineral' && collected.includes(c.id)).length
  // UI restyle: a paper card like the handbook. The kicker and the long note are tooltips; the X keeps its old label.
  return <dialog className="world-map-dialog" ref={dialog} aria-labelledby="map-title" onClose={onClose}>
    <CloseX label="Shrink back to the small map" onClick={onClose} />
    <div className="map-heading"><h2 id="map-title" className="banner stamp" title="Orbital survey / live atlas">World map</h2>
      <div className="map-layers" aria-label="Map layers">
        {(['resources', 'development'] as const).map(layer => <label key={layer} className="map-layer"><input type="checkbox" checked={layers[layer]}
          onChange={event => setLayers(current => ({ ...current, [layer]: event.target.checked }))} /><Icon name={layer === 'development' ? 'sprout' : 'gem'} />{layer === 'development' ? 'Development' : 'Resources'}</label>)}
      </div>
      <span className="map-hint chip" title="Hover a place and hold to land there · surface height map · subsurface resources projected to the surface · updates every second"><Icon name="pointer" />Hover and hold to land</span>
    </div>
    <div className="map-frame">
    <svg className="world-map" viewBox="0 0 800 400" onMouseMove={hover} onMouseLeave={() => setTarget(null)} aria-label="Equirectangular world map: terrain and resources. Hover a place and hold to land.">
      <rect width="800" height="400" fill="#d8d4c8" />
      {sample.heights.map((height, index) => {
        const change = height - original[index]
        const shade = Math.max(48, Math.min(82, 64 + (height - 2) * 25))
        const color = layers.development && Math.abs(change) > 0.08 ? change < 0 ? '#b97658' : '#d0ad62' : 'hsl(55 10% ' + shade + '%)'
        return <rect key={index} x={(index % cols) * 800 / cols} y={Math.floor(index / cols) * 400 / rows} width={800 / cols + 0.2} height={400 / rows + 0.2} fill={color} />
      })}
      {Array.from({ length: 7 }, (_, i) => <path key={'lon' + i} d={'M' + (i + 1) * 100 + ' 0 V400'} stroke="#fbfaf6" strokeOpacity=".3" fill="none" />)}
      {Array.from({ length: 3 }, (_, i) => <path key={'lat' + i} d={'M0 ' + (i + 1) * 100 + ' H800'} stroke="#fbfaf6" strokeOpacity=".3" fill="none" />)}
      {layers.resources && clusters.filter(c => !collected.includes(c.id)).map(cluster => {
        const [x, y] = mapPoint(cluster.position)
        return <g key={cluster.id} transform={'translate(' + x + ' ' + y + ')'}><title>{cluster.category + ' / subsurface deposit'}</title>
          <circle r="9" fill={resourceColors[cluster.category]} stroke="#fbfaf6" strokeWidth="1.5" />
          <text textAnchor="middle" y="3" fontSize="9" fill="#242720">M</text></g>
      })}
      {layers.development && structures.map(structure => {
        const [x, y] = mapPoint(structure.position)
        return <g key={structure.id} transform={'translate(' + x + ' ' + y + ')'}><title>{structure.kind}</title>
          {structure.kind === 'plant' ? <path d="M0 -5 L5 4 H-5 Z" fill="#3f704b" stroke="#fff" strokeWidth=".6" /> : <path d="M-4 -4 H4 V4 H-4 Z" fill="#454641" stroke="#fff" strokeWidth="1" />}</g>
      })}
      {layers.development && sample.robots.map((robot, i) => {
        const [x, y] = mapPoint(robot.position)
        return <g key={i} transform={'translate(' + x + ' ' + y + ')'}><circle r="6" fill="#353632" stroke="#fff" /><text y="-10" textAnchor="middle" fontSize="10" fill="#242720">{robot.label}</text></g>
      })}
      <DepotMarks depot={depot} />
      {sample.player && <g transform={'translate(' + mapPoint(sample.player).join(' ') + ')'}><circle r="8" fill="#426e9c" stroke="white" strokeWidth="2" /><text y="-13" textAnchor="middle" fontSize="12" fill="#253e59" stroke="#fff" strokeWidth="3" paintOrder="stroke">You</text></g>}
      {sample.poacher && (() => {
        const [x, y] = mapPoint(sample.poacher.spot)
        return <g transform={'translate(' + (x - 15) + ' ' + (y - 34) + ')'} pointerEvents="none"><title>{sample.poacher.here ? 'The Star Poacher is here' : 'The Star Poacher was last seen here'}</title>
          <PoacherGlyph size={30} /></g>
      })()}
      <text x="8" y="16" fontSize="10" fill="#353632">90° N</text><text x="8" y="390" fontSize="10" fill="#353632">90° S</text>
    </svg>
    </div>
    <div className="map-foot">
      <ul className="map-legend" aria-label="Legend">
        <li><i className="map-key" style={{ background: resourceColors.mineral, borderRadius: '50%' }} />Mineral</li>
        <li><i className="map-key map-key-plant" />Plants</li>
        <li><i className="map-key" style={{ background: '#454641' }} />Antennas</li>
        <li><Icon name="station" />Station</li>
        <li><Icon name="box" />Warehouse</li>
        <li><Icon name="alert" />Poacher</li>
        <li><i className="map-key" style={{ background: '#b97658' }} />Excavated</li>
        <li><i className="map-key" style={{ background: '#d0ad62' }} />Filled</li>
      </ul>
      <dl className="map-summary">
        <div title="Planet remaining"><dt><Icon name="terrain" /><span className="sr-only">Planet remaining</span></dt><dd>{(remaining * 100).toFixed(1)}%</dd></div>
        <div title="Minerals collected"><dt><Icon name="gem" /><span className="sr-only">Minerals collected</span></dt><dd>{mined}</dd></div>
        <div title="Living plants"><dt><Icon name="sprout" /><span className="sr-only">Living plants</span></dt><dd>{structures.filter(s => s.kind === 'plant').length}</dd></div>
      </dl>
    </div>
    <LandHint target={target} onLand={onLand} />
  </dialog>
}
