import { useState, type CSSProperties } from 'react'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import type { SystemPlanet } from '../systems/system'
import { speciesName } from '../systems/migration'
import { creatureLines } from '../systems/migration'
import { planetName } from '../state/planets'
import { buildRoute, cancelShipment, closeRoute, planetState, routeQuote, stationReady } from '../systems/logistics'
import { materials } from '../content/materials'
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
  const { routes, shipments, tick, autoDispatch } = logistics()
  const layers = useRailLayers()
  const seed = useRunStore(state => state.seed)
  const port = useRunStore(state => stationReady(state))
  const capital = useRunStore(state => state.metrics.capital)
  const openness = useRunStore(state => state.openness)
  const outward = useRunStore(state => state.outward)
  const [note, setNote] = useState('')
  if (phase !== 'system') return null
  const name = (id: string) => planets.find(p => p.seed === id)?.name ?? id
  const others = planets.filter(p => p.visited && !p.active)
  const reply = (result: { ok: boolean; reason?: string }) => setNote(result.ok ? '' : result.reason ?? '')
  const transit = shipments.filter(s => s.status === 'transit')
  const counts = travelCounts(useRunStore, seed)
  const caps = Math.max(0, tuning.diaspora.maxCap)
  const clamp = (value: number) => Math.max(0, Math.min(caps, value))
  // UI restyle 5.10: the same calls as before, drawn as a paper panel: icon switches, a station card, one row per route.
  return <aside className="logistics-panel" aria-label="Space trains">
    <span className="rail-tag banner" aria-hidden="true">Trains</span>
    <div className="lg-body">
    <p className="sr-only">Space trains</p>
    <button type="button" className="lg-dispatch crayon-btn sm" data-discovery-target="dispatch" aria-pressed={autoDispatch !== false}
      onClick={() => logistics.setState({ autoDispatch: autoDispatch === false })}>
      <Icon name="train" />Auto dispatch · {autoDispatch === false ? 'Off' : 'On'}
    </button>
    <p className="lg-note">Automatically runs enabled routes once both stations are built.</p>
    <label className="lg-switch"><input type="checkbox" checked={layers.routes} onChange={() => toggleRailLayer('routes')} /><Icon name="map" /><span>Rail routes</span><i aria-hidden="true" /></label>
    <label className="lg-switch"><input type="checkbox" checked={layers.flow} onChange={() => toggleRailLayer('flow')} /><Icon name="train" /><span>Trains</span><i aria-hidden="true" /></label>
    <div className="lg-station"><span className="lg-station-icon"><Icon name="station" /></span>
      <div><b>{port ? 'Station ready' : 'Station not ready'}</b><small>{name(seed)} · ₡{capital.toFixed(0)}</small></div></div>
    {!port && <p className="lg-note">Start a Rigger to build the station. Both stations must be ready before trains can run.</p>}
    {port && <p className="lg-note">Enable a route once. Residents choose their trips; warehouses send requested materials automatically.</p>}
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
      const matches = routes.filter(r => (r.a === p.seed && r.b === seed) || (r.b === p.seed && r.a === seed))
      const joined = matches.find(r => r.status === 'open') ?? matches[0]
      const there = stationReady(planetState(useRunStore, p.seed))
      return <li key={p.seed} className="logistics-row" style={{ '--row-stamp': stampColor[planetConfig(p.seed).surface] } as CSSProperties}>
        <i className="lg-swatch" /><span>{p.name}{there ? '' : <small> · station not ready</small>}</span>
        {joined?.status === 'open' ? <><span className="lg-open">Autopilot</span><button type="button" className="text-btn soft" aria-label={`Pause route to ${p.name}`} onClick={() => closeRoute(useRunStore, joined.id)}>Pause</button></>
          : <button type="button" className="lg-price" disabled={!there} aria-label={joined ? `Resume route to ${p.name}` : `Enable route to ${p.name} (₡${routeQuote(seed, p.seed).cost})`} onClick={() => reply(buildRoute(useRunStore, p.seed))}>{joined ? 'Resume' : <>Enable · <Icon name="coin" />{routeQuote(seed, p.seed).cost}</>}</button>}
      </li>
    })}</ul>}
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
