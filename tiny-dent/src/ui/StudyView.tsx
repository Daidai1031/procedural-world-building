import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { createRunStore, type TerrainMode } from '../state/runState'
import { registryFor } from '../state/planets'
import { startAutopilot } from '../systems/autopilot'
import { fieldCardFor, type FieldCard } from '../systems/fieldVisit'
import { planetName } from '../state/planets'
import { ModeSwitch, type PlayMode } from './ModeSwitch'
import { AutoPanel } from './AutoPanel'
import { ManualPanel } from './ManualPanel'
import { PlanetBoard } from './PlanetBoard'
import { MiniMap } from './MiniMap'
import { FieldCardPanel } from './FieldCardPanel'
import { ResidentGuidePanel } from './ResidentGuidePanel'
import type { ClayKind } from '../content/residentGuide'
import { ResidentEncounter } from './ResidentEncounter'
import { Starfield } from './Starfield'
import { SystemLabels } from './SystemLabels'
import { HoldToTravel } from './HoldToTravel'
import { SystemCaption, SystemVeil, SystemWorldList } from './SystemCaption'
import { LogisticsPanel } from './LogisticsPanel'
import { SystemCamera, useSystemLayout } from '../views/SystemCamera'
import { SystemWorlds } from '../views/SystemWorlds'
import { SystemArcs } from '../views/SystemArcs'
import { RailRoutes } from '../views/RailRoutes'
import { PlanetView } from '../views/PlanetView'
import { AtmosphereView } from '../views/AtmosphereView'
import { RemeshScheduler } from '../views/RemeshScheduler'
import { ScreenProjector, type ProjectSphere, type ProjectToScreen } from '../views/ScreenProjector'
import { SkySync } from '../views/SkySync'
import { useSystemPlanets } from '../state/useSystemPlanets'
import { arrive, clearFocus, openSystem, systemViewFrame, useSystemView } from '../state/systemView'
import { planetConfig } from '../world/planet'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { palette } from '../config/palette'
import { tuning } from '../config/tuning'
import { creatureAudio } from '../audio/creatureAudio'
import type { Vec3 } from '../systems/geometry'
import './studyView.css'

// The design pages (deployment/assemble-design.mjs) show the game's real interface by loading /game/?ui=planet, ?ui=handbook or
// ?ui=card in a frame. Nothing here is drawn again: these are the same components App.tsx mounts, on a run store of the home
// planet, with no scene behind them. The board gets a few events on a timer so its log has something to say.
const seed = '1380'
const noop = () => {}

function makeRun() {
  const store = createRunStore(seed)
  const registry = registryFor(store)
  startAutopilot(store, registry.world(seed), { miner: 2, gardener: 1, rigger: 1, builder: 1 })
  store.setState(state => ({ metrics: { ...state.metrics, capital: 40 } }))
  return { store, registry }
}

/** Things that happen on the planet while the board is open, one step before each of its samples. */
function narrate(store: ReturnType<typeof createRunStore>) {
  const hole = (n: number) => ({ id: `study-pit-${n}`, centre: [n * 0.3, 2, 0.4] as Vec3, radius: 0.18, dugBy: ['miner-0'], firstAt: 1, lastAt: 1, digs: 1, fills: [] })
  const plant = (n: number) => ({ id: `plant-${n}`, kind: 'plant' as const, position: [0.2 * n, 2, 0.1] as Vec3, normal: [0, 1, 0] as Vec3, bornTick: n })
  const steps = [
    () => store.setState(state => ({ pits: [...state.pits, hole(1), hole(2)] })),
    () => store.setState(state => ({ structures: [...state.structures, plant(1)] })),
    () => store.setState(state => ({ metrics: { ...state.metrics, capital: 120 } })),
    () => store.setState(state => ({ pits: [...state.pits, hole(3), hole(4), hole(5)] })),
    () => store.setState(state => ({ structures: [...state.structures, plant(2), plant(3)] })),
  ]
  let index = 0
  const timer = window.setInterval(() => {
    if (index >= steps.length) return window.clearInterval(timer)
    steps[index++]()
  }, 4300)
  return () => window.clearInterval(timer)
}

