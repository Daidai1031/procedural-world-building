import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, advance } from '@react-three/fiber'
import { PerspectiveCamera } from 'three'
import { Starfield } from '../ui/Starfield'
import { CinematicScene, bakeStep, simFor, type SceneHandle } from './Scene'
import { Inspector } from './ui/Inspector'
import { episodeOf, orderedShots, play, playlist, selectShot, selectedShot, setTime, useCinematic } from './state'
import { saveData, canSaveFiles } from './data'
import { canExport, exportVideo } from './exporter'
import { defaultOwners, validateOwners, type Episode, type Shot } from './model'
import { theatreStudio } from './studio'
import { preparePlayback } from './preload'
import { preparePreview } from './sim/preview'

const next = (id: string, taken: string[]) => { let n = 2; while (taken.includes(`${id}-${n}`)) n += 1; return `${id}-${n}` }

/** D-119: the Cinematic Mode page. One clock (`t` in useCinematic) drives GSAP, Theatre, the run and the render. */
export function CinematicApp() {
  const shot = useCinematic(selectedShot)
  const episode = useCinematic(state => episodeOf(state, selectedShot(state)))
  const clean = useCinematic(state => state.clean)
  const exporting = useCinematic(state => state.exporting)
  const preparing = useCinematic(state => state.preparing)
  const playing = useCinematic(state => state.playing)
  const handle = useMemo<SceneHandle>(() => ({ rig: null, shotCamera: new PerspectiveCamera(35, 16 / 9, 0.01, 60), editCamera: new PerspectiveCamera(45, 16 / 9, 0.01, 200) }), [])
  const glRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __cinematicHandle: handle }) }, [handle])
  useEffect(() => {
    if (!preparing) return
    if (!playing) { useCinematic.setState({ preparing: null }); return }
    const state = useCinematic.getState(), current = selectedShot(state)
    if (!state.data || !current) return
    let stopped = false
    const cancelled = () => stopped || !useCinematic.getState().playing
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    const shots = (state.sequence ? playlist(state) : [current]).filter(shot => shot.episode === current.episode)
    const preview = preparePreview(shots, state.data.episodes)
    void preparePlayback({
      episodes: preview.episodes, bake: preview.step, frame, cancelled,
      progress: (done, total) => { if (!cancelled()) useCinematic.setState({ preparing: { done, total } }) },
      ready: async () => {
        while (!cancelled() && handle.prepare?.episode !== current.episode) await frame()
        if (!cancelled()) await handle.prepare!.run()
      },
    }).then(ready => { if (ready && !cancelled()) useCinematic.setState({ preparing: null }) })
      .catch(error => { if (!cancelled()) useCinematic.setState({ playing: false, preparing: null,
        note: `Preparation failed: ${error instanceof Error ? error.message : error}` }) })
    return () => { stopped = true }
  }, [!!preparing, playing, shot?.id, handle])

  // The render loop. frameloop="never" lets this one loop own both clocks: the shot time `t`, and the render clock that
  // the game's views animate by (it only moves forwards, so scrubbing back never gives them a negative frame time).
  useEffect(() => {
    let frame = 0, last = performance.now(), clock = 0
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const state = useCinematic.getState()
      if (state.exporting) { last = now; return }
      const delta = Math.min(0.1, (now - last) / 1000)
      last = now
      const current = selectedShot(state)
      if (state.playing && !state.preparing && current) {
        let t = state.t + delta
        if (t >= current.duration) {
          // In sequence the playlist plays through once and stops on its last frame; otherwise the shot loops.
          const order = playlist(state)
          const at = state.sequence ? order.findIndex(s => s.id === current.id) : -1
          if (at >= 0 && at < order.length - 1) {
            const next = order[at + 1]
            selectShot(next.id)
            useCinematic.setState({ playing: true, preparing: next.episode !== current.episode ? { done: 0, total: 1 } : null })
            t -= current.duration
          }
          else if (at >= 0) { t = current.duration; useCinematic.setState({ playing: false }) }
          else t = 0
        }
        setTime(t)
      }
      clock += state.preparing ? 0 : delta
      advance(clock)
      // Spare time fills the episode's snapshots, so later jumps restore instead of replaying.
      const ep = episodeOf(state, current)
      if (ep && !state.preparing && !state.playing) {
        const baked = bakeStep(ep, state.playing ? 3 : 12)
        if (baked !== state.sim.baked) useCinematic.setState({ sim: { ...useCinematic.getState().sim, baked } })
      }
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Keyboard: space plays, Home replays, Esc leaves clean view.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, select, textarea')) return
      if (event.code === 'Space') { event.preventDefault(); if (useCinematic.getState().playing) useCinematic.setState({ playing: false }); else play() }
      if (event.code === 'Home') play(true)
      if (event.code === 'Escape' && useCinematic.getState().clean) leaveClean()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  useEffect(() => {
    const studio = theatreStudio()
    if (!studio) return
    if (clean || exporting) studio.ui.hide(); else studio.ui.restore()
  }, [clean, exporting])

  async function runExport(sequence: boolean) {
    const state = useCinematic.getState()
    if (!state.data || !shot) return
    const list = sequence ? playlist(state) : [shot]
    const all = sequence && list.length === state.data.shots.length
    const { width, height, fps } = state.data.project.export
    const counts = list.map(s => Math.round(s.duration * fps))
    const frames = counts.reduce((a, b) => a + b, 0)
    const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    useCinematic.setState({ playing: false, view: 'final', exporting: { frame: 0, frames } })
    await settle()
    let clock = 1000, shotIndex = -1, start = 0
    try {
      const blob = await exportVideo({
        width, height, fps, frames,
        source: {
          gl: glRef.current!, sky: document.querySelector<HTMLCanvasElement>('canvas.starfield'),
          async render(index) {
            while (shotIndex < list.length - 1 && index >= start + (shotIndex >= 0 ? counts[shotIndex] : 0)) {
              if (shotIndex >= 0) start += counts[shotIndex]
              shotIndex += 1
              selectShot(list[shotIndex].id)
              await settle()
            }
            setTime((index - start) / fps)
            clock += 1 / fps
            advance(clock)
          },
        },
        onProgress: frame => useCinematic.setState({ exporting: { frame, frames } }),
      })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      const name = all ? 'tiny-dent-cinematic' : list.length > 1 ? `${list[0].id}_to_${list[list.length - 1].id}` : list[0].id
      link.download = `${name}-${width}x${height}-${fps}fps.mp4`
      link.click()
      useCinematic.setState({ note: `Exported ${frames} frames` })
    } catch (error) {
      useCinematic.setState({ note: `Export failed: ${error instanceof Error ? error.message : error}` })
    } finally {
      useCinematic.setState({ exporting: null })
    }
  }

  const exportSize = useCinematic(state => state.data?.project.export)
  return <><Starfield view="orbit" />
  <div className="cin" data-studio={theatreStudio() ? '' : undefined} data-clean={clean || undefined} data-exporting={exporting ? '' : undefined}>
    {!clean && <Toolbar onExport={runExport} />}
    {!clean && <ShotList />}
    <div className="cin-stage">
      <div className="cin-frame" style={exporting && exportSize ? { width: exportSize.width, height: exportSize.height } : undefined}>
        <Canvas frameloop="never" dpr={exporting ? 1 : Math.min(1.5, window.devicePixelRatio)} camera={handle.shotCamera}
          gl={{ preserveDrawingBuffer: true }} onCreated={({ gl }) => { glRef.current = gl.domElement }}
          fallback={<p className="fallback">Cinematic Mode needs a browser with WebGL2 enabled.</p>}>
          {shot && episode && <CinematicScene key={episode.id} shot={shot} episode={episode} exportMode={!!exporting} handle={handle} />}
        </Canvas>
        {preparing && <div className="cin-preparing" role="status" aria-live="polite">
          <p>Preparing simulation, terrain and materials…</p>
          <progress value={preparing.done} max={preparing.total} />
          <button type="button" onClick={() => useCinematic.setState({ playing: false, preparing: null })}>Cancel</button>
        </div>}
      </div>
    </div>
    {!clean && <Inspector handle={handle} onEpisode={replaceEpisode} />}
    {!clean && <TimelineDock />}
    {exporting && <div className="cin-export-veil"><p>Exporting frame {exporting.frame} / {exporting.frames}</p><progress value={exporting.frame} max={exporting.frames} /></div>}
  </div></>
}

function replaceEpisode(episode: Episode) {
  useCinematic.setState(state => state.data ? { dirty: true, data: { ...state.data, episodes: state.data.episodes.map(e => e.id === episode.id ? episode : e) } } : {})
}

function enterClean() {
  useCinematic.setState({ clean: true, playing: false, view: 'final' })
  document.documentElement.requestFullscreen?.().catch(() => {})
}
function leaveClean() {
  useCinematic.setState({ clean: false })
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}

async function save() {
  const state = useCinematic.getState()
  if (!state.data) return
  const problems = state.data.shots.flatMap(s => validateOwners(s.owners).map(p => `${s.id}: ${p}`))
  if (problems.length) { useCinematic.setState({ note: problems.join('; ') }); return }
  const studio = theatreStudio()
  const theatre = studio ? studio.createContentOfSaveFile('Tiny Dent Cinematic') : state.data.theatre
  const note = await saveData({ ...state.data, theatre })
  useCinematic.setState({ note, dirty: note.startsWith('Save failed') })
}

function Toolbar({ onExport }: { onExport: (sequence: boolean) => void }) {
  const { playing, sequence, view, dirty, note, t, picked, data } = useCinematic()
  const shot = useCinematic(selectedShot)
  const list = data ? playlist(useCinematic.getState()) : []
  const at = shot ? list.findIndex(s => s.id === shot.id) : -1
  const before = list.slice(0, Math.max(0, at)).reduce((sum, s) => sum + s.duration, 0)
  const total = list.reduce((sum, s) => sum + s.duration, 0)
  const listName = picked.length ? `${list.length} ticked` : 'all shots'
  return <header className="cin-toolbar">
    <strong>Tiny Dent · Cinematic</strong>
    <div className="cin-group">
      <button type="button" onClick={() => playing ? useCinematic.setState({ playing: false }) : play()} title="Space">{playing ? 'Pause' : 'Play'}</button>
      <button type="button" onClick={() => play(true)} title="Home">Replay</button>
      <label className="cin-check" title="Tick shots in the list to choose them; with none ticked, every shot plays">
        <input type="checkbox" checked={sequence} onChange={e => useCinematic.setState({ sequence: e.target.checked })} />Play in sequence ({listName})</label>
      <span className="cin-time">{t.toFixed(2)} / {shot?.duration.toFixed(2) ?? '–'} s
        {sequence && at >= 0 ? ` · ${at + 1}/${list.length} · ${(before + t).toFixed(2)} / ${total.toFixed(2)} s` : ''}</span>
    </div>
    <div className="cin-group">
      <button type="button" data-on={view === 'final' || undefined} onClick={() => useCinematic.setState({ view: 'final' })}>Final camera</button>
      <button type="button" data-on={view === 'edit' || undefined} onClick={() => useCinematic.setState({ view: 'edit' })}>Edit camera</button>
    </div>
    <div className="cin-group">
      <button type="button" onClick={save} title={canSaveFiles ? 'Write cinematic/data' : 'Keep a copy in this browser'}>{dirty ? 'Save*' : 'Save'}</button>
      <button type="button" onClick={enterClean} title="No interface, 16:9, full screen; Esc to leave">Clean view</button>
      <button type="button" disabled={!canExport()} onClick={() => onExport(false)} title={canExport() ? 'Frame by frame MP4 of this shot' : 'Needs WebCodecs (Chrome)'}>Export shot</button>
      <button type="button" disabled={!canExport()} onClick={() => onExport(true)} title={`One MP4 of ${listName}, in order`}>Export sequence</button>
    </div>
    <span className="cin-note" role="status">{note}</span>
  </header>
}

function ShotList() {
  const data = useCinematic(state => state.data)
  const shotId = useCinematic(state => state.shotId)
  const picked = useCinematic(state => state.picked)
  const pick = (id: string, on: boolean) => useCinematic.setState(state => ({ picked: on ? [...state.picked, id] : state.picked.filter(x => x !== id) }))
  const [dragged, setDragged] = useState<string | null>(null)
  if (!data) return null
  const shots = orderedShots(data)
  const setOrder = (order: string[], extra?: { shots: Shot[] }) => useCinematic.setState(state => state.data ? { dirty: true, data: { ...state.data, ...extra, project: { ...state.data.project, order } } } : {})
  const add = (from: Shot | null) => {
    const base = from ?? { id: `${data.episodes[0].id}-new`, title: 'New shot', episode: data.episodes[0].id, duration: 5, owners: defaultOwners(), script: shots[0].script }
    const id = next(base.id.replace(/-\d+$/, ''), data.shots.map(s => s.id))
    const copy: Shot = structuredClone({ ...base, id, title: from ? `${from.title} (copy)` : base.title })
    const at = shotId ? data.project.order.indexOf(shotId) + 1 : data.project.order.length
    setOrder([...data.project.order.slice(0, at), id, ...data.project.order.slice(at)], { shots: [...data.shots, copy] })
    selectShot(id)
  }
  const remove = (id: string) => {
    setOrder(data.project.order.filter(x => x !== id), { shots: data.shots.filter(s => s.id !== id) })
    pick(id, false)
    if (shotId === id) useCinematic.setState({ shotId: data.project.order.find(x => x !== id) ?? null })
  }
  const drop = (target: string) => {
    if (!dragged || dragged === target) return
    const order = data.project.order.filter(x => x !== dragged)
    order.splice(order.indexOf(target), 0, dragged)
    setOrder(order)
  }
  return <nav className="cin-shots" aria-label="Shots">
    <header><h2>Shots</h2>
      <button type="button" onClick={() => add(null)}>New</button>
      <button type="button" disabled={!shotId} onClick={() => add(data.shots.find(s => s.id === shotId) ?? null)}>Duplicate</button>
    </header>
    {picked.length > 0 && <p className="cin-picked">{picked.length} ticked for the sequence <button type="button" onClick={() => useCinematic.setState({ picked: [] })}>Clear</button></p>}
    <ol>{shots.map((s, index) => <li key={s.id} draggable data-selected={s.id === shotId || undefined}
      onDragStart={() => setDragged(s.id)} onDragOver={e => e.preventDefault()} onDrop={() => drop(s.id)} onDragEnd={() => setDragged(null)}>
      <input type="checkbox" className="cin-pick" checked={picked.includes(s.id)} onChange={e => pick(s.id, e.target.checked)} aria-label={`Play ${s.title} in the sequence`} />
      <button type="button" className="cin-shot" onClick={() => selectShot(s.id)}>
        <span className="cin-index">{String(index + 1).padStart(2, '0')}</span>
        <span className="cin-title">{s.title}</span>
        <span className="cin-dur">{s.duration}s</span>
      </button>
      <button type="button" className="cin-remove" aria-label={`Delete ${s.title}`} onClick={() => remove(s.id)}>×</button>
    </li>)}</ol>
  </nav>
}

function TimelineDock() {
  const t = useCinematic(state => state.t)
  const sim = useCinematic(state => state.sim)
  const shot = useCinematic(selectedShot)
  const episode = useCinematic(state => episodeOf(state, selectedShot(state)))
  if (!shot || !episode) return <footer className="cin-dock" />
  const { from, to } = shot.script.sim
  // Episode actions inside this shot's tick range, placed where the scripted tick passes them (linear estimate).
  const events = episode.actions.filter(a => a.tick >= Math.min(from, to) && a.tick <= Math.max(from, to) && to !== from)
    .map(a => ({ at: (a.tick - from) / (to - from), label: a.kind === 'autopilot' ? `Deploy ${Object.entries(a.counts).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ')}` : a.kind }))
  const state = simFor(episode).sim.store.getState()
  return <footer className="cin-dock">
    <div className="cin-scrub">
      <input type="range" min={0} max={shot.duration} step={1 / 60} value={t} aria-label="Shot time"
        onChange={event => { useCinematic.setState({ playing: false }); setTime(Number(event.target.value)) }} />
      {events.map((e, i) => <span key={i} className="cin-event" style={{ left: `${e.at * 100}%` }} title={e.label}>▲ {e.label}</span>)}
    </div>
    <p className="cin-status">
      Tick {sim.shown}{sim.shown !== sim.wanted ? ` → ${sim.wanted}` : ''} of {sim.length} · snapshots to {sim.baked}
      {' · '}{state.robots.length + state.gardeners.length + state.riggers.length + state.builders.length} robots
      {' · '}{state.structures.filter(s => s.kind === 'plant').length} plants · {state.residents.length} residents
      {state.depot?.warehouseBuilt ? ` · warehouse (${state.depot.warehouseSize ?? 'small'})` : ''}
      {theatreStudio() ? ' · Theatre timeline: select an object in the outline to see its tracks' : ''}
    </p>
  </footer>
}
