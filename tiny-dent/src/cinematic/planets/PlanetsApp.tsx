import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { create } from 'zustand'
import type { Group } from 'three'
import { tuning } from '../../config/tuning'
import { palette } from '../../config/palette'
import { crewNames } from '../../content/crew'
import { surfaces } from '../../content/surfaces'
import { formatClock } from '../../systems/history'
import { planetConfig } from '../../world/planet'
import { VOXEL_WORLD_SIZE } from '../../world/voxels/voxelMath.js'
import { PlanetView } from '../../views/PlanetView'
import { MinerView } from '../../views/MinerView'
import { BuilderView } from '../../views/BuilderView'
import { PlacerView } from '../../views/PlacerView'
import { StructuresView } from '../../views/StructuresView'
import { RemeshScheduler } from '../../views/RemeshScheduler'
import { SkySync } from '../../views/SkySync'
import { Starfield } from '../../ui/Starfield'
import { SvgFilters } from '../../ui/kit/SvgFilters'
import { isClayKind } from '../../content/residentGuide'
import { planetSpecies } from '../../systems/residents'
import { isSoundOn, setSoundOn } from '../../audio/surfaceAudio'
import { loadData } from '../data'
import { PlanetsAudio } from './audio'
import type { Episode } from '../model'
import { EpisodeSim } from '../sim/episodeSim'
import { count, duration, frameAt, order, planetOverrides, playStart, span, type Frame } from './timeline'

/** D-127: the B04 sequence at /game/cinematic/?view=planets (add &clean for the bare 16:9 frame). */
export const usePlanets = create<{ t: number; playing: boolean }>(() => ({ t: 0, playing: false }))
const noop = () => {}

/** The crew's name for a role; the Leveler is `builder` in code (D-085). */
const roleNames = { miner: crewNames.miner, builder: crewNames.builder, gardener: crewNames.gardener, rigger: crewNames.rigger }
const roleOrder = ['miner', 'builder', 'gardener', 'rigger'] as const

interface Planet { episode: Episode; sim: EpisodeSim }

/** Each episode is run once ahead to `span`, a little each frame, so the view can seek anywhere; its snapshots are kept. */
export function usePlanetRuns() {
  const [planets, setPlanets] = useState<Planet[] | null>(null)
  const [progress, setProgress] = useState('Loading the five episodes…')
  if (import.meta.env.DEV) Object.assign(window, { __planets: usePlanets })
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const data = await loadData()
      const found = order.map(id => {
        const episode = data.episodes.find(e => e.id === id)
        if (!episode) throw new Error(`episode ${id} is missing`)
        return { ...episode, ...planetOverrides[id], length: span } as Episode
      })
      const list: Planet[] = []
      for (const episode of found) {
        const sim = new EpisodeSim(episode)
        list.push({ episode, sim })
        let reached = 0
        while (reached < span && !cancelled) {
          reached = sim.seek(span, 24) ? span : sim.tick
          setProgress(`Running ${episode.title} (${list.length} / ${count}) · tick ${sim.tick}`)
          await new Promise(resolve => setTimeout(resolve, 0))
        }
        sim.seek(0)
      }
      if (import.meta.env.DEV) Object.assign(window, { __planetSims: list.map(p => p.sim) })
      if (!cancelled) setPlanets(list)
    })().catch(error => setProgress(String(error)))
    return () => { cancelled = true }
  }, [])
  return { planets, progress }
}

/**
 * The picture of B04, for a frame to hold (D-128: the technical breakdown holds it among others). It follows usePlanets's
 * clock; `active` stops the five canvases drawing while it is not on show.
 */
export function PlanetsStage({ planets, progress, active = true, audio }: ReturnType<typeof usePlanetRuns> & { active?: boolean; audio?: PlanetsAudio }) {
  return planets ? <>
    {planets.map((planet, index) => <Slot key={planet.episode.id} planet={planet} index={index} active={active} />)}
    <Overlay planets={planets} />
    {audio && <AudioDriver planets={planets} audio={audio} active={active} />}
  </> : <p className="pg-loading">{progress}</p>
}

