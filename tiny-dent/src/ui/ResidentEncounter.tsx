import { creatureAudio, type Emotion } from '../audio/creatureAudio'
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
import { isClayKind, residentGuide } from '../content/residentGuide'
import { CloseX } from './kit/CloseX'
import { Icon, type IconName } from './kit/Icon'
import { ManualSlot } from './manual/ManualSlot'

/** UI restyle 5.9: an icon for each satisfaction term, and a line colour for each robot kind (as in the crew panel). */
const reasonIcon: Record<string, IconName> = { Ground: 'terrain', Home: 'hole', Quiet: 'noise', Company: 'people', Plants: 'sprout' }
const crewInk: Record<CrewKind, string> = { miner: '#8a6248', gardener: '#5f8a3a', rigger: '#4f7fb0', builder: '#b07a3c' }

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
  // UI restyle 5.9: two paper notes in the scene and one order slip of choices. Everything below only draws what the
  // conversation above already decided; the long hint becomes a few chips, and its full sentence is their tooltip.
  const kind = resident.species
  const home = isClayKind(kind) ? residentGuide[kind].surface : world.surface
  const sent = reply ? /Leveler/.test(reply.you) ? 'Leveler on the way' : /Gardener/.test(reply.you) ? 'Gardener on the way' : /recall one (\w+)/.exec(reply.you)?.[1] ? `${/recall one (\w+)/.exec(reply.you)![1]} recalled` : null : null
  const mood: [IconName, string, string] = reply ? ['smile', 'Hopeful', 'up'] : reason ? resident.comfort < 0.35 ? ['frown', 'Very unhappy', 'down'] : ['frown', 'Unhappy', 'down']
    : resident.life === 'homesick' ? ['frown', 'Homesick', 'down'] : ['smile', 'Content', 'up']
  const chips: [IconName, string, boolean?][] = reply ? [] : readOnly ? [['alert', 'Owner only', true]]
    : choosingCrew || help === 'quiet' ? [['pause', 'Nearby work stops'], ['noise', 'Noise fades slowly']]
    : help === 'home' ? full ? [['alert', 'Leveler crew is full', true]] : world.surface === 'fur' ? [['scissors', 'Restores bald patches'], ['box', 'No fill used'], ['alert', 'Old scars remain', true]]
      : [['hole', 'Uses stored fill'], ['noise', 'Makes noise'], ['alert', 'May block burrows', true]]
    : help === 'plants' ? full ? [['alert', 'Gardener crew is full', true]] : [['sprout', 'Plants near this home'], ['clock', 'Growth takes time']]
    : [['people', 'Needs a home or neighbours'], ['alert', 'A robot will not fix it', true]]
  const heading = reply ? 'Done for now' : choosingCrew ? 'Recall one robot' : 'What will you do?'
  return <div className="encounter-scene" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    {isClayKind(kind) && <ResidentVoice id={creatureId} words={theySay} position={() => speakers().them ?? resident.position}
      emotion={reply ? 'satisfied' : reason?.label === 'Ground' || (!reason && resident.life === 'homesick') ? 'sad' : reason || choosingCrew ? 'dissatisfied' : 'satisfied'} />}
    <div ref={bubbles.you} className="speech speech-you" hidden>
      <div className="speech-card" key={youSay}><b className="speech-tag banner">You</b><p>{youSay}</p></div>
    </div>
    <div ref={bubbles.them} className="speech speech-them" hidden aria-live="polite">
      <div className="speech-card" key={theySay}>
        <b id="encounter-title" className="speech-tag banner stamp" data-surface={home}>{species}{number ? ` · No. ${Number(number[1]) + 1}` : ''}</b>
        <span className="speech-mood" data-tone={mood[2]}><Icon name={mood[0]} />{mood[1]}</span>
        <p>{theySay}</p>
        {!reply && !choosingCrew && reason && <span className="speech-reason"><Icon name={reasonIcon[reason.label] ?? 'heart'} />{reason.label}</span>}
        {!reply && reasons.length > 1 && <span className="speech-dots" aria-hidden="true">{reasons.map((r, i) => <i key={r.label} data-on={i === page} />)}</span>}
        {sent && <span className="speech-sent"><Icon name={/Leveler/.test(sent) ? 'terrain' : /Gardener/.test(sent) ? 'sprout' : 'robot'} />{sent}</span>}
      </div>
    </div>
    <div ref={panel} tabIndex={-1} className="encounter-replies" role="dialog" aria-labelledby="encounter-title">
      <CloseX size="sm" label="Close" onClick={onClose} />
      <div className="encounter-head">
        <span className="encounter-avatar" aria-hidden="true">{isClayKind(kind) && <span className="hb-portrait-inner"><ManualSlot type="hero" kind={kind} /></span>}</span>
        <p>{heading}</p>
      </div>
      <div className="encounter-choices" data-mode={reply ? 'reply' : choosingCrew ? 'crew' : 'ask'}>
        {reply ? <button type="button" className="crayon-btn" onClick={onClose}><Icon name="globe" />Back to the planet</button> : choosingCrew ? <>
          <div className="encounter-crew">{crewKinds.map(kind => {
            const deployed = state[encounterCrewLists[kind]].length
            return <button type="button" key={kind} className="encounter-robot" aria-label={`Recall one ${crewNames[kind]} (${deployed} deployed)`} disabled={readOnly || deployed === 0}
              onClick={() => reduce(kind)}>
              <i className="encounter-robot-dot" style={{ background: crewInk[kind] }} />
              <span className="encounter-robot-count">{deployed}</span>
              <Icon name="robot" /><b>{crewNames[kind]}</b><span className="encounter-minus">−1</span>
            </button>
          })}</div>
        </> : <>
          {help === 'quiet' && <button type="button" className="crayon-btn" disabled={readOnly || crewKinds.every(kind => state[encounterCrewLists[kind]].length === 0)} onClick={() => setChoosingCrew(true)}><Icon name="robot" />Reduce robots</button>}
          {(help === 'plants' || help === 'home') && <button type="button" className="crayon-btn" disabled={readOnly || full} onClick={send}><Icon name={help === 'home' ? 'terrain' : 'sprout'} />{help === 'home' ? world.surface === 'fur' ? 'Send a Leveler to restore fur' : 'Send a Leveler to repair nearby ground' : 'Add a tree-planting robot'}</button>}
        </>}
      </div>
      {hint && chips.length > 0 && <ul className="encounter-chips" title={hint}>{chips.map(([icon, label, risk]) => <li key={label} className="chip" data-tone={risk ? 'risk' : undefined}><Icon name={icon} />{label}</li>)}</ul>}
      {!reply && <div className="encounter-more">
        {choosingCrew ? <button type="button" className="encounter-ignore text-btn" onClick={() => setChoosingCrew(false)}><Icon name="left" />Back</button>
          : !last ? <button type="button" className="encounter-ignore text-btn" aria-label="What else is troubling you?" title="What else is troubling you?" onClick={() => setPage(page + 1)}><Icon name="chat" />What else?</button> : <span />}
        {!choosingCrew && <button type="button" className="encounter-ignore encounter-leave text-btn soft" onClick={onClose}>Leave them be<Icon name="right" /></button>}
      </div>}
    </div>
  </div>
}
