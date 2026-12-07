import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import { planetConfig } from '../world/planet'
import { surfaceBasis } from '../systems/exploration'
import { unit, type Vec3 } from '../systems/geometry'
import { onTrainArrival, spaceportSpot, stepDownSeconds } from '../systems/trainArrival'
import { depotFrame, onStationGround } from '../systems/depot'
import { registryFor, planetName } from '../state/planets'
import { tuning } from '../config/tuning'
import { palette } from '../config/palette'
import { createResidentKit } from '../render/models/residents'
import { clayEnvironment } from '../render/models/clayResidents'
import { createStationModel, stationDeck, stationScale } from '../render/models/station'
import { TrainModel } from './TrainModel'

// D-067: the spaceport where a route ends. D-114: once the Rigger has built it, the planet's own station from
// docs/boards/stations-trains.html (one design per material) stands there instead of the plain platform, its rail along the
// flattest direction; while it is being built it rises out of the ground.
export function SpaceportView({ world, store, onSurface = false }: { world: PlanetWorld; store: ReturnType<typeof createRunStore>; onSurface?: boolean }) {
  const seed = store(state => state.seed)
  const purchased = store(state => state.spaceport)
  const stationBuilt = store(state => !!state.depot?.stationBuilt)
  const building = store(state => !!state.depot && !state.depot.stationBuilt && state.riggers.some(r => r.job === 'station'))
  const docked = useRef<Group>(null)
  const rising = useRef<Group>(null)
  const elapsed = useRef(Infinity)
  const { gl } = useThree()
  useEffect(() => {
    elapsed.current = Infinity
    return onTrainArrival(store, () => { if (onSurface) elapsed.current = 0 })
  }, [store, seed, onSurface])
  useFrame((_, delta) => {
    if (docked.current) {
      elapsed.current += delta
      docked.current.visible = onSurface && elapsed.current < stepDownSeconds + 1
    }
    // While the Rigger builds it, the station grows up out of the ground.
    if (rising.current) {
      const depot = store.getState().depot
      const share = depot?.stationBuilt ? 1 : Math.min(1, (depot?.progress ?? 0) / tuning.depot.buildTicks)
      rising.current.scale.set(1, Math.max(0.02, share), 1)
    }
  })

  // The plain platform of a purchased spaceport (until a station stands).
  const plain = useMemo(() => {
    const position = spaceportSpot(world, seed)
    const { east, up, north } = surfaceBasis(unit(position))
    return { position, rotation: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(east, up, north.negate())) }
  }, [world, seed])

  // The material station: its frame on the ground, and the model with its posts reaching the real ground.
  const showStation = stationBuilt || building
  const station = useMemo(() => {
    const depot = store.getState().depot
    if (!showStation || !depot) return null
    const frame = depotFrame(world, depot)
    const up = new Vector3(...frame.up), across = new Vector3(...frame.across)
    // A right-handed frame: the model's x is the rail (its direction does not matter), y up, z the passengers' side.
    const x = new Vector3(...frame.along).negate()
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, up, across))
    const groundY = (px: number, pz: number) => {
      const point = onStationGround(world, frame, -px * stationScale, pz * stationScale)
      const lift = (point[0] - frame.origin[0]) * frame.up[0] + (point[1] - frame.origin[1]) * frame.up[1] + (point[2] - frame.origin[2]) * frame.up[2]
      return lift / stationScale
    }
    const kit = createResidentKit(clayEnvironment(gl))
    const home = registryFor(store).homeSeed
    const model = createStationModel(kit, planetConfig(seed).surface, groundY, planetName(seed, home))
    return { position: frame.origin as Vec3, rotation, model }
  }, [showStation, world, seed, gl, store])
  useEffect(() => () => station?.model.dispose(), [station])

  if (station) {
    return <group position={station.position} quaternion={station.rotation}>
      <group ref={rising}><primitive object={station.model.object} /></group>
      <group ref={docked} position={[0, stationDeck, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.3} visible={false}>
        <TrainModel passenger />
      </group>
    </group>
  }
  if (!purchased) return null
  return <group position={plain.position} quaternion={plain.rotation}>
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
