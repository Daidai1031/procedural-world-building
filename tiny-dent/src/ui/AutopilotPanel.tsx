import { useMemo } from 'react'
import { RobotPreview } from './RobotPreview'
import type { createRunStore } from '../state/runState'
import { crewNames } from '../content/crew'
import { crewKinds, setAutoBroadcast, setAutopilotCount, type CrewKind } from '../systems/autopilot'
import { antennaCount } from '../systems/signal'
import { tuning } from '../config/tuning'
import { Icon, type IconName } from './kit/Icon'

type Store = ReturnType<typeof createRunStore>

const names: Record<CrewKind, string> = crewNames
const jobs: Record<CrewKind, string> = {
  miner: 'Digs ore and sells it',
  gardener: 'Sows the flattest ground; plants spread from there',
  rigger: 'Raises antennas on high ground',
  builder: 'Repairs holes and trims obstructions',
}
const phaseText: Record<string, string> = {
  idle: 'Ready', scanning: 'Scanning', moving: 'Flying', digging: 'Digging', collecting: 'Collecting',
  working: 'Working', paused: 'Waiting for funds', stopped: 'Resting',
}
// UI restyle 5.6: each robot kind and each phase gets a line icon; the counters are icons with their words as tooltips.
const kindIcon: Record<CrewKind, IconName> = { miner: 'gem', gardener: 'sprout', rigger: 'antenna', builder: 'terrain' }
/** Line colours for the crew icons in the panel (UI only; the robots' own band colours stay in config/palette.ts). */
const kindInk: Record<CrewKind, string> = { miner: '#8a6248', gardener: '#5f8a3a', rigger: '#4f7fb0', builder: '#b07a3c' }
const phaseIcon = (kind: CrewKind, phase: string): IconName => ({ scanning: 'scan', moving: 'fly', digging: 'dig', collecting: 'gem', idle: 'clock', paused: 'pause', stopped: 'pause' } as Record<string, IconName>)[phase] ?? kindIcon[kind]
const BROADCAST_NOTE = `Sends a signal every ${tuning.autopilot.broadcastEvery / tuning.miner.tickRate} s while antennas stand, until every distant planet has answered.`

function BroadcastToggle({ useRunStore }: { useRunStore: Store }) {
  const on = useRunStore(s => s.autopilot.autoBroadcast)
  return <label className="autopilot-toggle" title={BROADCAST_NOTE}>
    <input type="checkbox" checked={on} onChange={event => setAutoBroadcast(useRunStore, event.currentTarget.checked)} />
    <span><Icon name="signal" />Broadcast automatically</span>
  </label>
}

function CrewRow({ useRunStore, kind }: { useRunStore: Store; kind: CrewKind }) {
  const count = useRunStore(s => s.autopilot.counts[kind])
  return <li className="autopilot-row">
    <RobotPreview role={kind} />
    <div><h3>{names[kind]}s</h3><p>{jobs[kind]}</p></div>
    <div className="stepper" role="group" data-console-dial aria-label={`${names[kind]} count`}>
      <button type="button" aria-label={`Fewer ${names[kind]}s`} disabled={count <= 0} onClick={() => setAutopilotCount(useRunStore, kind, count - 1)}>−</button>
      <output aria-live="polite">{count}</output>
      <button type="button" aria-label={`More ${names[kind]}s`} disabled={count >= tuning.autopilot.maxPerKind} onClick={() => setAutopilotCount(useRunStore, kind, count + 1)}>+</button>
    </div>
  </li>
}

