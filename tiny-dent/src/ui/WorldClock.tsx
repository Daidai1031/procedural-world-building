import type { PlanetRegistry } from '../state/planets'
import { formatClock } from '../systems/history'
import { Icon } from './kit/Icon'

// D-082: the one clock every planet shares. The selector returns the formatted minute, so it redraws once a minute.
export function WorldClock({ registry, className = 'world-clock' }: { registry: PlanetRegistry; className?: string }) {
  const time = registry.clock(state => formatClock(state.tick))
  return <p className={className} aria-label="World clock"><Icon name="clock" />{time}</p>
}
