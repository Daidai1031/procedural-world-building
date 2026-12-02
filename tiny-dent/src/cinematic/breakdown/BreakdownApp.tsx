import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { Starfield } from '../../ui/Starfield'
import { SvgFilters } from '../../ui/kit/SvgFilters'
import { isSoundOn, setSoundOn } from '../../audio/surfaceAudio'
import { duration as b01Seconds } from '../planetgen/timeline'
import { PlanetGenStage, usePlanetGen, usePlanetGenWorlds } from '../planetgen/PlanetGenApp'
import { residentSeconds } from '../crewwork/timeline'
import { CrewStage, useCrew, useCrewRun } from '../crewwork/CrewWorkApp'
import { duration as b04Seconds } from '../planets/timeline'
import { PlanetsStage, usePlanetRuns, usePlanets } from '../planets/PlanetsApp'
import { PlanetsAudio } from '../planets/audio'
import { recordingSupported, startRecording, type Recording } from './record'
import { closing, layout, partAt, partInfo, titleAlpha, titleBeats, type Part } from './timeline'

/**
 * D-128: the technical breakdown at /game/cinematic/?view=breakdown (add &clean for the bare 16:9 frame): the title page and
 * the four sequences on one clock. Each sequence keeps its own clock, which this one sets every frame; only the one on
 * show draws, and the next is warmed up beneath it for a moment so that the hand-over is the same picture.
 */
const useBreakdown = create<{ t: number; playing: boolean }>(() => ({ t: 0, playing: false }))
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
/** How long before its start a part's canvas begins drawing, under the one on show. */
const warm = 0.6

export function BreakdownApp() {
  const query = useMemo(() => new URLSearchParams(location.search), [])
  const clean = query.has('clean')
  // The project's home page plays this in a frame (?embed): silent, started by the page, and talking to it by messages.
  const embed = query.has('embed'), autoplay = query.has('autoplay')
  const pg = usePlanetGenWorlds()
  const crew = useCrewRun()
  const planets = usePlanetRuns()
  const audio = useMemo(() => new PlanetsAudio(), [])
  const ready = pg.ready && !!crew.timeline && !!planets.planets
  if (import.meta.env.DEV) Object.assign(window, { __breakdown: useBreakdown, __audio: audio })

  const { parts, duration } = useMemo(() => layout({
    b01: b01Seconds, b02: crew.timeline?.duration ?? 40, b03: residentSeconds, b04: b04Seconds,
  }), [crew.timeline])

  if (import.meta.env.DEV) Object.assign(window, { __breakdownParts: parts })
  // The one clock: it advances while playing, stops at the end, and sets each sequence's own clock.
  useEffect(() => {
    let frame = 0, last = performance.now()
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const { t, playing } = useBreakdown.getState()
      const delta = Math.min(0.1, (now - last) / 1000)
      last = now
      if (playing) useBreakdown.setState(t + delta >= duration ? { t: duration, playing: false } : { t: t + delta })
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [duration])
  useEffect(() => {
    const [b01, b02, , b04] = parts
    return useBreakdown.subscribe(({ t, playing }) => {
      usePlanetGen.setState({ t: clamp(t - b01.start, 0, b01.end - b01.start), playing: false })
      useCrew.setState({ t: clamp(t - b02.start, 0, parts[2].end - b02.start), playing })
      usePlanets.setState({ t: clamp(t - b04.start, 0, b04.end - b04.start), playing })
    })
  }, [parts])

  // The bare frame's download: record the page as it plays, from the start to the end, and save the file.
  const frameRef = useRef<HTMLDivElement>(null)
  const recording = useRef<Recording | null>(null)
  const download = async () => {
    audio.unlock()
    try {
      recording.current = await startRecording(frameRef.current!, (file, extension) => {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(file)
        link.download = `tiny-dent-technical-breakdown.${extension}`
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
        recording.current = null
      })
    } catch (error) { // declined, or a window or screen was chosen
      if (error instanceof Error && error.name !== 'NotAllowedError') alert(error.message)
      return
    }
    useBreakdown.setState({ t: 0, playing: true })
  }
  useEffect(() => useBreakdown.subscribe(({ t, playing }) => {
    if (recording.current && !playing && t >= duration) setTimeout(() => recording.current?.stop(), 400)
  }), [duration])
  const paused = useRef(false)
  useEffect(() => {
    if (!ready || !autoplay) return
    useBreakdown.setState({ t: 0, playing: !paused.current })
  }, [ready, autoplay])
  useEffect(() => {
    if (!embed || !ready || window.parent === window) return
    const tell = (message: object) => window.parent.postMessage({ source: 'tiny-dent-breakdown', ...message }, location.origin)
    let part = -2
    const stop = useBreakdown.subscribe(({ t, playing }) => {
      const now = partAt(parts, t).index
      if (now !== part) { part = now; tell({ type: 'part', part: now }) }
      // At the end it begins again.
      if (!playing && t >= duration && !paused.current) setTimeout(() => { if (!paused.current) useBreakdown.setState({ t: 0, playing: true }) }, 1500)
    })
    const listen = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.target !== 'tiny-dent-breakdown') return
      const { type, part: to } = event.data
      if (type === 'pause') { paused.current = true; useBreakdown.setState({ playing: false }) }
      if (type === 'play') { paused.current = false; useBreakdown.setState(s => ({ playing: true, t: s.t >= duration ? 0 : s.t })) }
      if (type === 'seek' && parts[to]) { paused.current = false; useBreakdown.setState({ t: parts[to].start, playing: true }) }
    }
    window.addEventListener('message', listen)
    tell({ type: 'ready' })
    return () => { stop(); window.removeEventListener('message', listen) }
  }, [embed, ready, parts, duration])
  const toggle = () => { audio.unlock(); useBreakdown.setState(s => ({ playing: !s.playing, t: s.t >= duration ? 0 : s.t })) }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code === 'Space') { event.preventDefault(); toggle() }
      if (event.code === 'Home') { audio.unlock(); useBreakdown.setState({ t: 0, playing: true }) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [audio, duration]) // eslint-disable-line react-hooks/exhaustive-deps

  return <>
    <Starfield view="orbit" />
    <SvgFilters />
    <div className="pg" data-clean={clean || undefined} data-embedded="">
      {!clean && <Controls ready={ready} parts={parts} duration={duration} toggle={toggle} audio={audio} progress={planets.progress} />}
      <div className="pg-stage"><div className="pg-frame" ref={frameRef}>
        {ready ? <>
          <Layers parts={parts} planets={planets} pg={pg} crew={crew} audio={audio} />
          <ProgressBar parts={parts} />
          <Closing end={parts[3].end} />
          <TitlePage />
          {clean && !embed && <StartButton toggle={toggle} download={download} />}
        </> : <p className="pg-loading">{pg.ready ? '' : `Generating ${pg.built.done} / ${pg.built.total} planets · `}{crew.timeline ? '' : `running the crew · `}{planets.planets ? '' : planets.progress}</p>}
      </div></div>
    </div>
  </>
}

