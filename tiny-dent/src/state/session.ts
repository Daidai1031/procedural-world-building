import { create } from 'zustand'
import { createRunStore } from './runState'
import { registryFor } from './planets'
import { useContractor } from './contractor'
import { captureRun, type SaveFile } from '../systems/saveGame'
import { saveWorld } from '../systems/cloudSave'

type Store = ReturnType<typeof createRunStore>

// Which run is on screen, whose it is, and whether it has changed since it was last saved.
interface Session {
  store: Store
  /** Bumps whenever a world is loaded, so the app remounts and skips the opening. */
  loaded: number
  /** The owner's name while looking at somebody else's world; that world is never saved. */
  visiting: string | null
  savedTick: number | null
  saving: boolean
}

export const useSession = create<Session>()(() => ({ store: createRunStore(''), loaded: 0, visiting: null, savedTick: null, saving: false }))

export function startSession(seed: string) {
  useSession.setState({ store: createRunStore(seed) })
  return useSession.getState().store
}

const tickOf = (store: Store) => registryFor(store).clock.getState().tick

export const hasUnsavedChanges = () => {
  const { store, visiting, savedTick } = useSession.getState()
  return !visiting && useContractor.getState().named && (savedTick === null || tickOf(store) !== savedTick)
}

// Puts a saved world on screen. `visiting` marks it as somebody else's, read-only in the sense that it is never written back.
export function loadRun(file: SaveFile, visiting: string | null) {
  const store = createRunStore(file.homeSeed)
  const registry = registryFor(store)
  const planets = file.planets.map(planet => ({ ...planet, state: planet.state.travelDefaults ? planet.state : {
    ...planet.state, travelDefaults: 1 as const,
    openness: planet.state.openness || 4, outward: planet.state.outward || 4,
  } }))
  registry.importPlanets(planets, file.known)
  registry.logistics.setState({ ...file.logistics, autoDispatch: file.logistics.autoDispatch ?? true })
  if (file.poachers) registry.poachers.setState(file.poachers)
  registry.clock.setState({ tick: file.tick })
  const active = planets.find(p => p.seed === file.activeSeed) ?? planets[0]
  store.setState(active.state)
  if (!visiting) useContractor.getState().save(file.name, file.appearance, true)
  useSession.setState(state => ({ store, loaded: state.loaded + 1, visiting, savedTick: visiting ? null : file.tick }))
}

export async function saveRun() {
  const { store, visiting, saving } = useSession.getState()
  const { name, appearance, named } = useContractor.getState()
  if (visiting || saving || !name || !named) return false
  useSession.setState({ saving: true })
  try {
    const registry = registryFor(store)
    // Settle every mesh first so the active planet's frozen copy matches what is on screen.
    registry.world(store.getState().seed).remeshDirty(Infinity)
    await saveWorld(captureRun(registry, store, name, appearance))
    useSession.setState({ savedTick: tickOf(store) })
    return true
  } finally {
    useSession.setState({ saving: false })
  }
}
