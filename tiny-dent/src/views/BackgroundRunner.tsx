import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { tuning } from '../config/tuning'
import type { createRunStore } from '../state/runState'
import { stepBackgroundPlanets } from '../systems/simulation'
import { advanceClock } from '../systems/history'

// D-082: this runner also keeps the world clock, so time passes whether or not the visible crew is working.
export function BackgroundRunner({ store, active }: { store: ReturnType<typeof createRunStore>; active: boolean }) {
  const accumulator = useRef(0)
  useFrame((_, delta) => {
    if (!active) { accumulator.current = 0; return }
    const step = 1 / tuning.miner.tickRate
    accumulator.current = Math.min(accumulator.current + delta, step * tuning.miner.maxStepsPerFrame)
    while (accumulator.current >= step) {
      accumulator.current -= step
      advanceClock(store)
      stepBackgroundPlanets(store)
    }
  })
  return null
}
