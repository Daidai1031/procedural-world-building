import { useCallback, useState } from 'react'
import { RobotPreview } from './RobotPreview'
import { RobotHelp } from './RobotHelp'
import type { AutoRobot, createRunStore } from '../state/runState'
import { PlacerPanel } from './PlacerPanel'
import { BuilderPanel } from './BuilderPanel'
import { crewNames } from '../content/crew'
import { pauseRobot, setWorkArea, spawnRobot, startRobot, type RobotPhase, type StopReason } from '../systems/miner'
import { spawnGardener } from '../systems/gardener'
import { spawnRigger } from '../systems/rigger'
import { spawnBuilder } from '../systems/builder'
import { encounterCrewLists } from '../systems/residentEncounter'
import { tuning } from '../config/tuning'
import { AutopilotSetup, AutopilotRunning } from './AutopilotPanel'
import { AutopilotLever } from './AutopilotLever'

const phaseText: Record<RobotPhase, string> = {
  idle: 'Ready', scanning: 'Scanning', moving: 'Flying to site',
  digging: 'Digging', collecting: 'Collecting', hauling: 'To the warehouse', unloading: 'Unloading', waiting: 'Waiting for room', paused: 'Paused', stopped: 'Stopped',
}
const track: { phase: RobotPhase; label: string }[] = [
  { phase: 'scanning', label: 'Scan' }, { phase: 'moving', label: 'Fly' },
  { phase: 'digging', label: 'Dig' }, { phase: 'collecting', label: 'Collect' },
]
const running = ['scanning', 'moving', 'digging', 'collecting']
const names = crewNames

// D-025: Auto mode holds one panel per robot; the selected robot is the one a planet click places.
// D-043 updated: Autopilot is now a sub-mode within Auto, not a separate top-level mode.
export function AutoPanel({ useRunStore, onMessage, onStartAutopilot, onCancelAutopilot }: {
  useRunStore: ReturnType<typeof createRunStore>
  onMessage: (message: string) => void
  onStartAutopilot?: () => void
  onCancelAutopilot?: () => void
}) {
  const autopilotEnabled = useRunStore(s => s.autopilot.enabled)
  const [showAutopilot, setShowAutopilot] = useState(false)
  const deployed = useRunStore(state => (['miner', 'gardener', 'rigger', 'builder'] as const).filter(kind => state[encounterCrewLists[kind]].length > 0).join(','))
  const selected = useRunStore((state) => state.loadout.autoRobot)
  const choose = (robot: AutoRobot) => {
    const state = useRunStore.getState()
    const list = encounterCrewLists[robot]
    if (!state[list].length) {
      const make = { miner: spawnRobot, gardener: spawnGardener, rigger: spawnRigger, builder: spawnBuilder }[robot]
      useRunStore.setState({ [list]: [make(state.seed)], autopilot: { ...state.autopilot, counts: { ...state.autopilot.counts, [robot]: 1 } } })
    }
    useRunStore.setState((state) => ({ loadout: { ...state.loadout, autoRobot: robot } }))
    onMessage(`Left click the surface to place the ${names[robot]}`)
  }

  // The lever stays mounted across all three views so flipping it animates. ON means Autopilot is set up or running.
  const leverOn = autopilotEnabled || showAutopilot
  const flip = () => {
    if (autopilotEnabled) { onCancelAutopilot?.(); setShowAutopilot(false) }
    else if (showAutopilot) setShowAutopilot(false)
    else if (onStartAutopilot) { setShowAutopilot(true); onMessage('Choose crew for Autopilot') }
  }
  const lever = <AutopilotLever on={leverOn} onToggle={flip} />

  // Autopilot is running: show the crew roster.
  if (autopilotEnabled && onCancelAutopilot) {
    return <>{lever}<AutopilotRunning useRunStore={useRunStore} /></>
  }

  // Choosing the crew before handing over.
  if (showAutopilot && onStartAutopilot) {
    return <div className="autopilot-wrapper">
      {lever}
      <AutopilotSetup useRunStore={useRunStore} onStart={() => {
        onStartAutopilot()
        setShowAutopilot(false)
      }} />
    </div>
  }

  return <>
    {lever}
    <div className="crew-stations">
      {(['miner', 'gardener', 'rigger', 'builder'] as const).map((robot) => <section className="crew-station" data-selected={selected === robot} key={robot} aria-label={names[robot] + ' controls'} tabIndex={0}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('button, input, label, select, textarea, a, .robot-help')) return
          choose(robot)
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
          event.preventDefault()
          choose(robot)
        }}>

        <button type="button" className="crew-model" aria-label={(deployed.includes(robot) ? 'Place ' : 'Deploy ') + names[robot]} title={(deployed.includes(robot) ? 'Click to place ' : 'Click to deploy ') + names[robot]}
          aria-pressed={selected === robot} onClick={() => choose(robot)}>
          <RobotPreview role={robot} />
        </button>
        <div className="crew-controls">
          {!deployed.includes(robot) ? <p>No {names[robot]} deployed. Click the robot to deploy one.</p> : robot === 'gardener' || robot === 'rigger' ? <PlacerPanel role={robot} useRunStore={useRunStore} onMessage={onMessage} />
            : robot === 'builder' ? <BuilderPanel useRunStore={useRunStore} onMessage={onMessage} />
            : <MinerPanel useRunStore={useRunStore} onMessage={onMessage} />}
        </div>
      </section>)}
    </div>
  </>
}

