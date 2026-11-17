import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useQuality } from '../state/quality'

const steps = ['high', 'medium', 'low'] as const
// Auto mode: a window is two seconds of frames. Three slow windows in a row (under 40 fps each) drop one level. A single
// slow window is usually a one-off (a planet loading in) and must not cost the player quality for the rest of the visit.
// It never climbs back on its own, so the picture does not flicker between levels.
const windowSeconds = 2
const slowBelowFps = 40
const slowWindowsToDrop = 3

export function QualityGovernor({ paused }: { paused: boolean }) {
  const window_ = useRef({ time: 0, frames: 0, slow: 0, level: useQuality.getState().level })
  useFrame((_, delta) => {
    const { mode, level, setLevel } = useQuality.getState()
    const sample = window_.current
    // A new level or an unusually long frame (a hidden tab coming back) starts the count again.
    if (mode !== 'auto' || paused || delta > 0.5 || sample.level !== level) { window_.current = { time: 0, frames: 0, slow: 0, level }; return }
    sample.time += delta
    sample.frames += 1
    if (sample.time < windowSeconds) return
    sample.slow = sample.frames / sample.time < slowBelowFps ? sample.slow + 1 : 0
    if (sample.slow >= slowWindowsToDrop && level !== 'low') setLevel(steps[steps.indexOf(level) + 1])
    sample.time = 0; sample.frames = 0
  })
  return null
}
