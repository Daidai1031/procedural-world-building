import type { RefObject } from 'react'
import { PoacherGlyph } from './PoacherGlyph'

// D-113: a hand-drawn exclamation mark over the place the Star Poacher is, or was last seen. Its position is written by
// views/PoacherBeacon.tsx each frame; pressing it lands the Drifter next to that place.
export function PoacherMarker({ markerRef, onLand, state }: { markerRef: RefObject<HTMLButtonElement | null>; onLand: () => void; state: 'here' | 'pending' | 'last' }) {
  const words = state === 'pending' ? 'Caught · land to watch' : state === 'here' ? 'Poacher · land here' : 'Poacher · last seen here'
  return <button ref={markerRef} type="button" className="poacher-mark" style={{ display: 'none' }} aria-label={`${words}. Land next to this place.`} onClick={onLand}>
    <PoacherGlyph /><span>{words}</span>
  </button>
}
