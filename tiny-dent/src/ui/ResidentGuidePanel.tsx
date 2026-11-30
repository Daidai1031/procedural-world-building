import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ClayKind } from '../content/residentGuide'
import type { createRunStore } from '../state/runState'
import { variantsHere } from '../systems/residentGuideVisit'
import { ResidentManual } from './manual/ManualDesigns'
import { pages } from './manual/manualPages'
import './manual/manual.css'

type Store = ReturnType<typeof createRunStore>

// D-097: the natives' manual. Everything it says is read from content/residentGuide.ts, as written there.
export function ResidentGuidePanel({ kind, seed, store, onClose }: { kind: ClayKind; seed: string; store: Store; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const residents = store(state => state.residents)
  const here = useMemo(() => variantsHere(seed, residents, kind), [seed, residents, kind])
  // Shown on the Satisfaction page: how many of this species live here and how satisfied they are on average.
  const mood = useMemo(() => { const own = residents.filter(resident => resident.species === kind)
    return { count: own.length, comfort: own.length ? own.reduce((sum, resident) => sum + resident.comfort, 0) / own.length : 0 } }, [residents, kind])
  const [page, setPage] = useState(0)
  const [color, setColor] = useState(1)

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    return () => { if (node.open) node.close() }
  }, [])

  const turn = (step: number) => setPage(current => Math.min(pages.length - 1, Math.max(0, current + step)))
  return createPortal(<dialog className="rm-dialog" ref={dialog} aria-label="Resident manual"
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === dialog.current) onClose() }}
    onKeyDown={event => { if (event.key === 'ArrowRight') turn(1); else if (event.key === 'ArrowLeft') turn(-1) }}>
    <ResidentManual kind={kind} page={page} setPage={setPage} onClose={onClose} context={{ kind, here, color, setColor }} mood={mood} />
  </dialog>, document.body)
}