function Panels() {
  const { store, registry } = useMemo(makeRun, [])
  const world = useMemo(() => registry.world(seed), [registry])
  const position = useRef<Vec3 | null>(null)
  const [mode, setMode] = useState<PlayMode>('auto')
  const [tool, setTool] = useState<'terrain' | 'detector'>('terrain')
  const [brush, setBrush] = useState(1)
  const [message, setMessage] = useState('Choose crew for Autopilot')
  useEffect(() => narrate(store), [store])
  return <main data-study="planet" data-surface="rock">
    <div className="left-sidebar">
      <span className="rail-tag banner" aria-hidden="true">Crew</span>
      <div className="sidebar-controls"><ModeSwitch mode={mode} onChange={setMode} /></div>
      <section className="panel" aria-label={mode === 'auto' ? 'Auto mode controls' : 'Manual mode controls'}>
        {mode === 'auto'
          ? <AutoPanel useRunStore={store} onMessage={setMessage} onStartAutopilot={noop} onCancelAutopilot={noop} />
          : <ManualPanel useRunStore={store} tool={tool} terrainMode={'dig' as TerrainMode} flattenOrientation={'radial'}
            brush={brush} onBrush={setBrush} onTool={setTool} detectorCount={null} />}
        <p className="action-message" aria-live="polite" title={message}>{mode === 'auto' ? '' : 'Left click to shape the surface'}</p>
      </section>
    </div>
    <div className="right-sidebar">
      <span className="rail-tag banner" aria-hidden="true">Planet</span>
      <PlanetBoard store={store} registry={registry} active
        nav={<MiniMap world={world} useRunStore={store} positionRef={position} onOpen={noop} />} />
    </div>
  </main>
}

function Handbook() {
  const { store } = useMemo(makeRun, [])
  const kind: ClayKind = 'facet'
  return <main data-study="handbook" data-surface="rock">
    <ResidentGuidePanel kind={kind} seed={seed} store={store} onClose={noop} />
  </main>
}

function Card() {
  const { store, registry } = useMemo(makeRun, [])
  const card = useMemo<FieldCard>(() => {
    const state = store.getState()
    const creature = state.residents[0]
    return fieldCardFor({ id: creature.id, kind: 'resident', position: creature.position, creature, manner: 'watch' },
      seed, id => planetName(id, registry.homeSeed), { state, residents: state.residents })
  }, [store, registry])
  return <main data-study="card" data-surface="rock">
    <FieldCardPanel card={card} onClose={noop} />
  </main>
}

// The conversation with a resident (UI restyle 5.9). In the game its two speech bubbles hang over the Drifter and the resident in
// the scene; with no scene they hang over two fixed points. Closing it starts the conversation again on a fresh run.
function Encounter() {
  const [round, setRound] = useState(0)
  const { store, registry } = useMemo(makeRun, [round])
  const world = useMemo(() => registry.world(seed), [registry])
  const creature = store.getState().residents[0]
  // A page of documentation should not talk: the resident's voice stays off.
  useMemo(() => { creatureAudio.speak = () => {}; creatureAudio.conversation = () => {} }, [])
  const project = useRef<ProjectToScreen | null>(([x, y]) => ({ x, y }))
  const speakers = useCallback(() => ({ you: [innerWidth * 0.38, innerHeight * 0.5, 0] as Vec3, them: [innerWidth * 0.5, innerHeight * 0.5, 0] as Vec3 }), [])
  const restart = useCallback(() => setRound(n => n + 1), [])
  return <main data-study="encounter" data-surface="rock">
    <ResidentEncounter key={round} store={store} world={world} creatureId={creature.creatureId} readOnly={false} onClose={restart} project={project} speakers={speakers} />
  </main>
}

