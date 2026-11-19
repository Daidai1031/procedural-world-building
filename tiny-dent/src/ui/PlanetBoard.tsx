import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { tuning } from '../config/tuning'
import { materials } from '../content/materials'
import { residentSpecies } from '../content/residents'
import { speciesHabitat } from '../content/species'
import { vegetation, surfaceVegetation } from '../content/vegetation'
import { planetName, type PlanetRegistry } from '../state/planets'
import { PixelIcon } from './PixelIcon'
import { ResidentGuidePanel } from './ResidentGuidePanel'
import { isClayKind } from '../content/residentGuide'
import type { createRunStore } from '../state/runState'
import { pendingCatchNote } from '../systems/poacher'
import { takeBulletin, type BulletinMemory, type BulletinView } from '../systems/bulletin'
import { planetSpecies } from '../systems/residents'
import { planetConfig, surfaceOf } from '../world/planet'

type Store = ReturnType<typeof createRunStore>

function viewOf(store: Store, registry: PlanetRegistry): BulletinView {
  const state = store.getState()
  const nameOf = (seed: string) => planetName(seed, registry.homeSeed)
  return {
    travelNote: registry.logistics.getState().travelNotes[state.seed],
    seed: state.seed,
    planetName: nameOf(state.seed),
    nameOf,
    pits: state.pits,
    plants: state.structures.filter(structure => structure.kind === 'plant').length,
    capital: state.metrics.capital,
    residents: state.residents.map(resident => ({
      id: resident.id, creatureId: resident.creatureId, species: resident.species,
      origin: resident.origin, life: resident.life, comfort: resident.comfort,
    })),
    planets: registry.list.getState().planets,
    poacherNote: pendingCatchNote(store, nameOf),
  }
}

/** The dot on the timeline: money and trouble stand out, everything else stays plain. */
function noteKind(text: string) {
  if (/^Funds|run ends/.test(text)) return 'money'
  if (/unhappy/.test(text)) return 'alert'
  return 'info'
}

export function PlanetBoard({ store, registry, active, nav, onResident }: { store: Store; registry: PlanetRegistry; active: boolean; nav?: ReactNode; onResident?: (creatureId: string) => void }) {
  const [shown, setShown] = useState<{ id: number; text: string; creatureId?: string; seed: string }[]>([])
  const [handbook, setHandbook] = useState(false)
  const memory = useRef<BulletinMemory | null>(null)
  const queue = useRef<{ text: string; creatureId?: string; seed: string }[]>([])
  const nextId = useRef(1)
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!active) return
    const sample = () => {
      const taken = takeBulletin(memory.current, viewOf(store, registry))
      memory.current = taken.memory
      const alerts = [...taken.alerts]
      queue.current = [...queue.current, ...taken.lines.map(text => {
        const index = alerts.findIndex(alert => alert.text === text)
        const alert = index < 0 ? undefined : alerts.splice(index, 1)[0]
        return { text, seed: store.getState().seed, creatureId: alert?.creatureId }
      })].slice(-30)
      const line = queue.current.shift()
      if (!line) return
      const id = nextId.current++
      setShown(current => [...current, { id, ...line }].slice(-tuning.bulletin.maxShown))
    }
    sample()
    const timer = window.setInterval(sample, tuning.bulletin.everyMs)
    return () => window.clearInterval(timer)
  }, [active, store, registry])

  useEffect(() => {
    const node = logRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [shown])

  return <section className="planet-board" aria-label="Planet board">
    <nav className="rail-nav" aria-label="Travel and handbook">
      {nav}
      <button type="button" className="rail-icon" title="Planet handbook" aria-label="Planet handbook" onClick={() => setHandbook(true)}><span className="rail-ico"><PixelIcon glyph="handbook" /></span></button>
    </nav>
    <p className="planet-board-title">Planet board</p>
    <div className="planet-log" ref={logRef} role="log" aria-live="polite">
      {shown.length === 0 && <p className="planet-note planet-note-wait">Listening…</p>}
      {shown.map((line, index) => <article className="planet-note" key={line.id} data-kind={noteKind(line.text)} data-latest={index === shown.length - 1}>
        <p>{line.creatureId && onResident ? <button type="button" className="planet-note-visit"
          disabled={line.seed !== store.getState().seed || !store.getState().residents.some(resident => resident.creatureId === line.creatureId)}
          onClick={() => onResident(line.creatureId!)}>{line.text}<span>Visit & listen &rarr;</span></button> : line.text}</p>
      </article>)}
    </div>
    {handbook && <PlanetHandbook store={store} registry={registry} onClose={() => setHandbook(false)} />}
  </section>
}

