import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/outfit'
import '@fontsource/black-ops-one'
import '@fontsource-variable/jetbrains-mono'
import '../style.css'
import './cinematic.css'
import './planetgen/planetgen.css'
import './crewwork/crewwork.css'
import './planets/planets.css'
import './breakdown/breakdown.css'
import { CinematicApp } from './CinematicApp'
import { loadData } from './data'
import { orderedShots, useCinematic } from './state'
import { startStudio, theatreStudio } from './studio'
import { simFor } from './Scene'
import { theatreProject } from './timeline'

// D-119: Cinematic Mode. A separate page: it never starts the game's session, saves or audio.
const root = createRoot(document.getElementById('root')!)
// D-121/D-122: ?view=planet is the B01 planet-generation sequence and ?view=crew the B02 robots; neither needs the shot
// data or Theatre.
const view = new URLSearchParams(location.search).get('view')
if (view === 'planet') {
  const { PlanetGenApp } = await import('./planetgen/PlanetGenApp')
  root.render(<PlanetGenApp />)
} else if (view === 'breakdown') {
  // D-128: the technical breakdown, the title page and the four sequences on one clock.
  const { BreakdownApp } = await import('./breakdown/BreakdownApp')
  root.render(<BreakdownApp />)
} else if (view === 'planets') {
  // D-127: B04, five planets and five crews: the shipped episodes, run for a stretch each.
  const { PlanetsApp } = await import('./planets/PlanetsApp')
  root.render(<PlanetsApp />)
} else if (view === 'crew' || view === 'residents') {
  const { CrewWorkApp } = await import('./crewwork/CrewWorkApp')
  root.render(<CrewWorkApp />)
} else try {
  const data = await loadData()
  // The Theatre project must exist with its saved keyframes before any sheet is made; the editor attaches first in dev.
  if (import.meta.env.DEV) await startStudio()
  const project = theatreProject(data.theatre ?? undefined)
  const first = orderedShots(data)[0]?.id ?? null
  useCinematic.setState({ data, shotId: first })
  if (import.meta.env.DEV) Object.assign(window, { __cinematic: useCinematic, __theatre: project, __studio: theatreStudio(), __simFor: simFor })
  root.render(<CinematicApp />)
} catch (error) {
  root.render(<p className="fallback">Cinematic Mode could not load its data: {String(error)}</p>)
}
