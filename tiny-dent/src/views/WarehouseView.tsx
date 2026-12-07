import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import type { PlanetWorld } from '../world/planet'
import { planetConfig } from '../world/planet'
import type { Vec3 } from '../systems/geometry'
import { depotWarehouseFrame, onStationGround, smoothGround, warehouseCapacity, warehouseDisplay, warehouseGoods, warehouseHover, warehouseSizeOf, type WarehouseSize } from '../systems/depot'
import { distance } from '../systems/geometry'
import { warehouseOreTake, warehouseTarget } from '../systems/poacher'
import { tuning } from '../config/tuning'
import { createResidentKit } from '../render/models/residents'
import { clayEnvironment } from '../render/models/clayResidents'
import { createWarehouseExpansion, createWarehouseModel, expansionPhases, warehouseScale, type WarehouseModel } from '../render/models/warehouse'

// D-118: the warehouse of docs/boards/warehouse.html behind the station's cargo side: the small one until it is expanded,
// then the large one. Placed as SpaceportView places the station, but in its own frame (systems/depot.ts): the model's
// +z toward the station (across), its x along -along (so it is not mirrored), y up from its own ground. While the
// Rigger builds it, it rises out of the ground; while a Rigger expands it, the page's SEQ.expand plays on the
// expansion's progress: the small one folds down into its pad while the large one rises out of the same ground.
const approach = 0.6, leave = 2.0
/** D-118: docs/boards/warehouse.html's freight takes 4.5 seconds. */
const freightSeconds = 4.5