export function PlanetsApp() {
  const clean = useMemo(() => new URLSearchParams(location.search).has('clean'), [])
  const run = usePlanetRuns()
  const audio = useMemo(() => new PlanetsAudio(), [])

  useEffect(() => {
    let frame = 0, last = performance.now()
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const { t, playing } = usePlanets.getState()
      const delta = Math.min(0.1, (now - last) / 1000)
      last = now
      if (playing) usePlanets.setState(t + delta >= duration ? { t: duration, playing: false } : { t: t + delta })
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Space') { event.preventDefault(); audio.unlock(); usePlanets.setState(s => ({ playing: !s.playing, t: s.t >= duration ? 0 : s.t })) }
      if (event.code === 'Home') { audio.unlock(); usePlanets.setState({ t: 0, playing: true }) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [audio])

  return <>
    <Starfield view="orbit" />
    <SvgFilters />
    <div className="pg" data-clean={clean || undefined}>
      {!clean && <Controls ready={!!run.planets} progress={run.progress} audio={audio} />}
      <div className="pg-stage"><div className="pg-frame">
        <PlanetsStage {...run} audio={audio} />
      </div></div>
    </div>
  </>
}

function Controls({ ready, progress, audio }: { ready: boolean; progress: string; audio: PlanetsAudio }) {
  const { t, playing } = usePlanets()
  const [sound, setSound] = useState(isSoundOn())
  const segs = order.map((id, i) => ({ id, start: playStart(i) }))
  return <div className="pg-controls" role="toolbar" aria-label="Playback">
    <strong>B04 · Five planets</strong>
    <button type="button" disabled={!ready} onClick={() => { audio.unlock(); usePlanets.setState(s => ({ playing: !s.playing, t: s.t >= duration ? 0 : s.t })) }}>{playing ? 'Pause' : 'Play'}</button>
    <button type="button" disabled={!ready} onClick={() => { audio.unlock(); usePlanets.setState({ t: 0, playing: true }) }}>Replay</button>
    <button type="button" onClick={() => { setSoundOn(!sound); setSound(!sound) }}>{sound ? 'Sound on' : 'Sound off'}</button>
    <input type="range" min={0} max={duration} step={1 / 30} value={t} disabled={!ready} aria-label="Time"
      onChange={e => usePlanets.setState({ t: Number(e.target.value), playing: false })} />
    <span className="pg-time">{t.toFixed(1)} / {duration.toFixed(1)} s</span>
    {ready && segs.map(seg => <button key={seg.id} type="button" className="pg-seg" onClick={() => usePlanets.setState({ t: seg.start, playing: false })}>{seg.id.split('-')[0]}</button>)}
    {!ready && <span>{progress}</span>}
    <span className="pg-hint">Space play · Home replay · ?clean for the bare frame</span>
  </div>
}

/**
 * One planet in its own canvas, so its place, size and fading are set from the page. A canvas is a fixed square; the
 * slot moves and scales it, and fades it by the layout's `dim` (less colour, less contrast, lighter).
 */
function Slot({ planet, index, active }: { planet: Planet; index: number; active: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const apply = (t: number) => {
      const slot = frameAt(t).slots[index], element = box.current
      if (!element) return
      element.style.left = `${slot.x}%`
      element.style.top = `${slot.y}%`
      element.style.transform = `translate(-50%, -50%) scale(${slot.scale})`
      element.style.filter = `saturate(${1 - 0.6 * slot.dim}) contrast(${1 - 0.25 * slot.dim}) brightness(${1 + 0.08 * slot.dim})`
      element.style.opacity = String((1 - 0.5 * slot.dim) * slot.alpha)
      element.style.zIndex = String(Math.round(slot.scale * 10))
    }
    apply(usePlanets.getState().t)
    return usePlanets.subscribe(state => apply(state.t))
  }, [index])
  return <div ref={box} className="pl-slot">
    {/* Far enough back for the biggest solid (a large cube's corners reach 3.9 from the middle). */}
    <Canvas frameloop={active ? 'always' : 'never'} dpr={Math.min(1.5, window.devicePixelRatio)} camera={{ position: [0, 2.2, 19], fov: 30, near: 0.1, far: 80 }} gl={{ alpha: true, preserveDrawingBuffer: true }}
      // The slot is scaled with CSS, so the canvas is sized from its own box, not from its scaled picture on screen.
      resize={{ offsetSize: true }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)}>
      <World planet={planet} index={index} />
    </Canvas>
  </div>
}

