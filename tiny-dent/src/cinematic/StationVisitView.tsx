import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import { createTrainModel } from '../render/models/train'
import { createResidentKit, createResidentModel } from '../render/models/residents'
import { clayEnvironment } from '../render/models/clayResidents'
import { stationDeck } from '../render/models/station'
import { depotFrame } from '../systems/depot'
import { hashSeed, type PlanetWorld } from '../world/planet'
import type { createRunStore } from '../state/runState'
import type { Shot } from './model'
import { stationPassengerAt, stationPassengers, stationVisitAt, trainScale } from './stationVisit'
import { useCinematic } from './state'

/** A directed station visit filmed on the episode's built station, using the game's train and resident assets. */
export function StationVisitView({ world, store, live }: { world: PlanetWorld; store: ReturnType<typeof createRunStore>; live: { current: Shot } }) {
  const group = useRef<Group>(null)
  const { gl } = useThree()
  const cast = useMemo(() => {
    const kit = createResidentKit(clayEnvironment(gl))
    return { kit, train: createTrainModel(true, { openingDoors: true }),
      passengers: stationPassengers.map(p => createResidentModel(p.kind, hashSeed(`station-visit:${p.id}`), kit)) }
  }, [gl])
  useEffect(() => () => { cast.train.dispose(); cast.passengers.forEach(model => model.dispose()); cast.kit.dispose() }, [cast])
  useFrame((_, delta) => {
    if (!group.current) return
    const depot = store.getState().depot
    group.current.visible = !!live.current.script.stationVisit && !!depot?.stationBuilt
    if (!group.current.visible || !depot) return
    const frame = depotFrame(world, depot), { t } = useCinematic.getState()
    group.current.position.set(...frame.origin)
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
      new Vector3(...frame.along).negate(), new Vector3(...frame.up), new Vector3(...frame.across)))
    group.current.quaternion.copy(rotation)
    const train = stationVisitAt(t)
    cast.train.object.position.set(train.along, stationDeck, 0)
    cast.train.object.rotation.set(0, Math.PI / 2, 0)
    cast.train.object.scale.setScalar(trainScale)
    cast.train.setDoors(train.doors)
    cast.train.setTravel(train.along / trainScale)
    cast.passengers.forEach((model, index) => {
      const passenger = stationPassengerAt(index, t), next = stationPassengerAt(index, t + 0.01)
      model.object.visible = passenger.visible
      model.object.position.set(...passenger.position)
      model.object.scale.setScalar(0.11)
      const dx = next.position[0] - passenger.position[0], dz = next.position[2] - passenger.position[2]
      model.object.rotation.set(0, passenger.walking ? Math.atan2(dx, dz) : stationPassengers[index].direction === 'on' ? Math.PI : 0, 0)
      model.update({ tuck: 0, shut: 0, peek: passenger.walking ? 0 : 1, shake: 0, walk: passenger.walking ? 1 : 0 }, t + index * 0.23, delta, 0.8)
    })
  })
  return <group ref={group} visible={false}>
    <primitive object={cast.train.object} />
    {cast.passengers.map((model, index) => <primitive key={stationPassengers[index].id} object={model.object} />)}
  </group>
}