export function WarehouseView({ world, store }: { world: PlanetWorld; store: ReturnType<typeof createRunStore> }) {
  const seed = store(state => state.seed)
  const built = store(state => !!state.depot?.warehouseBuilt)
  // Shown from the Rigger's first tick on it: by then its pad has been levelled, so the model meets the levelled ground.
  const building = store(state => !!state.depot && state.depot.stationBuilt && !state.depot.warehouseBuilt && state.depot.progress > 0 && state.riggers.some(r => r.job === 'warehouse'))
  const size = store(state => state.depot ? warehouseSizeOf(state.depot) : 'small')
  // An expansion under way: the Rigger is over the warehouse and working.
  const expanding = store(state => !!state.depot?.expandPending && state.depot.progress > 0)
  const rising = useRef<Group>(null)
  const { gl } = useThree()
  const surface = planetConfig(seed).surface

  const show = built || building
  const site = useMemo(() => {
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
    return { position: frame.origin as Vec3, rotation, groundY, kit: createResidentKit(clayEnvironment(gl)) }
  }, [show, world, gl, store])
  useEffect(() => () => site?.kit.dispose(), [site])

  const model = useMemo(() => site ? createWarehouseModel(site.kit, size, surface, site.groundY) : null, [site, size, surface])
  useEffect(() => () => model?.dispose(), [model])
  // The large one rising and the scaffold, only while an expansion is under way.
  const expansion = useMemo(() => site && expanding && size === 'small'
    ? { large: createWarehouseModel(site.kit, 'large', surface, site.groundY), works: createWarehouseExpansion(site.kit, surface) } : null,
  [site, expanding, size, surface])
  useEffect(() => () => { expansion?.large.dispose(); expansion?.works.dispose() }, [expansion])

  // D-118: the company's freight sells the ore at once (D-114); the warehouse then shows it going, from what it held,
  // for the page's 4.5 seconds, and only afterwards shows itself empty. Not while an expansion plays.
  const freight = useRef<{ at: number; ore: number } | null>(null)
  const seenPickup = useRef<number | null>(null)
  useEffect(() => {
    seenPickup.current = store.getState().depot?.lastPickup ?? null
    return store.subscribe(state => {
      const depot = state.depot
      if (!depot) { seenPickup.current = null; return }
      const called = seenPickup.current !== null && depot.lastPickup !== seenPickup.current
      if (called && depot.warehouseBuilt && (depot.freightLoad ?? 0) > 0 && !depot.expandPending) freight.current = { at: -1, ore: depot.freightLoad! }
      seenPickup.current = depot.lastPickup
    })
  }, [store])

  // What it holds, as docs/boards/warehouse.html shows it: lamps and crates (small), the heap in the sight glass (large), bales.
  // Both stand during an expansion, each showing the same goods against its own capacity.
  useEffect(() => {
    const shown: [WarehouseModel, WarehouseSize][] = []
    if (model) shown.push([model, size])
    if (expansion) shown.push([expansion.large, 'large'])
    if (!shown.length) return
    let last = ''
    const update = () => {
      if (freight.current) return
      let state = store.getState()
      // D-118: at the small one, what he takes is gone from 47% of his steal, when he has it in his arms (the page's
      // steal.run); the stock itself changes when the steal ends (D-114).
      const thief = state.poachers?.find(p => p.targetId === warehouseTarget && p.phase === 'stealing' && !p.seizedBy)
      if (thief && size === 'small' && thief.phaseTicks / tuning.poacher.warehouse.stealTicks > 0.47) {
        state = { ...state, economy: { ...state.economy, mineralStock: state.economy.mineralStock - warehouseOreTake(state, thief) } }
      }
      const views = shown.map(([, s]) => warehouseDisplay(state, s))
      const key = JSON.stringify(views)
      if (key !== last) { last = key; shown.forEach(([m], i) => m.setStock(views[i].ore01, views[i].materialSlots)) }
    }
    update()
    return store.subscribe(update)
  }, [model, expansion, size, store])

  // D-118: a Miner unloading, as docs/boards/warehouse.html's SEQ.unload: the intake curve runs 0 to 0.4 over the last
  // `approach` world units of its flight, 0.4 to 1 while it unloads (the three lumps fall from 25% to 75%), and 1 to 2
  // over the `leave` seconds after.
  const leftAt = useRef(-Infinity)
  const wasUnloading = useRef(false)
  useFrame(({ clock }, dt) => {
    const state = store.getState()
    if (model && state.depot) {
      const hover = warehouseHover(world, state.depot)
      let k = 0, f = 0, unloading = false
      for (const robot of state.robots) {
        if (robot.phase === 'unloading') {
          const t = Math.min(1, robot.phaseTicks / tuning.depot.unloadTicks)
          unloading = true; k = Math.max(k, 0.4 + 0.6 * t); f = Math.max(f, Math.max(0, Math.min(1, (t - 0.25) / 0.5)))
        } else if (robot.phase === 'hauling') {
          const d = distance(robot.position, hover)
          if (d < approach) k = Math.max(k, 0.4 * (1 - d / approach))
        }
      }
      if (wasUnloading.current && !unloading) leftAt.current = clock.elapsedTime
      wasUnloading.current = unloading
      const since = clock.elapsedTime - leftAt.current
      if (!unloading && since < leave) k = Math.max(k, 1 + since / leave)
      model.intake(k, clock.elapsedTime)
      model.drops(f)
      // D-118: the Star Poacher's steal, on his steal's progress: the flap, or the lever, gate and what rolls out.
      const thief = state.poachers?.find(p => p.targetId === warehouseTarget && p.phase === 'stealing' && !p.seizedBy)
      const s = thief ? Math.min(1, thief.phaseTicks / tuning.poacher.warehouse.stealTicks) : 0
      model.steal(s, warehouseGoods(state).ore > 0 ? 'ore' : 'material')
    }
    // The page's expansion: the shed sinks 12% to 45%, the silo rises 40% to 92% (only along y), scaffold and dust.
    if (model && expansion && state.depot) {
      const k = Math.min(1, state.depot.progress / tuning.depot.expandTicks)
      const { sink, rise } = expansionPhases(k)
      model.object.scale.y = Math.max(0.001, 1 - sink); model.object.visible = sink < 1
      expansion.large.object.scale.y = Math.max(0.001, rise)
      expansion.works.update(k, Math.min(dt, 0.05))
    } else if (model) { model.object.scale.y = 1; model.object.visible = true }
    // The freight: the shutter and the crates, or the gate and the belt, on the page's 4.5 seconds.
    const going = freight.current
    if (model && going && state.depot) {
      if (going.at < 0) going.at = clock.elapsedTime
      const k = Math.min(1, (clock.elapsedTime - going.at) / freightSeconds)
      model.freight(k, going.ore, warehouseCapacity(state.depot), warehouseDisplay(state).materialSlots)
      if (k >= 1) {
        freight.current = null
        const { ore01, materialSlots } = warehouseDisplay(store.getState())
        model.setStock(ore01, materialSlots)
      }
    }
    if (!rising.current) return
    const share = state.depot?.warehouseBuilt ? 1 : Math.min(1, (state.depot?.progress ?? 0) / tuning.depot.buildTicks)
    rising.current.scale.set(1, Math.max(0.02, share), 1)
  })

  if (!site || !model) return null
  return <group position={site.position} quaternion={site.rotation}>
    <group ref={rising}>
      <primitive object={model.object} />
      {expansion && <primitive object={expansion.large.object} />}
      {expansion && <primitive object={expansion.works.object} />}
    </group>
  </group>
}
