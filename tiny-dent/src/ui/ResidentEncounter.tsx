import { useEffect, useRef, useState } from 'react'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import { residentSpecies } from '../content/residents'
import { encounterCrewLists, encounterReasons, encounterWords, reduceEncounterCrew, sendEncounterGardener, sendEncounterLeveler } from '../systems/residentEncounter'
import { crewNames } from '../content/crew'
import { crewKinds, type CrewKind } from '../systems/autopilot'
import { tuning } from '../config/tuning'

export function ResidentEncounter({ store, world, creatureId, readOnly, onClose }: {
  store: ReturnType<typeof createRunStore>; world: PlanetWorld; creatureId: string; readOnly: boolean; onClose: () => void
}) {
  const [page, setPage] = useState(0)
  const [reply, setReply] = useState<{ you: string; resident: string } | null>(null)
  const [choosingCrew, setChoosingCrew] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const resident = store(state => state.residents.find(resident => resident.creatureId === creatureId))
  const state = store()
  // Keep this conversation stable while the world continues to simulate.
  const [reasons] = useState(() => resident ? encounterReasons(store.getState(), resident) : [])
  useEffect(() => {
    const previous = document.activeElement
    panel.current?.focus({ preventScroll: true })
    return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => { if (!resident) onClose() }, [resident, onClose])
  if (!resident) return null
  const reason = reasons[page]
  const last = page >= reasons.length - 1
  const number = /resident-(\d+)$/.exec(resident.id)
  const help = reason?.label === 'Quiet' ? 'quiet' : reason?.label === 'Plants' ? 'plants' : reason?.label === 'Home' ? 'home' : null
  const count = help === 'home' ? state.builders.length : state.gardeners.length
  const full = count >= tuning.autopilot.maxPerKind
  const reduce = (kind: CrewKind) => {
    if (reduceEncounterCrew(store, creatureId, kind)) setReply({ you: `I'll recall one ${crewNames[kind]}.`, resident: "Thank you. The noise will take a little time to fade." })
  }
  const send = () => {
    const leveler = help === 'home'
    const success = leveler ? sendEncounterLeveler(store, world, creatureId) : sendEncounterGardener(store, world, creatureId)
    if (success) setReply({ you: leveler ? "I've sent a Leveler to work on the ground nearby." : "I've sent another Gardener to plant near your home.",
      resident: leveler ? (world.surface === 'fur' ? "Please restore the bald patches so I have cover again." : "I hope that helps me find a safe spot. Please keep my tunnel open.") : "Thank you for listening. I'll watch for the new growth." })
  }
  return <aside ref={panel} tabIndex={-1} className="field-card resident-encounter" role="dialog" aria-labelledby="encounter-title"
    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    <p className="kicker">A moment on the surface</p>
    <div className="field-card-title"><h2 id="encounter-title">{residentSpecies[resident.species].name} {number ? `No. ${Number(number[1]) + 1}` : ''}</h2>
      <button type="button" onClick={onClose} aria-label="Close conversation">&times;</button></div>
    <div className="encounter-dialogue" aria-live="polite">
      <p className="encounter-you"><b>You</b>{reply?.you ?? (choosingCrew ? 'Which robots should I recall?' : page === 0 ? "What's making you unhappy?" : 'What else is troubling you?')}</p>
      <p><b>{residentSpecies[resident.species].name}</b>{reply?.resident ?? (choosingCrew ? "Fewer machines working nearby would give me some quiet." : reason ? encounterWords(reason) : resident.life === 'homesick' ? 'I miss my home planet. This place still feels unfamiliar.' : "Things feel better now. Thank you for coming to check on me.")}</p>
    </div>
    <div className="encounter-choices">
      {reply ? <button type="button" onClick={onClose}>Back to the planet</button> : choosingCrew ? <>
        {crewKinds.map(kind => <button type="button" key={kind} disabled={readOnly || state[encounterCrewLists[kind]].length === 0}
          onClick={() => reduce(kind)}>Recall one {crewNames[kind]} ({state[encounterCrewLists[kind]].length} deployed)</button>)}
        <button type="button" className="encounter-ignore" onClick={() => setChoosingCrew(false)}>Back</button>
      </> : <>
        {help === 'quiet' && <button type="button" disabled={readOnly || crewKinds.every(kind => state[encounterCrewLists[kind]].length === 0)} onClick={() => setChoosingCrew(true)}>Reduce robots</button>}
        {(help === 'plants' || help === 'home') && <button type="button" disabled={readOnly || full} onClick={send}>{help === 'home' ? world.surface === 'fur' ? 'Send a Leveler to restore fur' : 'Send a Leveler to repair nearby ground' : 'Add a tree-planting robot'}</button>}
        {!last && <button type="button" className="encounter-ignore" onClick={() => setPage(page + 1)}>What else is troubling you?</button>}
        <button type="button" className="encounter-ignore" onClick={onClose}>Leave them be</button>
      </>}
    </div>
    {!reply && <p className="encounter-hint">{readOnly ? "Only this world's owner can change the crew." : choosingCrew || help === 'quiet' ? 'Recall one robot of the type you choose. Nearby work stops; existing noise fades over time.' : help === 'home' ? full ? 'The Leveler crew is already full.' : world.surface === 'fur' ? 'Restores bald patches and combs fur without changing the ground or spending fill material. Old scars remain; other home requirements still apply.' : 'Levelers can fill pits and level ground, using stored material. They cannot guarantee a home repair; filling can block burrows, and work makes noise.' : help === 'plants' ? full ? 'The Gardener crew is already full.' : 'One Gardener will start planting near this home. New growth takes time.' : 'This concern needs a suitable home or neighbours; adding a robot will not solve it directly.'}</p>}

  </aside>
}