/** The four sequences' pictures, each in a layer; the earlier on top, so a hand-over just takes the top one away. */
function Layers({ parts, planets, pg, crew, audio }: { parts: Part[]; planets: ReturnType<typeof usePlanetRuns>; pg: ReturnType<typeof usePlanetGenWorlds>; crew: ReturnType<typeof useCrewRun>; audio: PlanetsAudio }) {
  const t = useBreakdown(state => state.t)
  const [b01, b02, b03, b04] = parts
  const shown = (from: number, to: number) => t >= from && t < to
  const drawing = (from: number, to: number) => t >= from - warm && t < to + 0.05
  return <>
    <div className="bd-layer" style={{ zIndex: 4 }} data-on={shown(b01.start, b02.start) || undefined}><PlanetGenStage {...pg} active={drawing(b01.start, b02.start)} /></div>
    <div className="bd-layer" style={{ zIndex: 3 }} data-on={shown(b02.start, b04.start) || undefined}><CrewStage {...crew} active={drawing(b02.start, b03.end)} /></div>
    <div className="bd-layer" style={{ zIndex: 2 }} data-on={shown(b04.start, b04.end + 1) || undefined}><PlanetsStage {...planets} active={drawing(b04.start, b04.end + 1)} audio={audio} /></div>
  </>
}

/** In the bare frame there is no toolbar: these buttons play the run (with the sound) or record it to a file, and go once it has begun. */
function StartButton({ toggle, download }: { toggle: () => void; download: () => void }) {
  const begun = useBreakdown(state => state.playing || state.t > 0)
  if (begun) return null
  return <div className="bd-start">
    <button type="button" onClick={toggle}>▶ Play</button>
    {recordingSupported() && <button type="button" onClick={download} title="Records this tab as it plays: 1920 × 1080, 30 fps, MP4 (H.264)">⬇ Download MP4</button>}
  </div>
}

