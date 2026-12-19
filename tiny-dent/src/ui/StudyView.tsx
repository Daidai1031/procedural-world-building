import { useEffect, useMemo, useRef, useState } from 'react'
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

export function StudyView({ view }: { view: string }) {
  return view === 'handbook' ? <Handbook /> : view === 'card' ? <Card /> : <Panels />
}
