import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/outfit'
import '@fontsource/black-ops-one'
import '../style.css'
import './cinematic.css'
import { CinematicApp } from './CinematicApp'
import { loadData } from './data'
import { orderedShots, useCinematic } from './state'
import { startStudio, theatreStudio } from './studio'
import { simFor } from './Scene'
import { theatreProject } from './timeline'

// D-119: Cinematic Mode. A separate page: it never starts the game's session, saves or audio.
const root = createRoot(document.getElementById('root')!)
try {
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
