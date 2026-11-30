import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import { planetConfig } from '../world/planet'
import type { Vec3 } from '../systems/geometry'
import { depotWarehouseFrame, onStationGround, smoothGround, warehouseDisplay, warehouseSizeOf } from '../systems/depot'
import { tuning } from '../config/tuning'
import { createResidentKit } from '../render/models/residents'
import { clayEnvironment } from '../render/models/clayResidents'
import { createWarehouseModel, warehouseScale } from '../render/models/warehouse'

// D-118: the warehouse of docs/warehouse.html behind the station's cargo side: the small one until it is expanded,
// then the large one. Placed as SpaceportView places the station, but in its own frame (systems/depot.ts): the model's
// +z toward the station (across), its x along -along (so it is not mirrored), y up from its own ground. While the Rigger builds it, it rises out of the ground.
export function WarehouseView({ world, store }: { world: PlanetWorld; store: ReturnType<typeof createRunStore> }) {
  const seed = store(state => state.seed)
  const built = store(state => !!state.depot?.warehouseBuilt)
  // Shown from the Rigger's first tick on it: by then its pad has been levelled, so the model meets the levelled ground.
  const building = store(state => !!state.depot && state.depot.stationBuilt && !state.depot.warehouseBuilt && state.depot.progress > 0 && state.riggers.some(r => r.job === 'warehouse'))
  const size = store(state => state.depot ? warehouseSizeOf(state.depot) : 'small')
  const rising = useRef<Group>(null)
  const { gl } = useThree()

  useFrame(() => {
    if (!rising.current) return
    const depot = store.getState().depot
    const share = depot?.warehouseBuilt ? 1 : Math.min(1, (depot?.progress ?? 0) / tuning.depot.buildTicks)
    rising.current.scale.set(1, Math.max(0.02, share), 1)
  })

  const show = built || building
  const placed = useMemo(() => {
    const depot = store.getState().depot
    if (!show || !depot) return null
    // Its own frame: the tilt of the ground it stands on (levelled by the Rigger), x still along the rail.
    const frame = depotWarehouseFrame(world, depot)
    const up = new Vector3(...frame.up), across = new Vector3(...frame.across)
    const x = new Vector3(...frame.along).negate()
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, up, across))
    // The ground at a model point, in model units above (or below) the ground under the warehouse's middle.
    const groundY = (mx: number, mz: number) => {
      const point = onStationGround(smoothGround(world), frame, -mx * warehouseScale, mz * warehouseScale)
      const d = [point[0] - frame.origin[0], point[1] - frame.origin[1], point[2] - frame.origin[2]]
      return (d[0] * frame.up[0] + d[1] * frame.up[1] + d[2] * frame.up[2]) / warehouseScale
    }
    const kit = createResidentKit(clayEnvironment(gl))
    const model = createWarehouseModel(kit, size, planetConfig(seed).surface, groundY)
    return { position: frame.origin as Vec3, rotation, model, kit }
  }, [show, size, world, seed, gl, store])
  useEffect(() => () => { placed?.model.dispose(); placed?.kit.dispose() }, [placed])
  // What it holds, as docs/warehouse.html shows it: lamps and crates (small), the heap in the sight glass (large), bales.
  useEffect(() => {
    if (!placed) return
    let last = ''
    const show = () => {
      const { ore01, materialSlots } = warehouseDisplay(store.getState())
      const key = `${ore01}:${materialSlots}`
      if (key !== last) { last = key; placed.model.setStock(ore01, materialSlots) }
    }
    show()
    return store.subscribe(show)
  }, [placed, store])

  if (!placed) return null
  return <group position={placed.position} quaternion={placed.rotation}>
    <group ref={rising}><primitive object={placed.model.object} /></group>
  </group>
}