/** After the last part: the frame goes to black and "Game Demo", the title of what follows, comes up out of the dark. */
function Closing({ end }: { end: number }) {
  const t = useBreakdown(state => state.t)
  const { black, title } = closing(end, t)
  if (black <= 0) return null
  // In the page itself, not the 16:9 frame, so the black runs to the edges of any window.
  return createPortal(<div className="bd-close" style={{ opacity: black }}>
    <h1 style={{ opacity: title, translate: `0 ${(1 - title) * 1}vmin` }}>Game Demo</h1>
  </div>, document.body)
}

/** A simple progress bar over the four parts: each part's name, filling as it goes, the one in turn lit. */
function ProgressBar({ parts }: { parts: Part[] }) {
  const t = useBreakdown(state => state.t)
  const { index } = partAt(parts, t)
  const total = parts[parts.length - 1].end - parts[0].start
  // It comes in as the title page goes, and stays.
  const appear = (1 - titleAlpha(t)) * (1 - closing(parts[parts.length - 1].end, t).black)
  return <nav className="bd-progress" aria-label="Progress" style={{ opacity: appear }}>
    {parts.map((part, i) => {
      const fill = clamp((t - part.start) / (part.end - part.start), 0, 1)
      return <div key={part.id} className="bd-part" data-now={i === index || undefined} data-done={fill >= 1 || undefined} style={{ flexGrow: (part.end - part.start) / total }}>
        <span className="bd-part-name"><b className="pg-banner">{part.id}</b>{part.name}</span>
        <span className="bd-part-track"><i style={{ width: `${fill * 100}%` }} /></span>
      </div>
    })}
  </nav>
}

/**
 * The title page: the title in the middle of the screen, and under it a plan of the four parts: a stem down from the title
 * to a rail, with a card hanging from the rail for each part. The pieces come in one after another; the whole fades as the
 * first planet comes in.
 */
function TitlePage() {
  const t = useBreakdown(state => state.t)
  const alpha = titleAlpha(t)
  if (alpha <= 0) return null
  const { title, plan, card, cardGap } = titleBeats
  const ease = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k) }
  return <div className="bd-title" style={{ opacity: alpha }}>
    <h1 style={{ opacity: ease(t / title), translate: `0 ${(1 - ease(t / title)) * 1}cqw` }}>Technical Breakdown</h1>
    <div className="bd-plan">
      <i className="bd-stem" style={{ transform: `scaleY(${ease((t - title) / (plan - title))})` }} />
      <i className="bd-rail" style={{ transform: `scaleX(${ease((t - title - 0.3) / (plan - title))})` }} />
      <div className="bd-cards">
        {partInfo.map((info, i) => {
          const k = ease((t - plan - i * cardGap) / card)
          return <section key={info.id} className="pg-row bd-card" style={{ opacity: k, translate: `0 ${(1 - k) * 1.2}cqw` }}>
            <span className="pg-banner">{info.id}</span>
            <b>{info.name}</b>
            <small>{info.note}</small>
          </section>
        })}
      </div>
    </div>
  </div>
}

function Controls({ ready, parts, duration, toggle, audio, progress }: { ready: boolean; parts: Part[]; duration: number; toggle: () => void; audio: PlanetsAudio; progress: string }) {
  const { t, playing } = useBreakdown()
  const [sound, setSound] = useState(isSoundOn())
  return <div className="pg-controls" role="toolbar" aria-label="Playback">
    <strong>Technical breakdown</strong>
    <button type="button" disabled={!ready} onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
    <button type="button" disabled={!ready} onClick={() => { audio.unlock(); useBreakdown.setState({ t: 0, playing: true }) }}>Replay</button>
    <button type="button" onClick={() => { setSoundOn(!sound); setSound(!sound) }}>{sound ? 'Sound on' : 'Sound off'}</button>
    <input type="range" min={0} max={duration} step={1 / 30} value={t} disabled={!ready} aria-label="Time"
      onChange={e => useBreakdown.setState({ t: Number(e.target.value), playing: false })} />
    <span className="pg-time">{t.toFixed(1)} / {duration.toFixed(1)} s</span>
    <button type="button" className="pg-seg" disabled={!ready} onClick={() => useBreakdown.setState({ t: 0, playing: false })}>title</button>
    {parts.map(part => <button key={part.id} type="button" className="pg-seg" disabled={!ready} onClick={() => useBreakdown.setState({ t: part.start, playing: false })}>{part.id}</button>)}
    {!ready && <span>{progress}</span>}
    <span className="pg-hint">Space play · Home replay · ?clean for the bare frame</span>
  </div>
}