// D-043: choose the crew, then hand the whole planet over. Starts from either Auto or Manual.
export function AutopilotSetup({ useRunStore, onStart }: { useRunStore: Store; onStart: () => void }) {
  const total = useRunStore(s => crewKinds.reduce((sum, kind) => sum + s.autopilot.counts[kind], 0))
  return <>
    <p className="kicker">Autopilot · whole planet</p>
    <p className="autopilot-intro" title="Hand the planet to the crew. Every robot works the entire surface by itself, sweeping it sector by sector. You can take over again at any time.">Hand the planet to the crew.</p>
    <ul className="autopilot-crew" aria-label="Crew to deploy">
      {crewKinds.map(kind => <CrewRow key={kind} useRunStore={useRunStore} kind={kind} />)}
    </ul>
    <BroadcastToggle useRunStore={useRunStore} />
    <button type="button" className="btn btn-primary btn-handover" disabled={total === 0}
      onClick={event => { onStart(); event.currentTarget.blur() }}>Hand over to autopilot</button>
    <p className="autopilot-note" title={`Electricity is billed as usual. If funds fall below ₡${tuning.autopilot.holdBelow}, Gardeners, Riggers and Levelers wait while the Miners earn.`}><Icon name="coin" />Billed as usual</p>
  </>
}

// What the crew is doing right now. The Autopilot lever above it returns control to the player.
export function AutopilotRunning({ useRunStore }: { useRunStore: Store }) {
  const roster = useRunStore(s => crewKinds.map(kind => (kind === 'miner' ? s.robots : kind === 'gardener' ? s.gardeners : kind === 'rigger' ? s.riggers : s.builders)
    .map(robot => `${kind}|${robot.id}|${robot.phase}`).join(';')).filter(Boolean).join(';'))
  const holding = useRunStore(s => s.autopilot.holding)
  const mined = useRunStore(s => s.robots.reduce((sum, robot) => sum + robot.collectedMinerals, 0))
  const jobsDone = useRunStore(s => s.builders.reduce((sum, robot) => sum + robot.done, 0))
  const plants = useRunStore(s => s.structures.filter(structure => structure.kind === 'plant').length)
  const antennas = useRunStore(antennaCount)
  const signals = useRunStore(s => s.signal.broadcastCount)
  const capital = useRunStore(s => s.metrics.capital)
  const rows = useMemo(() => roster.split(';').filter(Boolean).map(entry => {
    const [kind, id, phase] = entry.split('|') as [CrewKind, string, string]
    const same = roster.split(';').filter(other => other.startsWith(kind + '|'))
    return { kind, id, phase, label: same.length > 1 ? `${names[kind]} ${Number(id.split('-')[1]) + 1}` : names[kind] }
  }), [roster])
  const busy = rows.filter(row => !['idle', 'paused', 'stopped'].includes(row.phase)).length
  return <>
    <p className="kicker">Autopilot · running</p>
    <div className="panel-title"><h2>Crew on duty</h2>
      <span className="status" data-stopped={busy === 0}>{holding ? 'Holding spenders' : busy === 0 ? 'All resting' : `${busy} of ${rows.length} working`}</span></div>
    <ul className="autopilot-roster" aria-label="Crew status">
      {rows.map(row => <li key={row.id}><i style={{ color: kindInk[row.kind] }} aria-hidden="true"><Icon name={kindIcon[row.kind]} /></i>
        <span>{row.label}</span><em data-resting={row.phase === 'stopped' || row.phase === 'paused'}><Icon name={phaseIcon(row.kind, row.phase)} />{phaseText[row.phase] ?? row.phase}</em></li>)}
    </ul>
    <dl className="crew-counters">
      {([['gem', 'Minerals mined', mined, kindInk.miner], ['sprout', 'Plants', plants, kindInk.gardener], ['antenna', 'Antennas', antennas, kindInk.rigger],
        ['terrain', 'Terrain jobs', jobsDone, kindInk.builder], ['signal', 'Signals sent', signals, '#7a62a8'], ['coin', 'Funds', `₡${capital.toFixed(0)}`, '#c79a1e']] as const).map(([icon, label, value, ink]) =>
        <div key={label} title={label}><dt style={{ color: ink }}><Icon name={icon} /><span className="sr-only">{label}</span></dt><dd>{value}</dd></div>)}
    </dl>
    <BroadcastToggle useRunStore={useRunStore} />
  </>
}
