import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { tuning } from '../config/tuning'
import { materials } from '../content/materials'
import { residentSpecies } from '../content/residents'
import { speciesHabitat } from '../content/species'
import { vegetation, surfaceVegetation } from '../content/vegetation'
import { planetName, type PlanetRegistry } from '../state/planets'
import { Icon, type IconName } from './kit/Icon'
import { CloseX } from './kit/CloseX'
import { ManualSlot } from './manual/ManualSlot'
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
  if (/^Funds|run ends/.test(text)) return /low|run ends/.test(text) ? 'alert' : 'money'
  if (/unhappy/.test(text)) return 'alert'
  return 'info'
}

/** UI restyle 5.6: a small square before each line says what kind of news it is. Read from the words only. */
function noteIcon(text: string): IconName {
  if (/^Funds|run ends|₡/.test(text)) return 'coin'
  if (/unhappy/.test(text)) return 'frown'
  if (/hole/.test(text)) return 'hole'
  if (/plant|grow|tree/i.test(text)) return 'sprout'
  if (/answer|signal|world/i.test(text)) return 'signal'
  if (/Poacher|poacher/.test(text)) return 'alert'
  if (/visitor|settled|arriv|resident/i.test(text)) return 'people'
  if (/train|station|warehouse/i.test(text)) return 'train'
  return 'home'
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
      <button type="button" className="rail-handbook" title="Planet handbook" aria-label="Planet handbook" onClick={() => setHandbook(true)}><Icon name="book" />Handbook</button>
    </nav>
    <p className="sr-only">Planet board</p>
    <div className="planet-log" ref={logRef} role="log" aria-live="polite">
      {shown.length === 0 && <p className="planet-note planet-note-wait">Listening…</p>}
      {shown.map((line, index) => <article className="planet-note" key={line.id} data-kind={noteKind(line.text)} data-latest={index === shown.length - 1}>
        <span className="planet-note-icon" data-icon={noteIcon(line.text)} aria-hidden="true"><Icon name={noteIcon(line.text)} /></span>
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

  // UI restyle 5.7: the handbook is a card of icons and numbers. Every sentence it used to print is kept as the tooltip of
  // the part it describes. The company line is no longer shown (the data stays in content/surfaces.ts).
  const stock = Object.entries(inventory).filter(([, count]) => count > 0).map(([id, count]) => `${count} ${materials[id as keyof typeof materials].name.toLowerCase()}`).join(', ') || 'nothing stored yet'
  const natives = residents.filter(resident => resident.species === species).length
  const pips = [
    { icon: 'shovel', label: 'Dig speed', level: surface.hardness > 1 ? 1 : surface.hardness < 1 ? 3 : 2 },
    { icon: 'noise', label: 'Noise', level: surface.noise > 1 ? 3 : surface.noise < 1 ? 1 : 2 },
    { icon: 'roots', label: 'Roots', level: surface.plantable ? 3 : 0 },
  ] as const
  const plantIcons = ['tree', 'bush', 'sprout'] as const
  return createPortal(<dialog className="planet-handbook" data-surface={kind} ref={dialog} aria-labelledby="planet-handbook-title"
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === dialog.current) onClose() }}>
    <div className="hb-card">
      <CloseX label="Put away" onClick={onClose} />
      <div className="hb-head">
        <span className="hb-globe" aria-hidden="true" />
        <div>
          <p className="sr-only">Planet handbook</p>
          <h2 id="planet-handbook-title" className="banner stamp">{name}</h2>
          <span className="hb-material"><i aria-hidden="true" />{surface.name}</span>
        </div>
      </div>
      <dl className="hb-stats">
        {([['coin', 'funds', capital.toFixed(0), `Funds ₡${capital.toFixed(0)}. In stock: ${stock}.`],
          ['sprout', plants === 1 ? 'plant' : 'plants', plants, `${plants} ${plants === 1 ? 'plant' : 'plants'}`],
          ['hole', holes === 1 ? 'hole' : 'holes', holes, `${holes} ${holes === 1 ? 'hole' : 'holes'} remembered`],
          ['people', residents.length === 1 ? 'resident' : 'residents', residents.length, `${residents.length} ${residents.length === 1 ? 'resident' : 'residents'}`]] as const)
          .map(([icon, label, value, full]) => <div key={icon} title={full}><Icon name={icon} /><dd>{value}</dd><dt>{label}</dt></div>)}
      </dl>
      <ul className="hb-ground" title={groundWords(seed)}>
        {pips.map(pip => <li key={pip.label}><Icon name={pip.icon} /><b>{pip.label}</b>
          <span className="hb-pips" role="img" aria-label={`${pip.level} of 3`}>{[0, 1, 2].map(i => <i key={i} data-on={i < pip.level} />)}</span></li>)}
      </ul>
      <ul className="hb-grows" title={`${plantsHere.join(', ')}. A plant is one of these three, chosen once from the planet's seed, and it keeps that shape as it grows.`}>
        {plantsHere.map((plant, i) => <li key={plant}><Icon name={plantIcons[i % 3]} />{plant}</li>)}
      </ul>
      <div className="hb-who" title={`${profile.name}. ${profile.nature} ${speciesHabitat[species].likes}`}>
        <span className="hb-portrait" aria-hidden="true">{isClayKind(species) && <span className="hb-portrait-inner"><ManualSlot type="hero" kind={species} /></span>}</span>
        <div><b>{profile.name}</b><small>Native · {natives} here</small>
          {visitors.length > 0 && <small>{visitors.length === 1 ? 'One visitor is here' : `${visitors.length} visitors are here`}: {visitors.map(resident => `${residentSpecies[resident.species].name} from ${planetName(resident.origin, registry.homeSeed)}`).join(', ')}.</small>}</div>
        {isClayKind(species) && <button type="button" className="planet-handbook-guide crayon-btn sm" aria-label="Open the resident manual" onClick={() => setGuide(true)}><Icon name="book" />Manual</button>}
      </div>
      {guide && isClayKind(species) && <ResidentGuidePanel kind={species} seed={seed} store={store} onClose={() => setGuide(false)} />}
      <span className="hb-help" tabIndex={0} role="note" aria-label="About the board"
        title="The column beside the world speaks one line at a time and keeps the earlier ones. It names new holes, plants, a world that just answered, a visitor, someone who settled, someone who grew unhappy, funds as they pass a mark, and when funds run low."><Icon name="help" /></span>
    </div>
  </dialog>, document.body)
}
