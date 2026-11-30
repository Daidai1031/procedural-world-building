import { creatureAudio } from '../../audio/creatureAudio'
import { useEffect, useRef } from 'react'
import { residentGuide, type ClayKind } from '../../content/residentGuide'
import { baseLook } from '../../render/models/clayModels'
import { mountSlot, slotExtent, type SlotItem } from './slotRenderer'

export type SlotType = 'portrait' | 'hero' | 'crowd' | 'mood0' | 'mood1' | 'variants' | `emo:${string}`

/** What each kind of stage shows. `color` is the palette index the Variants page lets the reader change. */
export function slotItems(type: SlotType, kind: ClayKind, color: number): SlotItem[] {
  const guide = residentGuide[kind], n = guide.palette.length
  const look = (variant: number, tint: number, size = 1, seed = variant) => ({ ...baseLook, variant, color: tint % n, size, seed })
  const row = (tint: (i: number) => number): SlotItem[] => [0, 1, 2].map(i => ({ look: look(i, tint(i)), x: (i - 1) * 1.25 }))
  if (type === 'portrait') return row(i => i + 1)
  if (type === 'variants') return row(() => color)
  if (type === 'hero') return [{ look: look(0, 0), x: 0, wander: true }]
  if (type === 'crowd') {
    return ([[0, 1, -1.9, 0.9], [1, 3, -0.65, 1.05], [2, 2, 0.7, 0.95], [0, 5, 1.95, 1]] as const)
      .map(([v, c, x, s], i) => ({ look: look(v, c, s, i + 3), x, z: i % 2 ? -0.3 : 0.2, wander: true, delay: i * 1.3 }))
  }
  const ids = guide.actions.map(a => a.id)
  if (type === 'mood0' || type === 'mood1') {
    const first = type === 'mood0'
    return [{ look: look(first ? 0 : 1, first ? 1 : 3), x: 0, loop: first ? ids[0] : ids[ids.length - 1] }]
  }
  const index = Math.max(0, ids.indexOf(type.slice(4)))
  return [{ look: look(index % 3, index + 1), x: 0, loop: type.slice(4), delay: index * 0.5 }]
}

/** The tallest each kind of stage may grow when its figures need more height than the page's width gives. */
const tallest = (type: SlotType) => type === 'hero' ? 320 : type === 'crowd' || type === 'portrait' || type === 'variants' ? 300 : type.startsWith('mood') ? 230 : 190

/** One live stage of the manual's real clay residents. Its size comes from the CSS of `.manual-slot`. */
export function ManualSlot({ type, kind, color = 1 }: { type: SlotType; kind: ClayKind; color?: number }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    if (!el) return
    let canvas: HTMLCanvasElement | null = null, mounted: ReturnType<typeof mountSlot> = null, frame = 0, width = 0, height = 0
    const build = () => {
      if (!el.clientWidth) return
      // Tall enough for the highest hop, wide enough for the widest roll: the stage takes the shape its figures need.
      const items = slotItems(type, kind, color), e = slotExtent(kind, items)
      el.style.height = `${Math.round(Math.min(tallest(type), Math.max(90, el.clientWidth * e.halfH / e.halfW * 1.1)))}px`
      if (mounted && el.clientWidth === width && el.clientHeight === height) return
      mounted?.dispose(); canvas?.remove(); mounted = null
      width = el.clientWidth; height = el.clientHeight
      if (!width || !height) return
      canvas = document.createElement('canvas')
      el.appendChild(canvas)
      mounted = mountSlot(canvas, width, height, kind, items)
      const target = canvas
      target.addEventListener('pointerdown', () => {
        mounted?.poke()
        creatureAudio.preview(kind, items[0]?.loop ?? residentGuide[kind].signature)
      })
    }
    // The manual is a modal dialog that opens after its children mount, so the first size may be zero: build on resize.
    const observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(build) })
    observer.observe(el)
    build()
    return () => { observer.disconnect(); cancelAnimationFrame(frame); mounted?.dispose(); canvas?.remove() }
  }, [type, kind, color])
  return <div className="manual-slot" data-t={type} ref={host} />
}
