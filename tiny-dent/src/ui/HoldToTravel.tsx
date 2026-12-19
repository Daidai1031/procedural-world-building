import { useCallback, useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import type { SystemPlanet } from '../systems/system'
import { holdProgress, type SystemLayout } from '../systems/systemView'
import type { ProjectSphere } from '../views/ScreenProjector'
import { planetConfig, visibleRadius } from '../world/planet'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { tuning } from '../config/tuning'
import { closeSystem, startDive, systemViewFrame, useSystemView } from '../state/systemView'
import { Icon } from './kit/Icon'
import { stampColor } from './kit/stamp'

const RING = 34
const STROKE = 4
const CIRCUMFERENCE = Math.PI * (RING - STROKE)

// SYS-11: traveling is one press-and-hold on the focused world. Releasing early cancels and resets the ring;
// nothing changes until the hold completes. The same hold works with Space or Enter while the button has focus.
// `onComplete` replaces the dive when the hold finishes on another world; the design pages use it to let a visitor try the hold
// without leaving (StudyView.tsx).
export function HoldToTravel({ planets, layout, sphereRef, onComplete }: { planets: SystemPlanet[]; layout: SystemLayout; sphereRef: RefObject<ProjectSphere | null>
  onComplete?: (world: SystemPlanet) => void }) {
  const phase = useSystemView(state => state.phase)
  const focus = useSystemView(state => state.focus)
  // The focused world. The player's own world can be focused too: holding on it returns to orbit around it.
  const world = planets.find(({ seed }) => seed === focus)
  const home = !!world?.active
  const homeRef = useRef(home)
  homeRef.current = home
  const finish = useRef<(() => void) | null>(null)
  finish.current = world && onComplete ? () => onComplete(world) : null
  const root = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const started = useRef<number | null>(null)
  const frame = useRef(0)

  const reset = useCallback(() => {
    started.current = null
    window.cancelAnimationFrame(frame.current)
    ring.current?.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE))
  }, [])
  const step = useCallback(() => {
    if (started.current === null) return
    const progress = holdProgress(performance.now() - started.current, tuning.system.holdMs)
    ring.current?.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE * (1 - progress)))
    if (progress >= 1) { reset(); if (homeRef.current) closeSystem(); else if (finish.current) finish.current(); else startDive(); return }
    frame.current = window.requestAnimationFrame(step)
  }, [reset])
  const begin = useCallback(() => {
    if (started.current !== null) return
    started.current = performance.now()
    frame.current = window.requestAnimationFrame(step)
  }, [step])
  useEffect(() => reset, [reset])
  useEffect(() => { if (focus === null || phase !== 'system') reset() }, [focus, phase, reset])

  // The control sits just below the focused planet and follows the camera.
  useEffect(() => {
    if (!world) return
    const tick = () => {
      const el = root.current, project = sphereRef.current, at = layout.positions[world.seed]
      if (!el || !project || !at) return
      const { x, y, r } = project(at, visibleRadius(world.seed))
      el.style.transform = `translate(${x.toFixed(1)}px, ${(y + r + 14).toFixed(1)}px) translate(-50%, 0)`
      el.style.opacity = '1'
    }
    systemViewFrame.ticks.add(tick)
    return () => { systemViewFrame.ticks.delete(tick) }
  }, [world, layout, sphereRef])

  if (!world || phase !== 'system') return null
  const here = planets.find(planet => planet.active)
  // UI restyle 5.10: a yellow crayon pill; the ring fills in the target world's stamp colour. Two chips say what travelling does.
  return <div ref={root} className="hold-travel-wrap" style={{ opacity: 0, '--ring': stampColor[planetConfig(world.seed).surface] } as CSSProperties}>
  <button className="hold-travel" aria-label={home ? `Hold to return to ${world.name}` : `Hold to travel to ${world.name}`}
    onPointerDown={begin}
    onPointerUp={reset} onPointerCancel={reset} onPointerLeave={reset} onBlur={reset}
    onKeyDown={event => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); begin() } }}
    onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') reset() }}>
    <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true">
      <circle className="hold-track" cx={RING / 2} cy={RING / 2} r={(RING - STROKE) / 2} />
      <circle ref={ring} className="hold-fill" cx={RING / 2} cy={RING / 2} r={(RING - STROKE) / 2} strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE}
        transform={`rotate(-90 ${RING / 2} ${RING / 2})`} />
    </svg>
    <span>{home ? 'Hold to return' : 'Hold to travel'}</span>
  </button>
  {!home && <ul className="hold-travel-notes" aria-hidden="true"><li className="chip"><Icon name="pause" />{here ? `${here.name} pauses` : 'This world pauses'}</li><li className="chip"><Icon name="coin" />Funds come with you</li></ul>}
  </div>
}

