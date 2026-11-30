import { useRef, useState, type PointerEvent } from 'react'
import { Icon } from './kit/Icon'

export type PlayMode = 'auto' | 'manual'

const options: { mode: PlayMode; title: string }[] = [
  { mode: 'auto', title: 'Auto' },
  { mode: 'manual', title: 'Manual' },
]

// Auto (robots follow rules, with optional Autopilot) and Manual (the player edits terrain) are the two main modes.
// The thumb can be dragged across, or either side can simply be clicked.
export function ModeSwitch({ mode, onChange }: { mode: PlayMode; onChange: (mode: PlayMode) => void }) {
  const drag = useRef<{ x0: number; start: number; range: number; pos: number } | null>(null)
  const [pos, setPos] = useState<number | null>(null)

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const range = (event.currentTarget.getBoundingClientRect().width - 10) / 2
    drag.current = { x0: event.clientX, start: mode === 'manual' ? range : 0, range, pos: -1 }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = event.clientX - d.x0
    if (d.pos < 0 && Math.abs(dx) < 5) return
    // Capture only once it is a real drag, so a plain click still reaches its button.
    if (d.pos < 0) event.currentTarget.setPointerCapture(event.pointerId)
    d.pos = Math.min(d.range, Math.max(0, d.start + dx))
    setPos(d.pos)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d || d.pos < 0) return
    setPos(null)
    const next: PlayMode = d.pos > d.range / 2 ? 'manual' : 'auto'
    if (next !== mode) onChange(next)
  }

  return (
    <div className="mode-switch" role="radiogroup" aria-label="Play mode" data-mode={mode} data-dragging={pos !== null ? '' : undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <span className="mode-thumb" aria-hidden="true" style={pos !== null ? { transform: `translateX(${pos}px)`, transition: 'none' } : undefined} />
      {options.map((option) => (
        <button key={option.mode} type="button" role="radio" aria-checked={mode === option.mode}
          onClick={(event) => { onChange(option.mode); event.currentTarget.blur() }}>
          <strong><Icon name={option.mode === 'auto' ? 'robot' : 'shovel'} />{option.title}</strong>
        </button>
      ))}
    </div>
  )
}
