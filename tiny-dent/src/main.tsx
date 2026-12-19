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
import '@fontsource/black-ops-one'
import { SvgFilters } from './ui/kit/SvgFilters'
import { ShovelCursor } from './ui/kit/ShovelCursor'
import { AudioCredits } from './ui/AudioCredits'
import { StudyView } from './ui/StudyView'
import './style.css'

// DBG-01, TECH-04: initialize the one run store before mounting the view.
const startup = readStartup(window.location.search)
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
const root = createRoot(document.getElementById('root')!)
const study = new URLSearchParams(location.search).get('ui')
if (study) {
  // The design pages frame this: the real interface panels with no scene behind them.
  root.render(<><SvgFilters /><StudyView view={study} /></>)
} else if (new URLSearchParams(location.search).has('audio-credits')) {
  root.render(<><SvgFilters /><AudioCredits onClose={() => location.assign(new URL('../#behind', location.href))} /></>)
} else {
  startSession(startup.seed)
  if (startup.debug) Object.assign(window, { __run: useSession.getState().store, __session: useSession, __loadRun: loadRun, __capture: captureRun, __registryFor: registryFor })
  root.render(<><SvgFilters /><ShovelCursor /><MusicLifecycle /><Root /></>)
}