// AUT-01/10: place the Miner, size its area, start or pause, and read what it is doing and why it stopped.
function MinerPanel({ useRunStore, onMessage }: {
  useRunStore: ReturnType<typeof createRunStore>
  onMessage: (message: string) => void
}) {
  const id = useRunStore((state) => state.robots[0].id)
  const phase = useRunStore((state) => state.robots[0].phase)
  const resumePhase = useRunStore((state) => state.robots[0].resumePhase)
  const radius = useRunStore((state) => state.robots[0].area?.radius ?? tuning.miner.area.default)
  const targetId = useRunStore((state) => state.robots[0].targetId)
  const collected = useRunStore((state) => state.robots[0].collectedMinerals)
  const isRunning = running.includes(phase)
  const current = phase === 'paused' ? resumePhase : phase
  const resize = useCallback((value: number) => {
    const area = useRunStore.getState().robots[0].area
    if (area) setWorkArea(useRunStore, id, { ...area, radius: value })
  }, [useRunStore, id])
  const toggle = () => {
    if (isRunning) pauseRobot(useRunStore, id)
    else if (!startRobot(useRunStore, id)) {
      useRunStore.setState((state) => ({ loadout: { ...state.loadout, autoRobot: 'miner' } }))
      onMessage('Click the planet to place the Miner first')
    }
  }

  return <>
    <div className="panel-title">
      <h2>Miner 01</h2>
      <RobotHelp name="Miner" action="Press Start to mine and collect" />
      <span className="status" data-stopped={phase === 'stopped'}>{phaseText[phase]}</span>
    </div>

    <label className="slider">Work area <output>{radius.toFixed(1)}</output>
      <input type="range" min={tuning.miner.area.min} max={tuning.miner.area.max} step={tuning.miner.area.step}
        value={radius} onChange={(event) => resize(Number(event.currentTarget.value))} />
    </label>
    <button type="button" className="btn btn-primary" data-running={isRunning}
      onClick={(event) => { toggle(); event.currentTarget.blur() }}>
      {isRunning ? 'Pause' : phase === 'paused' ? 'Resume' : 'Start'}
    </button>
    <ol className="phase-track" aria-label="Work cycle">
      {track.map((item) => <li key={item.phase} aria-current={current === item.phase ? 'step' : undefined}
        data-active={current === item.phase}>{item.label}</li>)}
    </ol>
    <dl className="facts">
      <dt>Target</dt><dd>{targetId ?? '—'}</dd>
      <dt>Minerals mined</dt><dd>{collected}</dd>
    </dl>
  </>
}