function groundWords(seed: string) {
  const surface = surfaceOf(seed)
  const pace = surface.hardness > 1 ? 'Digging is slow.' : surface.hardness < 1 ? 'Digging is quick.' : 'Digging keeps its usual pace.'
  const noise = surface.noise > 1 ? 'Work here disturbs the residents more.' : surface.noise < 1 ? 'Work here stays quiet.' : 'Work here disturbs the residents as usual.'
  const roots = planetConfig(seed).surface === 'fur'
    ? 'Plants can take root, and the Gardener can shear the fur instead.'
    : 'Plants can take root.'
  return `${pace} What comes out of it is ${materials[surface.material].name.toLowerCase()}. ${noise} ${roots}`
}

function PlanetHandbook({ store, registry, onClose }: { store: Store; registry: PlanetRegistry; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [guide, setGuide] = useState(false)
  const seed = store(state => state.seed)
  const capital = store(state => state.metrics.capital)
  const plants = store(state => state.structures.filter(structure => structure.kind === 'plant').length)
  const holes = store(state => state.pits.length)
  const residents = store(state => state.residents)
  const inventory = store(state => state.inventory)
  const surface = surfaceOf(seed)
  const kind = planetConfig(seed).surface
  const species = planetSpecies(seed)
  const profile = residentSpecies[species]
  const plantsHere = surfaceVegetation[kind].map(plant => vegetation[plant].name)
  const visitors = residents.filter(resident => resident.origin !== seed)
  const name = planetName(seed, registry.homeSeed)

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    return () => { if (node.open) node.close() }
  }, [])

  return createPortal(<dialog className="planet-handbook" ref={dialog} aria-labelledby="planet-handbook-title"
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === dialog.current) onClose() }}>
    <div className="planet-handbook-head">
      <p className="kicker">Planet handbook</p>
      <h2 id="planet-handbook-title">{name}</h2>
      <button type="button" onClick={onClose}>Put away</button>
    </div>
    <div className="planet-handbook-body">
      <p className="planet-handbook-line">{surface.name}. {surface.company.line}{surface.company.fine ? ` ${surface.company.fine}` : ''}</p>
      <section>
        <h3>Right now</h3>
        <p>Funds ₡{capital.toFixed(0)}. {plants} {plants === 1 ? 'plant' : 'plants'}. {holes} {holes === 1 ? 'hole' : 'holes'} remembered. {residents.length} {residents.length === 1 ? 'resident' : 'residents'}.</p>
        <p>In stock: {Object.entries(inventory).filter(([, count]) => count > 0).map(([id, count]) => `${count} ${materials[id as keyof typeof materials].name.toLowerCase()}`).join(', ') || 'nothing stored yet'}.</p>
      </section>
      <section>
        <h3>The ground</h3>
        <p>{groundWords(seed)}</p>
      </section>
      <section>
        <h3>What grows</h3>
        <p>{plantsHere.join(', ')}. A plant is one of these three, chosen once from the planet's seed, and it keeps that shape as it grows.</p>
      </section>
      <section>
        <h3>Who lives here</h3>
        {isClayKind(species) && <button type="button" className="planet-handbook-guide" onClick={() => setGuide(true)}>Open the resident manual</button>}
        {guide && isClayKind(species) && <ResidentGuidePanel kind={species} seed={seed} store={store} onClose={() => setGuide(false)} />}
        {planetConfig(seed).water > 0 && !tuning.residents.activeKinds.includes('glassfin')
          ? <p>No native residents live in this ocean.</p>
          : <p>{profile.name}. {profile.nature} {speciesHabitat[species].likes}</p>}
        {visitors.length > 0 && <p>{visitors.length === 1 ? 'One visitor is here' : `${visitors.length} visitors are here`}: {visitors.map(resident => `${residentSpecies[resident.species].name} from ${planetName(resident.origin, registry.homeSeed)}`).join(', ')}.</p>}
      </section>
      <section>
        <h3>The board</h3>
        <p>The column beside the world speaks one line at a time and keeps the earlier ones. It names new holes, plants, a world that just answered, a visitor, someone who settled, someone who grew unhappy, funds as they pass a mark, and when funds run low.</p>
      </section>
    </div>
  </dialog>, document.body)
}
