import { useEffect, type CSSProperties } from 'react'
import type { SystemPlanet } from '../systems/system'
import { describePlanet } from '../systems/system'
import { tuning } from '../config/tuning'
import { clearFocus, closeSystem, endArrival, pickWorld, useSystemView } from '../state/systemView'
import { planetConfig } from '../world/planet'
import { surfaces } from '../content/surfaces'
import { residentSpecies } from '../content/residents'
import { isClayKind } from '../content/residentGuide'
import { planetSpecies } from '../systems/residents'
import { CloseX } from './kit/CloseX'
import { Icon, type IconName } from './kit/Icon'
import { stampColor } from './kit/stamp'
import { ManualSlot } from './manual/ManualSlot'

const stampOf = (seed: string) => ({ '--stamp': stampColor[planetConfig(seed).surface], '--stamp-ink': planetConfig(seed).surface === 'fur' ? '#353632' : '#fff' }) as CSSProperties

/** Where a value sits in its seeded range, as 1 to 3 pips. */
const pips = (value: number, [min, max]: readonly number[]) => 1 + Math.min(2, Math.floor((value - min) / (max - min || 1) * 3))

// SYS-06, UI restyle 5.10: a brush banner names the view at the top left; a focused world gets an identity card; the
// arrival note is a tilted card at the top. Every sentence the old caption printed is still in the live region (for
// screen readers) or in the card's tooltip.
export function SystemCaption({ planets }: { planets: SystemPlanet[] }) {
  const phase = useSystemView(state => state.phase)
  const hover = useSystemView(state => state.hover)
  const focus = useSystemView(state => state.focus)
  const arrival = useSystemView(state => state.arrival)
  const shown = phase === 'system' ? planets.find(({ seed }) => seed === (hover ?? focus)) : undefined
  const focusedWorld = phase === 'system' ? planets.find(({ seed }) => seed === focus && seed !== planets.find(p => p.active)?.seed) : undefined
  const focused = shown && shown.seed === focus && !shown.active
  const here = planets.find(planet => planet.active)

  // SYS-12: a transient line after travelling; it outlives the remount that a new planet causes.
  useEffect(() => {
    if (!arrival) return
    const timer = window.setTimeout(endArrival, tuning.signal.pulseSeconds * 1000)
    return () => window.clearTimeout(timer)
  }, [arrival])

  const focusedHome = phase === 'system' && focus && here?.seed === focus ? here : undefined
  const status = focusedWorld || focusedHome ? `Focused · ${(focusedWorld ?? focusedHome)!.name}` : `${planets.length} ${planets.length === 1 ? 'world' : 'worlds'} · ${planets.filter(p => !p.visited).length} not visited yet`
  return <>
    <div className="system-caption sr-only" aria-live="polite">
      {arrival && phase !== 'diving' ? <p>Arrived at {arrival.name}{arrival.first ? ' · first visit' : ''} · {arrival.previous} pauses until you return</p>
        : phase === 'system' && (shown
          ? <>
            <p>{shown.name} — {describePlanet(shown)}</p>
            {focused && <p>{shown.visited ? 'As you left it.' : 'A new site.'} Your current planet pauses until you return. Funds travel with you.</p>}
          </>
          : <p>Drag to turn · wheel to zoom · click a world to focus it</p>)}
    </div>
    {phase === 'system' && <div className="system-banner" aria-hidden="true"><span className="banner">System</span><span>{status}</span></div>}
    {phase === 'system' && focusedWorld && <FocusCard planet={focusedWorld} />}
    {arrival && phase !== 'diving' && <div className="arrival-card" style={here ? stampOf(here.seed) : undefined} aria-hidden="true">
      <span className="arrival-card-flag"><Icon name="flag" /></span>
      <div><b>Arrived at {arrival.name}{arrival.first ? ' · first visit' : ''}</b><small>{arrival.previous} pauses until you return</small></div>
    </div>}
  </>
}

/** UI restyle 5.10: the focused world's identity card. Its tooltip is the old caption's description. */
function FocusCard({ planet }: { planet: SystemPlanet }) {
  const config = planetConfig(planet.seed)
  const { planets: ranges } = tuning
  const species = planetSpecies(planet.seed)
  const meters: [IconName, string, number][] = [
    ['globe', 'Size', pips(config.radius, ranges.radius)], ['terrain', 'Terrain', config.relief === 0 ? 1 : pips(config.relief, ranges.relief)],
    ['gem', 'Minerals', pips(config.minerals, ranges.minerals)], ['people', 'Residents', pips(config.residents, ranges.residents)],
  ]
  return <aside className="system-card" style={stampOf(planet.seed)} aria-label={planet.name}
    title={`${describePlanet(planet)}. ${planet.visited ? 'As you left it.' : 'A new site.'} Your current planet pauses until you return. Funds travel with you.`}>
    <CloseX label="Close" onClick={clearFocus} />
    <h2 className="banner stamp">{planet.name}</h2>
    <span className="system-card-material"><i />{surfaces[config.surface].name}</span>
    {!planet.visited && <span className="system-card-stamp">Not visited</span>}
    <ul className="system-card-meters">{meters.map(([icon, label, level]) => <li key={label}><Icon name={icon} /><b>{label}</b>
      <span className="hb-pips" role="img" aria-label={`${level} of 3`}>{[0, 1, 2].map(i => <i key={i} data-on={i < level} />)}</span></li>)}</ul>
    <div className="system-card-who">
      <span className="encounter-avatar" aria-hidden="true">{isClayKind(species) && <span className="hb-portrait-inner"><ManualSlot type="hero" kind={species} /></span>}</span>
      <div><b>{residentSpecies[species].name}</b><small>Native · {planet.visited ? `${planet.residents} here` : 'some live here'}</small></div>
    </div>
    {!planet.visited && <span className="chip"><Icon name="signal" />Answered your signal</span>}
  </aside>
}

// Where the pull-back button goes once the right sidebar has slid away. It switches the view, so it is not an X.
export function SystemReturn() {
  const phase = useSystemView(state => state.phase)
  const open = phase === 'pulling' || phase === 'system'
  return <button type="button" className="system-return" data-open={open} tabIndex={open ? 0 : -1} aria-label="Return to orbit" title="Return to orbit" onClick={closeSystem}>
    <kbd>Esc</kbd><Icon name="orbit" />Orbit</button>
}

// SYS-14: what the old side list gave screen-reader and keyboard users: every known world, each one a button that focuses it.
export function SystemWorldList({ planets }: { planets: SystemPlanet[] }) {
  const phase = useSystemView(state => state.phase)
  if (phase !== 'system') return null
  return <ul className="sr-only" aria-label="Known worlds">
    {planets.map(planet => <li key={planet.seed}>
      {planet.active ? <span>{planet.name}, you are here. {describePlanet(planet)}</span>
        : <button onClick={() => pickWorld(planet.seed)}>{planet.name}. {describePlanet(planet)}</button>}
    </li>)}
  </ul>
}

// Covers the screen while the camera dives into a world and while the new planet settles in.
export function SystemVeil() {
  const phase = useSystemView(state => state.phase)
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const seconds = reduce ? 0.2 : phase === 'diving' ? tuning.system.diveSeconds : tuning.system.arriveSeconds
  return <div className="system-veil" data-phase={phase} style={{ animationDuration: `${seconds}s` }} aria-hidden="true" />
}