// The system overview: the same scene and panels App.tsx shows when the camera pulls back. Click a world to focus it, hold the
// button below it to travel (the new planet becomes the home planet of this run), and the view opens again.
function SystemScene({ store, registry, planets, layout, sphereRef }: {
  store: ReturnType<typeof createRunStore>; registry: ReturnType<typeof registryFor>; planets: ReturnType<typeof useSystemPlanets>
  layout: ReturnType<typeof useSystemLayout>; sphereRef: React.RefObject<ProjectSphere | null>
}) {
  const current = store(state => state.seed)
  const world = useMemo(() => registry.world(current), [registry, current])
  const [, setRevision] = useState(0)
  const projectRef = useRef<ProjectToScreen | null>(null)
  return <>
    <SkySync />
    <ambientLight intensity={0.55} />
    <hemisphereLight args={[palette.light.sky, palette.light.ground, 1.8]} />
    <directionalLight position={tuning.visual.sun} intensity={2} />
    <directionalLight position={[-3, -5, 2]} intensity={1.3} color={palette.light.sky} />
    <directionalLight position={[2, 1, -5]} intensity={0.6} />
    <SystemCamera layout={layout} planets={planets} store={store} />
    <SystemWorlds planets={planets} layout={layout} registry={registry} />
    <SystemArcs planets={planets} layout={layout} store={store} />
    <RailRoutes layout={layout} store={store} />
    <PlanetView world={world} baseRadius={planetConfig(current).radius * VOXEL_WORLD_SIZE} clusters={[]} collectedIds={[]} radius={1} detectorRadius={1}
      activeTool="explore" selectedMode="dig" flattenOrientation="radial" onTarget={noop} onLandHover={noop} />
    <AtmosphereView seed={current} world={world} />
    <ScreenProjector projectRef={projectRef} sphereRef={sphereRef} />
    <RemeshScheduler world={world} onRemesh={() => setRevision(n => n + 1)} />
  </>
}

function System() {
  const { store, registry } = useMemo(() => {
    const run = makeRun()
    // Enough broadcasts that answering worlds appear as stars to visit.
    run.store.setState(state => ({ signal: { ...state.signal, broadcastCount: tuning.signal.planetsAfter + 3 } }))
    return run
  }, [])
  const seedNow = store(state => state.seed)
  const planets = useSystemPlanets(store)
  const layout = useSystemLayout(planets, seedNow)
  const sphereRef = useRef<ProjectSphere | null>(null)
  const phase = useSystemView(state => state.phase)
  const view = phase !== 'orbit' && phase !== 'arriving' ? 'system' : 'orbit'
  // Seen from the side the worlds line up and cover each other; from above and a little round they spread out.
  useMemo(() => { systemViewFrame.polar = 0.95; systemViewFrame.azimuth = 0.6 }, [])
  // Open the pulled-back view now, and again each time a journey has landed.
  useEffect(() => {
    if (phase !== 'orbit') return
    const timer = window.setTimeout(() => openSystem(), 500)
    return () => window.clearTimeout(timer)
  }, [phase])
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') clearFocus() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return <main data-study="system" data-view={view} data-surface={planetConfig(seedNow).surface}>
    <Starfield view={view} />
    <Canvas className="world-canvas" camera={{ position: [0, 0, 8], fov: 42 }} dpr={[1, 2]} onPointerMissed={event => { if (event.button === 0) clearFocus() }}>
      <SystemScene key={seedNow} store={store} registry={registry} planets={planets} layout={layout} sphereRef={sphereRef} />
    </Canvas>
    <SystemLabels planets={planets} layout={layout} sphereRef={sphereRef} />
    <HoldToTravel planets={planets} layout={layout} sphereRef={sphereRef} onComplete={world => arrive({ name: world.name, previous: planets.find(p => p.active)?.name ?? '', first: !world.visited })} />
    <SystemWorldList planets={planets} />
    <LogisticsPanel useRunStore={store} planets={planets} />
    <SystemCaption planets={planets} />
    <SystemVeil />
  </main>
}

export function StudyView({ view }: { view: string }) {
  return view === 'handbook' ? <Handbook /> : view === 'card' ? <Card /> : view === 'encounter' ? <Encounter /> : view === 'system' ? <System /> : <Panels />
}
