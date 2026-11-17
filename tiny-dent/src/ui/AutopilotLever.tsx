import { useRef, useState, type PointerEvent } from 'react'

const REACH = 50 // the arm swings from -REACH (OFF) to +REACH (ON) degrees

// The Autopilot switch: a quiet lever on a quarter arc. Left stop = crew under your direction (OFF),
// right stop = the crew works the whole planet (ON). The two columns line up with Auto / Manual above.
// Drag the ball across the arc, or click to flip it.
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
    <svg viewBox="6 0 98 66" aria-hidden="true">
      <path d="M19.8 26.4A46 46 0 0 1 90.2 26.4" className="al-arc" />
      <circle className="al-stop al-stop-off" cx="19.8" cy="26.4" r="4.5" />
      <circle className="al-stop al-stop-on" cx="90.2" cy="26.4" r="4.5" />
      <text className="al-label al-label-off" x="20" y="63">OFF</text>
      <text className="al-label al-label-on" x="90" y="63">ON</text>
      <g className="al-arm" style={angle !== null ? { transform: `rotate(${angle}deg)`, transition: 'none' } : undefined}>
        <line x1="55" y1="56" x2="55" y2="20" className="al-rod" />
        <circle className="al-ball" cx="55" cy="12" r="8.5" />
      </g>
      <circle cx="55" cy="56" r="6" className="al-pivot" />
      <circle cx="55" cy="56" r="2" className="al-pivot-dot" />
    </svg>
  </button>
}
