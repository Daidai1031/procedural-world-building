import { useState, type CSSProperties } from 'react'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import type { SystemPlanet } from '../systems/system'
import { speciesName } from '../systems/migration'
import { creatureLines } from '../systems/migration'
import { planetName } from '../state/planets'
import { buildRoute, buildSpaceport, cancelShipment, closeRoute, planetState, routeQuote, ship } from '../systems/logistics'
import { materials, materialIds } from '../content/materials'
import { tuning } from '../config/tuning'
import { useSystemView } from '../state/systemView'
import { toggleRailLayer, useRailLayers } from '../state/railLayers'
import { setTravelCaps, travelCounts } from '../systems/diaspora'
import { planetConfig } from '../world/planet'
import { Icon } from './kit/Icon'
import { stampColor } from './kit/stamp'

// D-067: spaceports, routes and shipments, offered only while the camera is pulled back. Every refusal says why.
export function LogisticsPanel({ useRunStore, planets }: { useRunStore: ReturnType<typeof createRunStore>; planets: SystemPlanet[] }) {
  const phase = useSystemView(state => state.phase)
  const logistics = registryFor(useRunStore).logistics
  const { routes, shipments, tick } = logistics()
  const layers = useRailLayers()
  const seed = useRunStore(state => state.seed)
  const port = useRunStore(state => state.spaceport)
  const inventory = useRunStore(state => state.inventory)
  const capital = useRunStore(state => state.metrics.capital)
  const openness = useRunStore(state => state.openness)
  const outward = useRunStore(state => state.outward)
  const [note, setNote] = useState('')
  if (phase !== 'system') return null
  const name = (id: string) => planets.find(p => p.seed === id)?.name ?? id
  const others = planets.filter(p => p.visited && !p.active)
  const open = routes.filter(r => r.status === 'open')
  const reply = (result: { ok: boolean; reason?: string }) => setNote(result.ok ? '' : result.reason ?? '')
  const stocked = materialIds.filter(id => inventory[id] > 0)
  const transit = shipments.filter(s => s.status === 'transit')
  const counts = travelCounts(useRunStore, seed)
  const caps = Math.max(0, tuning.diaspora.maxCap)
  const clamp = (value: number) => Math.max(0, Math.min(caps, value))
  // UI restyle 5.10: the same calls as before, drawn as a paper panel: icon switches, a station card, one row per route.
  return <aside className="logistics-panel" aria-label="Space trains">
    <span className="rail-tag banner" aria-hidden="true">Trains</span>
    <div className="lg-body">
    <p className="sr-only">Space trains</p>
    <label className="lg-switch"><input type="checkbox" checked={layers.routes} onChange={() => toggleRailLayer('routes')} /><Icon name="map" /><span>Rail routes</span><i aria-hidden="true" /></label>
    <label className="lg-switch"><input type="checkbox" checked={layers.flow} onChange={() => toggleRailLayer('flow')} /><Icon name="train" /><span>Trains</span><i aria-hidden="true" /></label>
    <div className="lg-station"><span className="lg-station-icon"><Icon name="station" /></span>
      <div><b>{port ? 'Spaceport open' : 'No spaceport'}</b><small>{name(seed)} · ₡{capital.toFixed(0)}</small></div></div>
    {!port && <button type="button" className="crayon-btn sm" aria-label={`Build spaceport (₡${tuning.logistics.spaceportCost})`} onClick={() => reply(buildSpaceport(useRunStore))}>
      <Icon name="station" />Build · ₡{tuning.logistics.spaceportCost}</button>}
    {port && <>
      <fieldset className="travel-caps" title="Residents choose their own trips. Returning home is always allowed. Counts include booked seats."><legend className="sr-only">Resident travel</legend>
        {([['Visitors', 'openness', openness, counts.visitors, 'visitors'], ['Away', 'outward', outward, counts.away, 'residents away']] as const).map(([label, key, cap, used, noun]) =>
          <div key={key} className="lg-cap"><span>{label}</span>
            <div className="lg-stepper" role="group" aria-label={`${label} limit`}>
              <button type="button" aria-label={`Fewer ${noun} allowed`} disabled={cap <= 0} onClick={() => setTravelCaps(useRunStore, { [key]: clamp(cap - 1) })}><Icon name="minus" /></button>
              <output aria-live="polite">{used}/{cap}</output>
              <button type="button" aria-label={`More ${noun} allowed`} disabled={cap >= caps} onClick={() => setTravelCaps(useRunStore, { [key]: clamp(cap + 1) })}><Icon name="plus" /></button>
            </div></div>)}
      </fieldset>
      {logistics.getState().travelNotes[seed] && <p role="status" className="lg-note">{logistics.getState().travelNotes[seed]}</p>}
    </>}
    {port && others.length > 0 && <ul className="lg-routes">{others.map(p => {
      const joined = open.find(r => (r.a === p.seed && r.b === seed) || (r.b === p.seed && r.a === seed))
      const there = planetState(useRunStore, p.seed)?.spaceport
      return <li key={p.seed} className="logistics-row" style={{ '--row-stamp': stampColor[planetConfig(p.seed).surface] } as CSSProperties}>
        <i className="lg-swatch" /><span>{p.name}{there ? '' : <small> · no spaceport</small>}</span>
        {joined ? <><span className="lg-open">Open</span><button type="button" className="text-btn soft" aria-label={`Close route to ${p.name}`} onClick={() => closeRoute(useRunStore, joined.id)}>Close</button></>
          : <button type="button" className="lg-price" disabled={!there} aria-label={`Open route (₡${routeQuote(seed, p.seed).cost})`} onClick={() => reply(buildRoute(useRunStore, p.seed))}><Icon name="coin" />{routeQuote(seed, p.seed).cost}</button>}
      </li>
    })}</ul>}
    {port && open.length > 0 && stocked.map(id => {
      const lot = Math.min(tuning.logistics.lot, inventory[id])
      return others.filter(p => planetState(useRunStore, p.seed)?.spaceport).map(p => <button type="button" className="lg-ship" key={id + p.seed} onClick={() => reply(ship(useRunStore, p.seed, [{ material: id, amount: lot }]))}>
        <Icon name="box" />Ship {lot} {materials[id].name.toLowerCase()} → {p.name}</button>)
    })}
    {port && <Passengers useRunStore={useRunStore} />}
    {transit.length > 0 && <ul className="lg-transit">{transit.map(s => <li key={s.id}><Icon name="train" />
      <span>{[...s.cargo.map(l => `${l.amount} ${materials[l.material].name.toLowerCase()}`), ...s.passengers.map(p => speciesName(p.species))].join(', ')} → {name(s.to)} · {Math.min(100, Math.round((tick - s.departTick) / (s.arriveTick - s.departTick) * 100))}%</span>
      <button type="button" className="text-btn soft" onClick={() => cancelShipment(useRunStore, s.id)}>Cancel</button></li>)}</ul>}
    {note && <p role="alert" className="logistics-note">{note}</p>}
    </div>
  </aside>
}

// MIG: send a creature on a train, and read each visitor's passport line. Only mounted while the system view is open.
function Passengers({ useRunStore }: { useRunStore: ReturnType<typeof createRunStore> }) {
  const residents = useRunStore(state => state.residents)
  const seed = useRunStore(state => state.seed)
  const homeSeed = registryFor(useRunStore).homeSeed
  const nameOf = (id: string) => planetName(id, homeSeed)
  const visitors = residents.filter(resident => resident.origin !== seed)
  return <>
    {visitors.length > 0 && <ul aria-label="Visitors">{visitors.map(v => <li key={v.creatureId}><strong>{speciesName(v.species)}</strong> {creatureLines(v, nameOf).join(' · ')}</li>)}</ul>}
  </>
}
