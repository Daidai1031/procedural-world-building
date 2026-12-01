import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import { type SystemPlanet } from '../systems/system'
import { SignalWorld, VisitedWorld } from '../views/SystemWorlds'
import { SystemArcs } from '../views/SystemArcs'
import { PlanetReadouts } from '../views/PlanetReadouts'
import { StructuresView } from '../views/StructuresView'
import { SpaceportView } from '../views/SpaceportView'
import { WarehouseView } from '../views/WarehouseView'
import { ResidentsView } from '../views/ResidentsView'
import { MinerView } from '../views/MinerView'
import { PlacerView } from '../views/PlacerView'
import { BuilderView } from '../views/BuilderView'
import type { EpisodeSim } from './sim/episodeSim'
import { simFor } from './sim/cache'
import { presentPreview } from './sim/preview'
import { developmentEpisode, developmentTick } from './sim/systemDevelopment'
import { useCinematic } from './state'
import type { Shot, Vec3 } from './model'
import type { PlanetRegistry } from '../state/planets'
import { overviewLayout, overviewPlanets, overviewReveal } from './systemComposition'

function DetailedCrew({ sim }: { sim: EpisodeSim }) {
  const { store, world } = sim
  const ids = store(state => [state.robots.map(r => r.id).join(','), state.gardeners.map(r => r.id).join(','),
    state.riggers.map(r => r.id).join(','), state.builders.map(r => r.id).join(',')].join('|'))
  const [miners, gardeners, riggers, builders] = ids.split('|').map(list => list.split(',').filter(Boolean))
  return <>
    {miners.map(id => <MinerView key={id} robotId={id} world={world} store={store} active selected={false} />)}
    {gardeners.map(id => <PlacerView key={id} robotId={id} role="gardener" store={store} active selected={false} />)}
    {riggers.map(id => <PlacerView key={id} robotId={id} role="rigger" store={store} active selected={false} />)}
    {builders.map(id => <BuilderView key={id} robotId={id} store={store} active selected={false} />)}
    <ResidentsView audioActive={false} store={store} world={world} presentation={() => ({ time: sim.tick / 30, resident: () => undefined })} />
  </>
}

function DevelopingWorld({ planet, index, position, registry, home, live, exportMode }: {
  planet: SystemPlanet; index: number; position: Vec3; registry: PlanetRegistry;
  home: ReturnType<typeof createRunStore>; live: { current: Shot }; exportMode: boolean
}) {
  const sim = useMemo(() => simFor(developmentEpisode(planet.seed)).sim, [planet.seed])
  const { store, world } = sim
  useFrame(() => {
    const state = useCinematic.getState()
    if (state.preparing) return
    const shot = live.current
    const start = shot.script.systemOverview?.developmentFrom
    const target = start === undefined || !planet.visited ? 0 : developmentTick(home.getState().simTick, index, start)
    const prepared = !exportMode && presentPreview(sim, target)
    if (!prepared) {
      sim.seek(target)
      world.remeshDirty(Infinity)
      world.usePlaybackDetail(exportMode ? 0 : 1)
    }
  }, -0.5)
  const reveal = () => live.current.script.systemOverview ? overviewReveal(index, useCinematic.getState().t) : 0
  return <VisitedWorld planet={planet} position={position} registry={registry} world={world} source={() => store.getState()} reveal={reveal} distant={!exportMode}>
    {exportMode && <DetailedCrew sim={sim} />}
    <StructuresView store={store} world={world} />
    <SpaceportView store={store} world={world} />
    <WarehouseView store={store} world={world} />
  </VisitedWorld>
}

/** The game's actual system overview, revealed by the shot clock while the home world stays at the origin. */
export function CinematicSystemOverview({ store, live, exportMode }: {
  store: ReturnType<typeof createRunStore>; live: { current: Shot }; exportMode: boolean
}) {
  const registry = registryFor(store)
  const seed = store(state => state.seed)
  const planets = useMemo(() => overviewPlanets(seed), [seed])
  const layout = useMemo(() => overviewLayout(seed), [seed])
  const reveal = (id: string) => {
    if (!live.current.script.systemOverview) return 0
    const index = planets.findIndex(planet => planet.seed === id)
    return index === 0 ? 1 : overviewReveal(index - 1, useCinematic.getState().t)
  }
  return <>
    {planets.filter(planet => !planet.active && layout.positions[planet.seed]).map((planet, index) =>
      planet.visited ? <DevelopingWorld key={planet.seed} planet={planet} index={index} position={layout.positions[planet.seed]}
        registry={registry} home={store} live={live} exportMode={exportMode} />
        : <SignalWorld key={planet.seed} planet={planet} position={layout.positions[planet.seed]}
          registry={registry} reveal={() => reveal(planet.seed)} />)}
    <SystemArcs planets={planets} layout={layout} store={store} reveal={reveal} time={() => useCinematic.getState().t} />
    <PlanetReadouts seed={seed} source={() => store.getState()} live />
  </>
}
