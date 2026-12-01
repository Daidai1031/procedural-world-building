import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { palette } from '../../config/palette'

// Local +Z is the nose. The same model runs on system rails and docks at the surface platform.
export function createTrainModel(passenger: boolean, options: { openingDoors?: boolean } = {}) {
  const object = new Group()
  const body = new MeshStandardMaterial({ color: palette.robot.body, roughness: 0.8 })
  const frame = new MeshStandardMaterial({ color: palette.robot.graphite, roughness: 0.75 })
  const accent = new MeshStandardMaterial({ color: palette.system.rail, roughness: 0.6 })
  const glass = new MeshStandardMaterial({ color: palette.light.sky, emissive: palette.system.residentGlow, emissiveIntensity: 0.25, roughness: 0.45 })
  const wheel = new CylinderGeometry(0.09, 0.09, 0.05, 8)
  const wheels: Mesh[] = []
  const doors: { object: Group; rest: number; direction: number }[] = []
  const box = (size: [number, number, number], at: [number, number, number], material: MeshStandardMaterial) => {
    const mesh = new Mesh(new BoxGeometry(...size), material)
    mesh.position.set(...at)
    object.add(mesh)
    return mesh
  }
  for (const z of [0.55, -0.25, -1.05]) {
    box([0.38, 0.08, 0.68], [0, 0.14, z], frame)
    for (const x of [-0.21, 0.21]) for (const offset of [-0.21, 0.21]) {
      const mesh = new Mesh(wheel, frame)
      mesh.rotation.z = Math.PI / 2
      mesh.position.set(x, 0.09, z + offset)
      object.add(mesh)
      wheels.push(mesh)
    }
  }
  box([0.34, 0.25, 0.48], [0, 0.3, 0.55], body)
  box([0.36, 0.05, 0.51], [0, 0.45, 0.55], frame)
  box([0.23, 0.1, 0.015], [0, 0.34, 0.798], glass)
  box([0.12, 0.07, 0.04], [0, 0.23, 0.83], accent)
  box([0.08, 0.12, 0.08], [0.1, 0.52, 0.65], frame)
  for (const z of [-0.25, -1.05]) {
    box([0.07, 0.04, 0.16], [0, 0.15, z + 0.4], frame)
    if (passenger && options.openingDoors) {
      box([0.35, 0.04, 0.65], [0, 0.2, z], body)
      for (const end of [-1, 1]) box([0.35, 0.28, 0.025], [0, 0.34, z + end * 0.31], body)
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) box([0.025, 0.28, 0.16], [side * 0.175, 0.34, z + end * 0.245], body)
        for (const direction of [-1, 1]) {
          const panel = new Group(), rest = z + direction * 0.075
          panel.name = 'passenger-door'
          panel.position.set(side * 0.183, 0.34, rest)
          panel.add(new Mesh(new BoxGeometry(0.025, 0.27, 0.15), body))
          const window = new Mesh(new BoxGeometry(0.028, 0.1, 0.095), glass)
          window.position.y = 0.025; panel.add(window)
          object.add(panel); doors.push({ object: panel, rest, direction })
        }
      }
    } else box([0.35, passenger ? 0.3 : 0.22, 0.65], [0, passenger ? 0.33 : 0.29, z], body)
    box([0.39, 0.045, 0.7], [0, passenger ? 0.5 : 0.42, z], frame)
    if (passenger) {
      const side = options.openingDoors ? 0.191 : 0.181
      for (const x of [-side, side]) for (const offset of options.openingDoors ? [-0.235, 0.235] : [-0.21, 0, 0.21]) box([0.012, 0.12, options.openingDoors ? 0.1 : 0.13], [x, 0.36, z + offset], glass)
    } else {
      for (const offset of [-0.2, 0.2]) box([0.37, 0.24, 0.025], [0, 0.3, z + offset], accent)
    }
  }
  object.traverse(child => { child.raycast = () => {} })
  return {
    object,
    setDoors(open: number) { for (const door of doors) door.object.position.z = door.rest + door.direction * 0.16 * Math.max(0, Math.min(1, open)) },
    setTravel(distance: number) { for (const wheel of wheels) { wheel.rotation.set(0, 0, Math.PI / 2); wheel.rotateY(distance / 0.09) } },
    dispose() {
      const geometries = new Set<BoxGeometry | CylinderGeometry>([wheel])
      object.traverse(child => { if (child instanceof Mesh) geometries.add(child.geometry) })
      geometries.forEach(geometry => geometry.dispose())
      for (const material of [body, frame, accent, glass]) material.dispose()
      object.removeFromParent()
    },
  }
}
