import { useEffect, useRef, useState } from 'react'
import type { Vec3 } from '../systems/geometry'

// D-108: hover a place on the planet or the map and the game asks "Landing here?"; holding the button lands there.
export interface LandTarget { x: number; y: number; direction: Vec3; ok: boolean }
export const holdToLandMs = 800

export function LandHint({ target, onLand }: { target: LandTarget | null; onLand: (direction: Vec3) => boolean }) {
  const [holding, setHolding] = useState(false)
  const [refused, setRefused] = useState(false)
  const latest = useRef({ target, onLand })
  latest.current = { target, onLand }
  useEffect(() => {
    let timer = 0, from: { x: number; y: number } | null = null
    const cancel = () => { window.clearTimeout(timer); from = null; setHolding(false) }
    const press = (event: PointerEvent) => {
      const current = latest.current.target
      if (event.button !== 0 || !current?.ok) return
      from = { x: event.clientX, y: event.clientY }
      setHolding(true); setRefused(false)
      timer = window.setTimeout(() => {
        const now = latest.current.target
        cancel()
        if (now?.ok && !latest.current.onLand(now.direction)) setRefused(true)
      }, holdToLandMs)
    }
    const move = (event: PointerEvent) => { if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6) cancel() }
    window.addEventListener('pointerdown', press)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', cancel)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', cancel)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [])
  useEffect(() => { if (!refused) return; const id = window.setTimeout(() => setRefused(false), 1600); return () => window.clearTimeout(id) }, [refused])
  if (!target) return null
  const no = !target.ok || refused
  const text = no ? 'Can’t land here' : holding ? 'Landing…' : 'Landing here? Hold to land'
  return <div className={'land-hint' + (no ? ' land-hint-no' : '')} role="status" style={{ left: target.x + 16, top: target.y + 16 }}>
    <span>{text}</span>
    {holding && <i style={{ animationDuration: holdToLandMs + 'ms' }} />}
  </div>
}
