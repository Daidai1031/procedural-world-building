import type { createRunStore } from '../state/runState'
import { antennaCount } from '../systems/signal'
import { surfaceOf } from '../world/planet'

export function PlanetStatus({ useRunStore }: { useRunStore: ReturnType<typeof createRunStore> }) {
  const remaining = useRunStore(s => s.planetRemaining)
  const biosphere = useRunStore(s => s.metrics.biosphere)
  const stability = useRunStore(s => s.metrics.stability)
  const development = useRunStore(s => s.metrics.developmentReadiness)
  const plants = useRunStore(s => s.structures.filter(s => s.kind === 'plant').length)
  const antennas = useRunStore(antennaCount)
  const broadcasts = useRunStore(s => s.signal.broadcastCount)
  const surface = useRunStore(s => surfaceOf(s.seed))
  return <section className="planet-status" aria-label="Planet condition">
    <p className="kicker">Planet condition</p>
    <p className="planet-surface"><strong>{surface.name}</strong>{surface.company.line}{surface.company.fine && <small>{surface.company.fine}</small>}</p>
    <div className="planet-remaining"><strong>{(remaining * 100).toFixed(1)}%</strong><span>Planet remaining</span></div>
    <dl className="planet-indicators">
      {([['Biosphere', biosphere, 'Living plants and retained terrain'],
        ['Prepared ground', development, 'Estimate from terrain shaped by the Leveler, weighted by remaining mass'],
        ['Stability', stability, 'Estimate from remaining mass; local structural failures are not yet simulated']] as const).map(([name, value, description]) =>
        <div key={name} title={description}><dt>{name}<small>estimated</small></dt><dd>{value.toFixed(1)}<small>/100</small></dd>
          <meter min={0} max={100} value={value} aria-label={name} /></div>)}
    </dl>
    <p className="planet-meta">{plants} living plants <span>·</span> {antennas} antennas</p>
    <p className="planet-meta">{broadcasts ? `${broadcasts} signal${broadcasts === 1 ? '' : 's'} sent` : 'No signal sent yet'}</p>
  </section>
}
