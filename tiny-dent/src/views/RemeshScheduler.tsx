import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { qualityProfile, useQuality } from '../state/quality'
import { lodDetail } from '../world/lodChunks.js'
import type { PlanetWorld } from '../world/planet'

// Level-of-detail work always gets at least this much of a frame, so digging cannot starve it for good.
const lodFloorMs = 1.5

// `lodFrom`: where the camera is in the planet's own frame, when the planet is drawn turned (B02, D-122).
export function RemeshScheduler({ world, onRemesh, freezeLod = false, lodFrom }: {
  world: PlanetWorld; onRemesh: () => void; freezeLod?: boolean; lodFrom?: () => { x: number; y: number; z: number }
}) {
  const { camera } = useThree()
  const level = useQuality(state => state.level)
  useEffect(() => {
    // The terrain levels are re-chosen from the camera on the next frame, so a change here needs nothing else.
    lodDetail.fullDetail = qualityProfile[level].lodFullDetail
    lodDetail.band = qualityProfile[level].lodBand
  }, [level])
  useFrame(() => {
    // One budget for both jobs: edits are rebuilt first, level-of-detail gets what is left.
    const budget = qualityProfile[level].frameBudgetMs
    const started = performance.now()
    const remeshed = world.remeshDirty(budget)
    const left = Math.max(lodFloorMs, budget - (performance.now() - started))
    // Keep the existing terrain during the arrival pull-back; intermediate LODs only live for a few frames.
    const lodChanged = !freezeLod && world.setLodCamera(lodFrom?.() ?? camera.position, left)
    if (remeshed || lodChanged) onRemesh()
  })
  return null
}