function World({ planet, index }: { planet: Planet; index: number }) {
  const { sim, episode } = planet
  const { store, world } = sim
  const spin = useRef<Group>(null)
  const [, setRevision] = useState(0)
  const clusters = store(state => state.resourceClusters)
  const collectedIds = store(state => state.collectedIds)
  const robots = store(state => [...state.robots.map(r => `m:${r.id}`), ...state.gardeners.map(r => `g:${r.id}`), ...state.riggers.map(r => `r:${r.id}`), ...state.builders.map(r => `b:${r.id}`)].join(','))
  const radius = planetConfig(episode.seed).radius * VOXEL_WORLD_SIZE
  useFrame(() => {
    const { t, playing } = usePlanets.getState()
    const frame = frameAt(t)
    // The planet in the middle gets most of the frame's time to run; the others only need to hold their tick.
    sim.seek(frame.ticks[index], frame.featured === index ? (playing ? 12 : 40) : 3)
    if (spin.current) spin.current.rotation.y = t * 0.12
  })
  return <>
    <SkySync />
    <ambientLight intensity={0.55} />
    <hemisphereLight args={[palette.light.sky, palette.light.ground, 1.8]} />
    <directionalLight position={tuning.visual.sun} intensity={2} />
    <directionalLight position={[-3, -5, 2]} intensity={1.3} color={palette.light.sky} />
    <directionalLight position={[2, 1, -5]} intensity={0.6} />
    <group ref={spin}>
      <PlanetView world={world} baseRadius={radius} clusters={clusters} collectedIds={collectedIds} radius={0.3} detectorRadius={0}
        activeTool="explore" selectedMode="dig" flattenOrientation="radial" onTarget={noop} onLandHover={noop} />
      {robots.split(',').filter(Boolean).map(entry => {
        const [kind, id] = entry.split(':')
        if (kind === 'm') return <MinerView key={entry} robotId={id} world={world} store={store} active selected={false} />
        if (kind === 'g') return <PlacerView key={entry} role="gardener" robotId={id} store={store} active selected={false} />
        if (kind === 'r') return <PlacerView key={entry} role="rigger" robotId={id} store={store} active selected={false} />
        return <BuilderView key={entry} robotId={id} store={store} active selected={false} />
      })}
      <StructuresView store={store} world={world} />
    </group>
    <RemeshScheduler world={world} onRemesh={() => setRevision(r => r + 1)} />
  </>
}

const title = (episode: Episode) => episode.title.replace(/\s*[·-]\s*/, ' · ')

/** The crew's main work, from the most of one kind (or none: a balanced crew). */
function mainRole(counts: Record<string, number>) {
  const values = roleOrder.map(role => counts[role] ?? 0)
  const max = Math.max(...values)
  return max - Math.min(...values) <= 1 ? null : roleOrder[values.indexOf(max)]
}

function Overlay({ planets }: { planets: Planet[] }) {
  const t = usePlanets(state => state.t)
  const frame = frameAt(t)
  // The numbers follow the ticks the sims have reached.
  planets.forEach(planet => planet.sim.store(state => state.simTick))
  return <div className="pg-overlay">
    <h1 className="pg-title pl-title"><span className="pg-banner">04</span>Procedural results</h1>
    {planets.map((planet, index) => <Caption key={planet.episode.id} planet={planet} slot={frame.slots[index]} frame={frame} />)}
  </div>
}

