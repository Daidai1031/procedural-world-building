import type { ReactNode } from 'react'
import { drifterClipNames, type DrifterClip } from '../../render/models/drifter'
import { crewKinds } from '../../systems/autopilot'
import { crewNames } from '../../content/crew'
import { planetConfig } from '../../world/planet'
import { channels, easings, type CameraKey, type Episode, type Shot, type Vec3 } from '../model'
import { episodeOf, selectedShot, updateShot, useCinematic } from '../state'
import { simFor, type SceneHandle } from '../Scene'

const round = (v: number) => +v.toFixed(3)

function Num({ value, onChange, step = 0.01, min, max }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  return <input type="number" value={round(value)} step={step} min={min} max={max}
    onChange={event => { const v = Number(event.target.value); if (Number.isFinite(v)) onChange(v) }} />
}

function Vec({ value, onChange }: { value: Vec3; onChange: (v: Vec3) => void }) {
  return <span className="cin-vec">{value.map((c, i) => <Num key={i} value={c} onChange={v => onChange(value.map((old, j) => j === i ? v : old) as Vec3)} />)}</span>
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <label className="cin-row"><span>{label}</span>{children}</label>

function Ease({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <select value={value} onChange={event => onChange(event.target.value)}>
    {[...new Set([...easings, value])].map(name => <option key={name} value={name}>{name}</option>)}
  </select>
}

function Section({ title, owner, children }: { title: string; owner?: ReactNode; children: ReactNode }) {
  return <section className="cin-section"><header><h3>{title}</h3>{owner}</header>{children}</section>
}

export function Inspector({ handle, onEpisode }: { handle: SceneHandle; onEpisode: (episode: Episode) => void }) {
  const shot = useCinematic(selectedShot)
  const episode = useCinematic(state => episodeOf(state, selectedShot(state)))
  const episodes = useCinematic(state => state.data?.episodes ?? [])
  // Re-read follow targets as the run changes.
  useCinematic(state => state.sim.shown)
  if (!shot || !episode) return <aside className="cin-inspector"><p className="cin-empty">Select a shot.</p></aside>
  const edit = (change: (shot: Shot) => Shot) => updateShot(shot.id, change)
  const script = (change: (s: Shot['script']) => Shot['script']) => edit(s => ({ ...s, script: change(s.script) }))
  const cam = (end: 'from' | 'to', change: Partial<CameraKey>) => script(s => ({ ...s, camera: { ...s.camera, [end]: { ...s.camera[end], ...change } } }))
  const capture = (end: 'from' | 'to') => {
    const view = useCinematic.getState().view
    const camera = view === 'edit' ? handle.editCamera : handle.shotCamera
    const lookAt = (view === 'edit' ? handle.editPivot : handle.rig?.lookAt) ?? [0, 0, 0]
    cam(end, { position: camera.position.toArray().map(round) as Vec3, lookAt: lookAt.map(round) as Vec3, fov: round(camera.fov) })
  }
  const owner = (channel: typeof channels[number]) => <button type="button" className="cin-owner" data-owner={shot.owners[channel]}
    title="Who writes this channel: the script (GSAP, from these fields) or keyframes (Theatre timeline)"
    onClick={() => edit(s => ({ ...s, owners: { ...s.owners, [channel]: s.owners[channel] === 'script' ? 'keys' : 'script' } }))}>
    {shot.owners[channel] === 'script' ? 'Script' : 'Keyframes'}</button>
  const run = simFor(episode).sim.store.getState()
  const follows = ['drifter', ...[...run.robots, ...run.gardeners, ...run.riggers, ...run.builders, ...run.residents].map(item => item.id)]
  const config = planetConfig(episode.seed)
  const autopilot = episode.actions.find(action => action.kind === 'autopilot')
  const counts = autopilot?.counts
  const s = shot.script
  const drift = (change: Partial<Shot['script']['drifter']>) => script(x => ({ ...x, drifter: { ...x.drifter, ...change } }))
  const inSpace = s.drifter.place === 'space'

  return <aside className="cin-inspector">
    <Section title="Shot">
      <Row label="Title"><input value={shot.title} onChange={event => edit(x => ({ ...x, title: event.target.value }))} /></Row>
      <Row label="Duration (s)"><Num value={shot.duration} step={0.5} min={0.5} onChange={v => edit(x => ({ ...x, duration: Math.max(0.5, v) }))} /></Row>
      <Row label="Episode"><select value={shot.episode} onChange={event => edit(x => ({ ...x, episode: event.target.value }))}>
        {episodes.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Row>
    </Section>

    <Section title="Planet and strategy">
      <p className="cin-meta">{episode.seed} · {config.surface} / {config.shape} · r {config.radius.toFixed(2)}<br />{episode.strategy}</p>
      {counts && <div className="cin-counts">{crewKinds.map(kind => <Row key={kind} label={crewNames[kind]}>
        <Num value={counts[kind]} step={1} min={0} max={4} onChange={v => onEpisode({ ...episode, actions: episode.actions.map(a => a === autopilot
          ? { ...a, counts: { ...a.counts, [kind]: Math.max(0, Math.min(4, Math.round(v))) } } : a) })} /></Row>)}</div>}
      <Row label="Length (ticks)"><Num value={episode.length} step={1800} min={1800} onChange={v => onEpisode({ ...episode, length: Math.max(1800, Math.round(v)) })} /></Row>
    </Section>

    <Section title="Camera" owner={owner('camera')}>
      {(['from', 'to'] as const).map(end => <div key={end} className="cin-key">
        <Row label={`${end} position`}><Vec value={s.camera[end].position} onChange={v => cam(end, { position: v })} /></Row>
        <Row label={`${end} look-at`}><Vec value={s.camera[end].lookAt} onChange={v => cam(end, { lookAt: v })} /></Row>
        <Row label={`${end} FOV`}><Num value={s.camera[end].fov} step={1} min={10} max={90} onChange={v => cam(end, { fov: v })} /></Row>
        <button type="button" onClick={() => capture(end)}>Use current view as “{end}”</button>
      </div>)}
      <Row label="Easing"><Ease value={s.camera.ease} onChange={v => script(x => ({ ...x, camera: { ...x.camera, ease: v } }))} /></Row>
      <Row label="Move starts (s)"><Num value={s.camera.start ?? 0} onChange={v => script(x => ({ ...x, camera: { ...x.camera, start: v, seconds: x.camera.seconds ?? shot.duration } }))} /></Row>
      <Row label="Move lasts (s)"><Num value={s.camera.seconds ?? shot.duration} min={0.05} onChange={v => script(x => ({ ...x, camera: { ...x.camera, start: x.camera.start ?? 0, seconds: v } }))} /></Row>
      <Row label="FOV owner">{owner('fov')}</Row>
      <Row label="Follow"><select value={s.follow ?? ''} onChange={event => script(x => ({ ...x, follow: event.target.value || null }))}>
        <option value="">Fixed look-at</option>
        {[...new Set([...follows, ...(s.follow ? [s.follow] : [])])].map(id => <option key={id} value={id}>{id}</option>)}</select></Row>
    </Section>

    <Section title="Simulation time" owner={owner('sim')}>
      <Row label="From tick"><Num value={s.sim.from} step={30} min={0} max={episode.length} onChange={v => script(x => ({ ...x, sim: { ...x.sim, from: Math.round(v) } }))} /></Row>
      <Row label="To tick"><Num value={s.sim.to} step={30} min={0} max={episode.length} onChange={v => script(x => ({ ...x, sim: { ...x.sim, to: Math.round(v) } }))} /></Row>
      <Row label="Easing"><Ease value={s.sim.ease} onChange={v => script(x => ({ ...x, sim: { ...x.sim, ease: v } }))} /></Row>
      <p className="cin-meta">{((s.sim.to - s.sim.from) / 30 / shot.duration).toFixed(1)}× game speed</p>
    </Section>

    <Section title="Drifter" owner={owner('drifter')}>
      <Row label="Visible"><input type="checkbox" checked={s.drifter.visible} onChange={event => script(x => ({ ...x, drifter: { ...x.drifter, visible: event.target.checked } }))} /></Row>
      <Row label="Clip"><select value={s.drifter.clip} onChange={event => script(x => ({ ...x, drifter: { ...x.drifter, clip: event.target.value as DrifterClip } }))}>
        {drifterClipNames.map(name => <option key={name}>{name}</option>)}</select></Row>
      <Row label="Place"><select value={s.drifter.place ?? 'ground'} onChange={event => drift({ place: event.target.value as 'ground' | 'space' })}>
        <option value="ground">ground (walks)</option><option value="space">space (floats)</option></select></Row>
      <Row label={inSpace ? 'From (position)' : 'From (direction)'}><Vec value={s.drifter.from} onChange={v => drift({ from: v })} /></Row>
      <Row label={inSpace ? 'To (position)' : 'To (direction)'}><Vec value={s.drifter.to} onChange={v => drift({ to: v })} /></Row>
      {inSpace && <>
        <Row label="Faces (point)"><Vec value={s.drifter.face ?? s.camera.from.position} onChange={v => drift({ face: v })} /></Row>
        <Row label="Turn"><input type="checkbox" checked={!!s.drifter.turn} onChange={event => drift({ turn: event.target.checked ? { at: 0.5, seconds: 2, toward: [0, 0, 0] } : null })} /></Row>
        {s.drifter.turn && <>
          <Row label="Turn starts (s)"><Num value={s.drifter.turn.at} step={0.1} onChange={v => drift({ turn: { ...s.drifter.turn!, at: v } })} /></Row>
          <Row label="Turn takes (s)"><Num value={s.drifter.turn.seconds} step={0.1} min={0.1} onChange={v => drift({ turn: { ...s.drifter.turn!, seconds: Math.max(0.1, v) } })} /></Row>
          <Row label="Turn toward"><Vec value={s.drifter.turn.toward} onChange={v => drift({ turn: { ...s.drifter.turn!, toward: v } })} /></Row>
        </>}
        <Row label="Clip starts at (s)"><Num value={s.drifter.clipStart ?? 0} step={0.1} min={0} onChange={v => drift({ clipStart: Math.max(0, v) })} /></Row>
      </>}
      <Row label="Easing"><Ease value={s.drifter.ease} onChange={v => script(x => ({ ...x, drifter: { ...x.drifter, ease: v } }))} /></Row>
    </Section>

    <Section title="Lighting" owner={owner('lighting')}>
      {(['sun', 'key', 'ambient', 'exposure'] as const).map(name => <Row key={name} label={name}>
        <Num value={s.lighting[name]} step={name === 'sun' ? 5 : 0.05} onChange={v => script(x => ({ ...x, lighting: { ...x.lighting, [name]: v } }))} /></Row>)}
    </Section>
  </aside>
}
