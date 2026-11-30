import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'

const REACH = 50 // the arm swings from -REACH (OFF) to +REACH (ON) degrees

// The Autopilot switch. Left = crew under your direction (OFF), right = the crew works the whole planet (ON).
// UI restyle 5.6: drawn as a toggle; the knob follows a drag exactly as the old lever arm did. Drag across, or click to flip it.
export function AutopilotLever({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const drag = useRef<{ x0: number; start: number; angle: number; moved: boolean } | null>(null)
  const swallowClick = useRef(false)
  const [angle, setAngle] = useState<number | null>(null)

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    drag.current = { x0: event.clientX, start: on ? REACH : -REACH, angle: on ? REACH : -REACH, moved: false }
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    const dx = event.clientX - d.x0
    if (!d.moved && Math.abs(dx) < 5) return
    if (!d.moved) event.currentTarget.setPointerCapture(event.pointerId)
    d.moved = true
    d.angle = Math.min(REACH, Math.max(-REACH, d.start + dx * 1.25))
    setAngle(d.angle)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    swallowClick.current = true
    setAngle(null)
    if ((d.angle > 0) !== on) onToggle()
  }

  return <button type="button" className="autopilot-lever" role="switch" aria-checked={on} aria-label="Autopilot"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    onClick={() => { if (swallowClick.current) { swallowClick.current = false; return } onToggle() }}>
    <span className="autopilot-lever-title">Autopilot</span>
    <span className="al-switch" aria-hidden="true">
      <i className="al-stop al-stop-off" />
      <i className="al-stop al-stop-on" />
      <i className="al-knob" style={angle !== null ? { '--al-at': (angle + REACH) / (2 * REACH), transition: 'none' } as CSSProperties : undefined} />
    </span>
  </button>
}
