import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Color, Group, Line, LineBasicMaterial, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import { registryFor } from '../state/planets'
import type { SystemLayout } from '../systems/systemView'
import { shipmentPoint } from '../systems/logistics'
import { palette } from '../config/palette'
import { tuning } from '../config/tuning'
import { systemViewFrame } from '../state/systemView'
import { useRailLayers } from '../state/railLayers'
import { TrainModel } from './TrainModel'
import { planetConfig } from '../world/planet'
import { stampColor } from '../ui/kit/stamp'

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const lift = new Vector3(0, 0.5, 0)

// LOG-09: solid rail lines between joined planets and a small marker per train in transit. Drawn only in the system view.
export function RailRoutes({ layout, store }: { layout: SystemLayout; store: ReturnType<typeof createRunStore> }) {
  const logistics = registryFor(store).logistics
  const routes = logistics(state => state.routes)
  const shipments = logistics(state => state.shipments)
  const layers = useRailLayers()
  const lines = useMemo(() => routes.filter(route => route.status === 'open' && layout.positions[route.a] && layout.positions[route.b]).map(route => {
    const geometry = new BufferGeometry().setFromPoints([new Vector3(...layout.positions[route.a]).add(lift), new Vector3(...layout.positions[route.b]).add(lift)])
    // UI restyle 5.10: an open route is drawn in the stamp colour of the world at its far end.
    const far = route.a === store.getState().seed ? route.b : route.a
    const line = new Line(geometry, new LineBasicMaterial({ color: new Color(stampColor[planetConfig(far).surface] ?? palette.system.rail), transparent: true, opacity: 0 }))
    line.frustumCulled = false
    line.raycast = () => {}
    return { id: route.id, line }
  }), [routes, layout, store])
  useEffect(() => () => lines.forEach(({ line }) => { line.geometry.dispose(); (line.material as LineBasicMaterial).dispose() }), [lines])
  const trains = useRef(new Map<string, Group>())
  const point = useMemo(() => new Vector3(), [])
  const heading = useMemo(() => new Vector3(), [])
  const front = useMemo(() => new Vector3(0, 0, 1), [])
  const between = useRef({ tick: -1, elapsed: 0 })

  useFrame((_, delta) => {
    const fade = smoothstep(tuning.system.fade.marks[0], tuning.system.fade.marks[1], systemViewFrame.pull)
    for (const { line } of lines) { line.visible = layers.routes && fade > 0.001; (line.material as LineBasicMaterial).opacity = 0.9 * fade }
    const state = logistics.getState()
    if (between.current.tick !== state.tick) between.current = { tick: state.tick, elapsed: 0 }
    else between.current.elapsed = Math.min(1, between.current.elapsed + delta * tuning.residents.tickRate)
    const drawTick = state.tick + between.current.elapsed
    for (const shipment of state.shipments) {
      const mesh = trains.current.get(shipment.id)
      if (!mesh) continue
      const at = shipmentPoint(shipment, state.routes, layout.positions, drawTick)
      mesh.visible = layers.flow && fade > 0.001 && !!at
      if (at) {
        mesh.position.copy(point.set(...at).add(lift))
        mesh.scale.setScalar(0.45 * fade)
        const ahead = shipmentPoint(shipment, state.routes, layout.positions, drawTick + 0.1)
        if (ahead && heading.set(...ahead).sub(point.set(...at)).lengthSq() > 1e-12) mesh.quaternion.setFromUnitVectors(front, heading.normalize())
      }
    }
  })

  return <>
    {lines.map(({ id, line }) => <primitive key={id} object={line} />)}
    {shipments.filter(s => s.status === 'transit').map(s => <group key={s.id} ref={mesh => { if (mesh) trains.current.set(s.id, mesh); else trains.current.delete(s.id) }} visible={false}>
      <TrainModel passenger={s.passengers.length > 0} />
    </group>)}
  </>
}
