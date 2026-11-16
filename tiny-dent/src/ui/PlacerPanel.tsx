import { RobotHelp } from './RobotHelp'
import { useCallback } from 'react'
import type { createRunStore } from '../state/runState'
import { pauseGardener, setGardenerArea, setGardenerJob, startGardener } from '../systems/gardener'
import { pauseRigger, setRiggerArea, startRigger } from '../systems/rigger'
import { areaSown, placerFull, type PlacerPhase } from '../systems/placer'
import { tuning } from '../config/tuning'
import { shearPatterns, type GardenerJob } from '../content/surfaces'
import { planetConfig } from '../world/planet'

const phaseText: Record<PlacerPhase, string> = {
  idle: 'Ready', scanning: 'Surveying', moving: 'Flying to site', working: 'Working',
  paused: 'Paused', stopped: 'Stopped',
}
const track: { phase: PlacerPhase; label: string }[] = [
  { phase: 'scanning', label: 'Survey' }, { phase: 'moving', label: 'Fly' }, { phase: 'working', label: 'Work' },
]
const running = ['scanning', 'moving', 'working']
// D-088: on fur the Gardener can plant or shear.
const gardenerJobs: readonly (readonly [GardenerJob, string])[] = [['plant', 'Plant'], ['shear', 'Shear']]

const roles = {
  gardener: {
    list: 'gardeners', name: 'Gardener', title: 'Gardener 01', kind: 'plant', rules: tuning.gardener,
    help: 'Press Start: sows the flattest ground, then the plants spread', working: 'Planting', counted: 'Plants placed',
    setArea: setGardenerArea, start: startGardener, pause: pauseGardener,
  },
  rigger: {
    list: 'riggers', name: 'Rigger', title: 'Rigger 01', kind: 'antenna', rules: tuning.rigger,
    help: 'Press Start: raises antennas on the highest ground', working: 'Raising antenna', counted: 'Antennas raised',
    setArea: setRiggerArea, start: startRigger, pause: pauseRigger,
  },
} as const

// AUT-15, D-057: place a Gardener or Rigger, size its area, start or pause, and see what it is building.
export function PlacerPanel({ role, useRunStore, onMessage }: {
  role: 'gardener' | 'rigger'
  useRunStore: ReturnType<typeof createRunStore>
  onMessage: (message: string) => void
}) {
  const spec = roles[role]
  const robot = useRunStore((state) => state[spec.list][0])
  const full = useRunStore((state) => placerFull(state, spec.kind))
  const sown = useRunStore((state) => role === 'gardener' && areaSown(state, state[spec.list][0]))
  const { id, phase, stopReason, placed } = robot
  const onFur = useRunStore((state) => role === 'gardener' && planetConfig(state.seed).surface === 'fur')
  const job = useRunStore((state) => state.gardenerJob)
  const shearing = onFur && job === 'shear'
  const pattern = useRunStore((state) => state.shearPattern)
  const radius = robot.area?.radius ?? spec.rules.area.default
  const isRunning = running.includes(phase)
  const current = phase === 'paused' ? robot.resumePhase : phase
  const resize = useCallback((value: number) => {
    const area = useRunStore.getState()[spec.list][0].area
    if (area) spec.setArea(useRunStore, id, { ...area, radius: value })
  }, [useRunStore, spec, id])
  const isWaiting = phase === 'stopped' && stopReason === 'no-sites' && !full
  const toggle = () => {
    if (isRunning || isWaiting) spec.pause(useRunStore, id)
    else if (!spec.start(useRunStore, id)) {
      useRunStore.setState((state) => ({ loadout: { ...state.loadout, autoRobot: role } }))
      onMessage(`Click the planet to place the ${spec.name} first`)
    }
  }

  return <>
    <div className="panel-title">
      <h2>{spec.title}</h2>
      <RobotHelp name={spec.name} action={shearing ? 'Press Start: shears the chosen pattern into the fur' : spec.help} />
      <span className="status" data-stopped={phase === 'stopped'}>
        {phase === 'working' ? (shearing ? 'Shearing' : spec.working) : isWaiting ? (sown ? 'Area sown' : 'Waiting for ground') : full && phase === 'stopped' ? 'Capacity reached' : phaseText[phase]}
      </span>
    </div>

    {onFur && <div className="seg seg-small" role="group" aria-label="Gardener job">
      {gardenerJobs.map(([choice, label]) => <button key={choice} type="button" aria-pressed={job === choice}
        onClick={(event) => { setGardenerJob(useRunStore, choice); event.currentTarget.blur() }}>{label}</button>)}
    </div>}
    {shearing && <div className="seg seg-small" role="group" aria-label="Shearing pattern">
      {shearPatterns.map((choice) => <button key={choice} type="button" aria-pressed={pattern === choice}
        onClick={(event) => { useRunStore.setState({ shearPattern: choice }); event.currentTarget.blur() }}>{choice[0].toUpperCase() + choice.slice(1)}</button>)}
    </div>}
    <label className="slider">Work area <output>{radius.toFixed(1)}</output>
      <input type="range" min={spec.rules.area.min} max={spec.rules.area.max} step={spec.rules.area.step}
        value={radius} onChange={(event) => resize(Number(event.currentTarget.value))} />
    </label>
    <button type="button" className="btn btn-primary" data-running={isRunning || isWaiting}
      onClick={(event) => { toggle(); event.currentTarget.blur() }}>
      {isRunning || isWaiting ? 'Pause' : phase === 'paused' ? 'Resume' : 'Start'}
    </button>
    <ol className="phase-track phase-track-3" aria-label="Work cycle">
      {track.map((item) => <li key={item.phase} aria-current={current === item.phase ? 'step' : undefined}
        data-active={current === item.phase}>{item.label}</li>)}
    </ol>
    <dl className="facts">
      <dt>{shearing ? 'Cuts made' : spec.counted}</dt><dd>{placed}</dd>
    </dl>
  </>
}
