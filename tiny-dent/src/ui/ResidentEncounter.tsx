import { creatureAudio, type Emotion } from '../audio/creatureAudio'
import { isClayKind } from '../content/residentGuide'
import { useDialogueMusic } from '../audio/useMusic'
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import type { Vec3 } from '../systems/geometry'
import type { ProjectToScreen } from '../views/ScreenProjector'
import { residentSpecies } from '../content/residents'
import { encounterCrewLists, encounterReasons, encounterWords, reduceEncounterCrew, sendEncounterGardener, sendEncounterLeveler } from '../systems/residentEncounter'
import { crewNames } from '../content/crew'
import { crewKinds, type CrewKind } from '../systems/autopilot'
import { tuning } from '../config/tuning'

type Speakers = () => { you: Vec3 | null; them: Vec3 | null }

// The Drifter and the resident stand face to face in the middle of the picture (SurfaceCamera's two-shot); what each
// says hangs over its head, and the player's replies wait at the bottom of the screen.
function useBubbles(project: RefObject<ProjectToScreen | null>, speakers: Speakers) {
  const you = useRef<HTMLDivElement>(null)
  const them = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0
    const place = () => {
      frame = requestAnimationFrame(place)
      const toScreen = project.current
      const heads = speakers()
      const points = { you: heads.you && toScreen?.(heads.you), them: heads.them && toScreen?.(heads.them) }
      for (const [key, bubble] of [['you', you.current], ['them', them.current]] as const) {
        if (!bubble) continue
        const point = points[key]
        bubble.hidden = !point
        if (!point) continue
        const other = points[key === 'you' ? 'them' : 'you']
        // Each bubble leans away from the other speaker, so the two never cover each other.
        bubble.dataset.lean = other && other.x > point.x ? 'left' : 'right'
        const x = Math.min(window.innerWidth - 24, Math.max(24, point.x))
        const y = Math.min(window.innerHeight - 24, Math.max(96, point.y))
        bubble.style.transform = `translate(${x}px, ${y}px)`
      }
    }
    place()
    return () => cancelAnimationFrame(frame)
  }, [project, speakers])
  return { you, them }
}

function ResidentVoice({ id, words, emotion, position }: { id: string; words: string; emotion: Emotion; position: () => Vec3 }) {
  const place = useRef(position)
  place.current = position
  useEffect(() => {
    creatureAudio.conversation(true)
    return () => creatureAudio.conversation(false)
  }, [id])
  useEffect(() => { creatureAudio.speak(emotion, place.current()) }, [id, words, emotion])
  return null
}

export function ResidentEncounter({ store, world, creatureId, readOnly, onClose, project, speakers }: {
  store: ReturnType<typeof createRunStore>; world: PlanetWorld; creatureId: string; readOnly: boolean; onClose: () => void
  project: RefObject<ProjectToScreen | null>; speakers: Speakers
}) {
  useDialogueMusic()
  const [page, setPage] = useState(0)
  const [reply, setReply] = useState<{ you: string; resident: string } | null>(null)
  const [choosingCrew, setChoosingCrew] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const bubbles = useBubbles(project, speakers)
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
  const species = residentSpecies[resident.species].name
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
  const youSay = reply?.you ?? (choosingCrew ? 'Which robots should I recall?' : page === 0 ? "What's making you unhappy?" : 'What else is troubling you?')
  const theySay = reply?.resident ?? (choosingCrew ? "Fewer machines working nearby would give me some quiet." : reason ? encounterWords(reason) : resident.life === 'homesick' ? 'I miss my home planet. This place still feels unfamiliar.' : "Things feel better now. Thank you for coming to check on me.")
  const hint = reply ? null : readOnly ? "Only this world's owner can change the crew." : choosingCrew || help === 'quiet' ? 'Recall one robot of the type you choose. Nearby work stops; existing noise fades over time.' : help === 'home' ? full ? 'The Leveler crew is already full.' : world.surface === 'fur' ? 'Restores bald patches and combs fur without changing the ground or spending fill material. Old scars remain; other home requirements still apply.' : 'Levelers can fill pits and level ground, using stored material. They cannot guarantee a home repair; filling can block burrows, and work makes noise.' : help === 'plants' ? full ? 'The Gardener crew is already full.' : 'One Gardener will start planting near this home. New growth takes time.' : 'This concern needs a suitable home or neighbours; adding a robot will not solve it directly.'
  return <div className="encounter-scene" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    {isClayKind(resident.species) && <ResidentVoice id={creatureId} words={theySay} position={() => speakers().them ?? resident.position}
      emotion={reply ? 'satisfied' : reason?.label === 'Ground' || (!reason && resident.life === 'homesick') ? 'sad' : reason || choosingCrew ? 'dissatisfied' : 'satisfied'} />}
    <div ref={bubbles.you} className="speech speech-you" hidden>
      <p key={youSay}><b>You</b>{youSay}</p>
    </div>
    <div ref={bubbles.them} className="speech speech-them" hidden aria-live="polite">
      <p key={theySay}><b id="encounter-title">{species}{number ? ` No. ${Number(number[1]) + 1}` : ''}</b>{theySay}</p>
    </div>
    <div ref={panel} tabIndex={-1} className="encounter-replies" role="dialog" aria-labelledby="encounter-title">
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
      {hint && <p className="encounter-hint">{hint}</p>}
    </div>
  </div>
}
