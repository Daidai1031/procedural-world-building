import { MusicLifecycle } from './audio/useMusic'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { readStartup } from './config/startup'
import { loadRun, startSession, useSession } from './state/session'
import { captureRun } from './systems/saveGame'
import { registryFor } from './state/planets'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/outfit'
import '@fontsource/audiowide'
import './style.css'

// DBG-01, TECH-04: initialize the one run store before mounting the view.
const startup = readStartup(window.location.search)
startSession(startup.seed)
if (startup.debug) (window as unknown as { __run: unknown }).__run = useSession.getState().store
if (startup.debug) Object.assign(window, { __session: useSession, __loadRun: loadRun, __capture: captureRun, __registryFor: registryFor })
// Travelling replaces the seed; remount the app so each planet's views rebuild from its stored world. The title plays once.
let introPlayed = false
// Loading a saved world builds a new run store, so the whole app remounts without the title.
function Root() {
  const { store: useRunStore, loaded } = useSession()
  const seed = useRunStore(state => state.seed)
  const intro = !introPlayed && loaded === 0
  introPlayed = true
  return <App key={`${loaded}:${seed}`} useRunStore={useRunStore} debug={startup.debug} intro={intro && seed === startup.seed} />
}
createRoot(document.getElementById('root')!).render(<><MusicLifecycle /><Root /></>)
