import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Matrix4, Quaternion } from 'three'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import { surfaceBasis } from '../systems/exploration'
import { unit } from '../systems/geometry'
import { onTrainArrival, spaceportSpot, stepDownSeconds } from '../systems/trainArrival'
import { palette } from '../config/palette'
import { TrainModel } from './TrainModel'

export function SpaceportView({ world, store, onSurface = false }: { world: PlanetWorld; store: ReturnType<typeof createRunStore>; onSurface?: boolean }) {
  const seed = store(state => state.seed)
  const built = store(state => state.spaceport)
  const docked = useRef<Group>(null)
  const elapsed = useRef(Infinity)
  useEffect(() => {
    elapsed.current = Infinity
    return onTrainArrival(store, () => { if (onSurface) elapsed.current = 0 })
  }, [store, seed, onSurface])
  useFrame((_, delta) => {
    if (!docked.current) return
    elapsed.current += delta
    docked.current.visible = onSurface && elapsed.current < stepDownSeconds + 1
  })
  const { position, rotation } = useMemo(() => {
    const position = spaceportSpot(world, seed)
    const { east, up, north } = surfaceBasis(unit(position))
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(east, up, north.negate()))
    return { position, rotation }
  }, [world, seed])
  if (!built) return null
  return <group position={position} quaternion={rotation}>
    <group ref={docked} position={[0.12, 0.07, 0.12]} rotation={[0, Math.PI / 2, 0]} scale={0.3} visible={false}>
      <TrainModel passenger />
    </group>
    <mesh position={[0, 0.035, -0.08]}>
      <boxGeometry args={[0.65, 0.07, 0.42]} />
      <meshStandardMaterial color={palette.robot.body} roughness={0.9} />
    </mesh>
    {[-0.28, 0.28].map(x => <mesh key={x} position={[x, 0.24, -0.2]}>
      <boxGeometry args={[0.035, 0.42, 0.035]} />
      <meshStandardMaterial color={palette.robot.graphite} roughness={0.85} />
    </mesh>)}
    <mesh position={[0, 0.45, -0.2]}>
      <boxGeometry args={[0.6, 0.065, 0.09]} />
      <meshStandardMaterial color={palette.robot.graphite} roughness={0.85} />
    </mesh>
    <mesh position={[0, 0.45, -0.145]}>
      <boxGeometry args={[0.13, 0.025, 0.012]} />
      <meshBasicMaterial color={palette.robot.band.builder} />
    </mesh>
  </group>
}
