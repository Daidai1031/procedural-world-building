import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import { pickWorld, useSystemView } from '../state/systemView'
import type { SystemPlanet } from '../systems/system'
import { advanceDiscoveryGuide, reconcileDiscoveryGuide } from '../systems/discoveryGuide'
import { visibleRadius } from '../world/planet'
import type { SystemLayout } from '../systems/systemView'
import type { ProjectSphere } from '../views/ScreenProjector'
import { lockGuideInteraction } from './guideInteraction'
import { guideArrow, placeGuideCard } from './guidePlacement'

export function DiscoveryGuide({ store, planets, enabled, layout, sphereRef }: {
  store: ReturnType<typeof createRunStore>; planets: SystemPlanet[]; enabled: boolean; layout: SystemLayout; sphereRef: RefObject<ProjectSphere | null>
}) {
  const registry = registryFor(store)
  const logistics = registry.logistics
  const visitedCount = registry.list(state => state.planets.length)
  const guide = logistics(s => s.discoveryGuide)
  const dispatch = logistics(s => s.autoDispatch !== false)
  const seed = store(s => s.seed)
  const phase = useSystemView(s => s.phase)
  const focus = useSystemView(s => s.focus)
  const ring = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const planetButton = useRef<HTMLButtonElement>(null)
  const shade = useRef<SVGPathElement>(null)
  const shovel = useRef<HTMLDivElement>(null)
  const arrow = useRef<SVGPathElement>(null)
  const candidate = planets.find(p => !p.active && !p.visited)

  useEffect(() => {
    if (!enabled && visitedCount < 2) return
    const reconciled = reconcileDiscoveryGuide(guide, visitedCount, candidate?.seed)
    const next = reconciled && visitedCount < 2
      ? advanceDiscoveryGuide(reconciled, { seed, phase, focus, autoDispatch: dispatch }) : reconciled
    if (next !== guide) logistics.setState({ discoveryGuide: next })
  }, [enabled, guide, visitedCount, candidate?.seed, logistics, seed, phase, focus, dispatch])

  // Closing Overview or deselecting the planet never strands the guide on a hidden control.
  const step = guide?.step === 'done' ? 'done' : phase === 'orbit' || phase === 'returning' ? 'overview'
    : guide?.step === 'travel' && focus !== guide.target ? 'planet' : guide?.step
  const visible = enabled && visitedCount < 2 && guide && seed !== guide.target && step !== 'done'
  const transitioning = ['pulling', 'diving', 'arriving'].includes(phase)
  const findTarget = () => transitioning ? null : step === 'overview'
    ? document.querySelector<HTMLElement>('[aria-label="System overview"]')
    : step === 'dispatch' ? document.querySelector<HTMLElement>('[data-discovery-target="dispatch"]')
    : step === 'travel' ? document.querySelector<HTMLElement>('.hold-travel') : planetButton.current
  useLayoutEffect(() => {
    if (!visible) return
    const place = () => {
      if (planetButton.current && guide) {
        const at = layout.positions[guide.target], project = sphereRef.current
        if (at && project) {
          const { x, y, r } = project(at, visibleRadius(guide.target))
          const size = Math.max(44, r * 2)
          Object.assign(planetButton.current.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px`, visibility: 'visible' })
        }
      }
      const target = findTarget()
      const viewport = `M0 0H${window.innerWidth}V${window.innerHeight}H0Z`
      if (!target) {
        shade.current?.setAttribute('d', viewport)
        arrow.current?.setAttribute('d', '')
        if (ring.current) ring.current.hidden = true
        if (shovel.current) shovel.current.hidden = true
        return
      }
      const r = target.getBoundingClientRect()
      const hole = (box: DOMRect, pad: number) => `M${box.left - pad} ${box.top - pad}H${box.right + pad}V${box.bottom + pad}H${box.left - pad}Z`
      const info = step === 'travel' ? document.querySelector('.system-card')?.getBoundingClientRect() : null
      // The information card stays readable, but its close button stays blocked.
      shade.current?.setAttribute('d', viewport + hole(r, 8) + (info ? hole(info, 6) : ''))
      if (ring.current) {
        ring.current.hidden = false
        Object.assign(ring.current.style, { left: `${r.left - 8}px`, top: `${r.top - 8}px`, width: `${r.width + 16}px`, height: `${r.height + 16}px` })
      }
      if (shovel.current) {
        shovel.current.hidden = false
        Object.assign(shovel.current.style, { left: `${r.right - 4}px`, top: `${r.bottom - 2}px` })
      }
      if (card.current) {
        const c = card.current.getBoundingClientRect()
        const rail = step === 'overview' ? document.querySelector('.right-sidebar')?.getBoundingClientRect()
          : step === 'dispatch' ? document.querySelector('.logistics-panel')?.getBoundingClientRect() : null
        const obstacles = [info, rail].filter((box): box is DOMRect => !!box)
        const preferred = step === 'overview' || step === 'dispatch' ? 'left' : 'right'
        const anchor = rail ? { left: rail.left, top: r.top, width: rail.width, height: r.height } : r
        const position = placeGuideCard(anchor, c, { width: window.innerWidth, height: window.innerHeight }, obstacles, preferred)
        Object.assign(card.current.style, { left: `${position.left}px`, top: `${position.top}px` })
        arrow.current?.setAttribute('d', guideArrow({ ...position, width: c.width, height: c.height }, r))
      }
    }
    place()
    const unlock = lockGuideInteraction(() => [findTarget(), skip.current].filter((el): el is HTMLElement => !!el))
    // The orbit camera does not emit system ticks; follow the opening sidebar
    // animation there as well as planet movement in the system view.
    let frame = 0
    const follow = () => { place(); frame = window.requestAnimationFrame(follow) }
    frame = window.requestAnimationFrame(follow)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    const observer = new ResizeObserver(place)
    if (card.current) observer.observe(card.current)
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); unlock(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [visible, step, guide?.target, transitioning, layout, sphereRef])
  if (!visible || !guide) return null
  const name = planets.find(p => p.seed === guide.target)?.name ?? 'the new planet'
  const copy = step === 'overview' ? {
    title: 'System overview', action: 'Click the highlighted orbit button.',
    detail: 'Open the system map to see discovered planets and train routes.',
  } : step === 'dispatch' ? {
    title: 'Automatic transport', action: 'Click “Auto dispatch”.',
    detail: 'This switches on automatic trains. After you open a route and both stations are built, residents and requested materials travel on their own.',
  } : step === 'planet' ? {
    title: `${name} · a new planet`, action: 'Click the highlighted planet.',
    detail: 'Open its information card to see its material, terrain, minerals and native residents.',
  } : {
    title: 'Visit this planet', action: 'Hold “Hold to travel” until the ring fills.',
    detail: 'The card shows what you can find here. Travel to explore this planet. Release early to cancel, or hold Enter / Space.',
  }
  const number = step === 'overview' ? 1 : step === 'dispatch' ? 2 : step === 'planet' ? 3 : 4
  return <>
    <svg className="discovery-veil" width="100%" height="100%" aria-hidden="true">
      <path ref={shade} fill="rgba(32, 31, 28, 0.64)" fillRule="evenodd" />
    </svg>
    <svg className="discovery-arrow" width="100%" height="100%" aria-hidden="true"><path ref={arrow} /></svg>
    {step === 'planet' && !transitioning && <button ref={planetButton} type="button" className="discovery-planet-target" aria-label={`View ${name} information`} aria-describedby="discovery-copy" onClick={() => pickWorld(guide.target)} />}
    <div ref={ring} className="discovery-target-ring" aria-hidden="true" />
    <section key={step} ref={card} className="arrival-guide discovery-guide rb" data-phase="guide" aria-label="Discovery guide" aria-live="polite">
      <div className="discovery-header"><div className="arrival-progress">
        <div className="arrival-shovels" role="img" aria-label={`Step ${number} of 4`}>
          {[0, 1, 2, 3].map(i => <svg key={i} data-done={i < number} viewBox="0 0 28 28" fill="currentColor" aria-hidden="true"><rect x="9" y="1" width="10" height="2.6" rx="1.3" /><rect x="12.9" y="3" width="2.2" height="11" /><path d="M8 14h12v3.4c0 3.6-2.6 6.6-6 7.3-3.4-.7-6-3.7-6-7.3z" /></svg>)}
        </div><span aria-hidden="true">{number} of 4</span>
      </div>
        <button ref={skip} type="button" className="discovery-skip text-btn soft" onClick={() => logistics.setState({ discoveryGuide: { ...guide, step: 'done' } })}>Skip guide</button>
      </div>
      <h2>{copy.title}</h2>
      <p id="discovery-copy" className="discovery-instruction">{transitioning ? 'Opening the next view…' : copy.action}</p>
      {!transitioning && <p className="discovery-explanation">{copy.detail}</p>}
    </section>
    <div ref={shovel} className="discovery-shovel" aria-hidden="true"><svg viewBox="0 0 42 42"><g transform="rotate(45 21 21)" stroke="#353632" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round"><path d="M14.6 4.3c2.2-.5 7.4-.7 12.6.1.7.9.6 2.4-.2 3.1-3.9.5-8.6.4-12.3-.1-.8-.8-.9-2.3-.1-3.1z" fill="#f0b93a" /><path d="M19.4 7.8l-.3 16.4M22.6 7.7l.2 16.6" fill="none" /><path d="M13.6 24.6c4.6-.9 10-.8 14.7.2.4 4.3-.3 8.4-2.6 11.3-1.6 2-3.3 3.4-4.8 4.1-1.8-.8-3.6-2.3-5-4.4-2-2.9-2.6-7-2.3-11.2z" fill="#8f8a80" /></g></svg></div>
  </>
}