function Caption({ planet, slot, frame }: { planet: Planet; slot: Frame['slots'][number]; frame: Frame }) {
  // The planet in the middle carries its crew and numbers, which fade in and out with its size as the ring turns; the
  // others only their name and seed.
  const focus = frame.stage === 'outro' ? 0 : Math.max(0, Math.min(1, (slot.scale - 0.84) / 0.2))
  const featured = focus > 0.02
  const { episode, sim } = planet
  const config = planetConfig(episode.seed)
  const state = sim.store.getState()
  const counts = episode.actions[0]?.counts as Record<string, number> | undefined ?? {}
  const main = mainRole(counts)
  // Below its planet: how far down depends on the planet's size on screen.
  const below = slot.y + 22 * slot.scale
  const plants = state.structures.filter(s => s.kind === 'plant').length
  const antennas = state.structures.filter(s => s.kind === 'antenna').length
  const dug = (1 - state.planetRemaining) * 100
  const metric: Record<string, string> = { miner: 'dug', builder: 'levelled', gardener: 'plants', rigger: 'antennas' }
  const chips: [string, string, string][] = [
    ['plants', 'Plants', String(plants)], ['antennas', 'Antennas', String(antennas)], ['dug', 'Ground dug', `${dug.toFixed(1)}%`], ['levelled', 'Ground levelled', String(state.economy.preparedSamples)],
  ]
  return <div className="pl-caption" data-featured={featured || undefined} style={{ left: `${slot.x}%`, top: `${below}%`, opacity: (1 - 0.5 * slot.dim) * slot.alpha }}>
    <span className="pg-banner">{title(episode)}</span>
    <span className="pl-id">{episode.seed} · {surfaces[config.surface].name} · {config.shape}</span>
    {featured && <span className="pl-detail" style={{ opacity: focus }}>
      <span className="pl-crew">{roleOrder.map(role => <span key={role} data-main={role === main || undefined}>{roleNames[role]} {counts[role] ?? 0}</span>)}
        {!main && <span data-main="">balanced</span>}</span>
      <span className="pl-stats">{chips.map(([key, label, value]) => <span key={key} data-main={(main && metric[main] === key) || undefined}>{label} <b>{value}</b></span>)}</span>
      <span className="pl-clock">{formatClock(sim.registry.clock.getState().tick)}{frame.stage === 'play' && <> · <b>×{Math.round(frame.speed)}</b> ticks a second</>}</span>
    </span>}
  </div>
}

/**
 * The sound follows the clock (D-128). While playing, each planet's theme is heard as much as the planet is in the middle
 * of the ring; the robots' work is heard from the planet in the middle, when its run shows plants, levelling, an antenna or
 * digging being added; and every few seconds one of its residents calls. A scrub is silent.
 */
function AudioDriver({ planets, audio, active }: { planets: Planet[]; audio: PlanetsAudio; active: boolean }) {
  useEffect(() => {
    const config = planets.map(p => planetConfig(p.episode.seed))
    const kinds = config.map(c => c.surface)
    const species = planets.map(p => planetSpecies(p.episode.seed))
    const snapshot = (index: number) => {
      const state = planets[index].sim.store.getState()
      return { plants: state.structures.filter(x => x.kind === 'plant').length, antennas: state.structures.filter(x => x.kind === 'antenna').length,
        prepared: state.economy.preparedSamples, remaining: state.planetRemaining }
    }
    let last = usePlanets.getState().t, centre = -1, seen = snapshot(0)
    const next = { plant: 0, level: 0, antenna: 0, dig: 0, call: 0 }
    let happy = 0
    const unsubscribe = usePlanets.subscribe(({ t, playing }) => {
      const dt = t - last
      last = t
      const live = active && playing && dt > 0 && dt < 0.25
      const frame = frameAt(t)
      const weights = frame.slots.map(slot => frame.stage === 'outro' ? 0 : Math.cos(Math.min(1, Math.abs((slot.x - 50) / 21)) * Math.PI / 2))
      audio.mix(kinds, weights, live)
      const middle = weights.indexOf(Math.max(...weights))
      if (!live || weights[middle] < 0.6) { if (!live) { centre = -1 } return }
      if (middle !== centre) { centre = middle; seen = snapshot(middle); next.call = t + 1.2; happy = 0; return }
      const now = snapshot(middle)
      const gap = (kind: 'plant' | 'level' | 'antenna' | 'dig', every: number) => { if (t < next[kind]) return false; next[kind] = t + every; return true }
      if (now.plants > seen.plants && gap('plant', 0.14)) { audio.work('plant', kinds[middle], Math.min(1, (now.plants - seen.plants) / 4)); happy += now.plants - seen.plants }
      if (now.prepared > seen.prepared && gap('level', 0.28)) audio.work('level', kinds[middle], Math.min(1, (now.prepared - seen.prepared) / 300))
      if (now.antennas > seen.antennas && gap('antenna', 0.4)) audio.work('antenna', kinds[middle], 1)
      if (now.remaining < seen.remaining - 0.0002 && gap('dig', 0.12)) audio.work('dig', kinds[middle], Math.min(1, (seen.remaining - now.remaining) / 0.003))
      seen = now
      if (t >= next.call && isClayKind(species[middle])) {
        audio.creature(species[middle], happy >= 6)
        happy = 0
        next.call = t + 2.4 + Math.random() * 2
      }
    })
    return () => { unsubscribe(); audio.silence() }
  }, [planets, audio, active])
  return null
}
