import { useEffect, useState } from 'react'
import { systemViewFrame } from '../state/systemView'
import { startCameraMove, stopCameraMove, useCameraMove, type CameraMoveKind } from '../state/cameraMove'

const lengths = [12, 20, 30]

/**
 * D-120: the top of the rail while recording: where the recording area is and how big it is in device pixels, so a
 * screen recorder can be set to exactly that region; and the scripted camera moves, steadier than a hand drag.
 */
export function RecordInfo({ canMove }: { canMove: boolean }) {
  const [size, setSize] = useState('')
  const [seconds, setSeconds] = useState(20)
  const move = useCameraMove(state => state.move)
  const [left, setLeft] = useState(0)
  useEffect(() => {
    const canvas = document.querySelector('.world-canvas')
    if (!canvas) return
    const measure = () => {
      const rect = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
      setSize(`${Math.round(rect.width * dpr)} × ${Math.round(rect.height * dpr)} px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])
  // The seconds left of a running move, a few times a second.
  useEffect(() => {
    if (!move) return
    const tick = () => setLeft(Math.max(0, Math.ceil(move.seconds - (performance.now() - move.startedAt) / 1000)))
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [move])
  // Leaving the orbit view (landing, the system view) ends a move.
  useEffect(() => { if (!canMove) stopCameraMove() }, [canMove])
  const start = (kind: CameraMoveKind) => startCameraMove(kind, seconds, systemViewFrame.azimuth, systemViewFrame.polar)
  return <section className="record-info" aria-label="Recording">
    <p><b>Recording area</b> top left · {size}<span>` or F9: normal layout</span></p>
    <div className="record-moves" role="group" aria-label="Camera moves">
      <button type="button" disabled={!canMove} onClick={() => start('orbit')} title="Level with the equator, once round the planet at an even speed">Orbit once</button>
      <button type="button" disabled={!canMove} onClick={() => start('rise')} title="Once round the planet, rising from the equator to 35° above">Rising orbit</button>
      <select value={seconds} onChange={event => setSeconds(Number(event.target.value))} aria-label="Move length">
        {lengths.map(n => <option key={n} value={n}>{n} s</option>)}
      </select>
      {move && <button type="button" onClick={stopCameraMove}>Stop · {left} s</button>}
    </div>
    {!canMove && <span className="record-note">Camera moves work in the orbit view.</span>}
  </section>
}
