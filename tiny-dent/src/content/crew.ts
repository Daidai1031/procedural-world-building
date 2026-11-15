import type { AutoRobot } from '../state/runState'

// What the player calls each robot. D-085: the robot that levels the ground is the Leveler; its code still says builder.
export const crewNames: Record<AutoRobot, string> = { miner: 'Miner', gardener: 'Gardener', rigger: 'Rigger', builder: 'Leveler' }
