import type { SystemPhase } from '../state/systemView'

export type DiscoveryStep = 'overview' | 'dispatch' | 'planet' | 'travel' | 'done'
export interface DiscoveryGuideState { step: DiscoveryStep; target: string }

export function reconcileDiscoveryGuide(guide: DiscoveryGuideState | undefined, visitedCount: number, candidate?: string): DiscoveryGuideState | undefined {
  if (visitedCount > 1) return guide && guide.step !== 'done' ? { ...guide, step: 'done' } : guide
  if (guide) return guide
  return candidate ? { step: 'overview', target: candidate } : undefined
}

export function advanceDiscoveryGuide(guide: DiscoveryGuideState, state: {
  seed: string; phase: SystemPhase; focus: string | null; autoDispatch: boolean
}): DiscoveryGuideState {
  if (guide.step === 'done') return guide
  if (state.seed === guide.target) return { ...guide, step: 'done' }
  if (state.phase !== 'system') return guide
  if (guide.step === 'overview') return { ...guide, step: 'dispatch' }
  if (guide.step === 'dispatch' && state.autoDispatch) return { ...guide, step: 'planet' }
  if (guide.step === 'planet' && state.focus === guide.target) return { ...guide, step: 'travel' }
  return guide
}
