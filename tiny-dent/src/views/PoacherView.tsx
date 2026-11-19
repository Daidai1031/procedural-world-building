import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Matrix4, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import type { Vec3 } from '../systems/geometry'

// D-113: the Star Poacher and the prison cart. Placeholder shapes (a hooded figure with a sack; a barred box on wheels):
// the real look is a later task. Both follow the simulation state and do nothing of their own.
type Store = ReturnType<typeof createRunStore>

const up = new Vector3(), fwd = new Vector3(), right = new Vector3(), last = new Map<Group, Vector3>(), basis = new Matrix4(), delta = new Vector3()

// Stand on the ground, upright, facing where the thing last moved.
function place(group: Group, position: Vec3, lift = 0) {
  up.set(...position).normalize()
  const before = last.get(group) ?? new Vector3(...position)
  delta.set(position[0] - before.x, position[1] - before.y, position[2] - before.z)
  delta.addScaledVector(up, -delta.dot(up))
  if (delta.lengthSq() > 1e-9) fwd.copy(delta).normalize()
  else if (group.userData.fwd) fwd.copy(group.userData.fwd as Vector3)
  else fwd.set(0, 0, 1).addScaledVector(up, -up.z).normalize()
  group.userData.fwd = fwd.clone()
  right.crossVectors(up, fwd).normalize()
  basis.makeBasis(right, up, fwd)
  group.quaternion.setFromRotationMatrix(basis)
  group.position.set(position[0] + up.x * lift, position[1] + up.y * lift, position[2] + up.z * lift)
  last.set(group, new Vector3(...position))
}

export function PoacherView({ store }: { store: Store }) {
  const figure = useRef<Group>(null), cart = useRef<Group>(null), lean = useRef<Group>(null)
  useFrame(({ clock }) => {
    const state = store.getState()
    const body = state.poachers?.[0], wagon = state.carts?.[0]
    if (figure.current) {
      figure.current.visible = !!body && !body.aboard
      if (body && !body.aboard) {
        const walking = body.phase === 'walking' || body.phase === 'leaving' || (body.phase === 'seized' && !!body.meet)
        place(figure.current, body.position, walking ? Math.abs(Math.sin(clock.elapsedTime * 9)) * 0.012 : 0)
        if (lean.current) lean.current.rotation.x = body.phase === 'digging' ? 0.7 : 0
      }
    }
    if (cart.current) {
      cart.current.visible = !!wagon
      if (wagon) place(cart.current, wagon.position)
    }
  })
  return <>
    <group ref={figure} visible={false}>
      <group ref={lean}>
        <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.035, 0.065, 0.18, 10]} /><meshStandardMaterial color="#4a6d6b" roughness={0.9} /></mesh>
        <mesh position={[0, 0.21, 0]}><sphereGeometry args={[0.048, 12, 10]} /><meshStandardMaterial color="#d9c7a3" roughness={0.8} /></mesh>
        <mesh position={[0, 0.235, -0.008]}><coneGeometry args={[0.058, 0.07, 10]} /><meshStandardMaterial color="#3b5755" roughness={0.9} /></mesh>
        <mesh position={[0, 0.11, -0.075]}><boxGeometry args={[0.09, 0.1, 0.06]} /><meshStandardMaterial color="#8a6a3b" roughness={0.95} /></mesh>
      </group>
    </group>
    <group ref={cart} visible={false}>
      <mesh position={[0, 0.07, 0]}><boxGeometry args={[0.15, 0.07, 0.24]} /><meshStandardMaterial color="#6e7b86" roughness={0.8} /></mesh>
      <mesh position={[0, 0.125, 0]}><boxGeometry args={[0.15, 0.045, 0.24]} /><meshStandardMaterial color="#e08a3c" roughness={0.7} wireframe /></mesh>
      {[-1, 1].flatMap(x => [-1, 1].map(z => <mesh key={`${x}${z}`} position={[x * 0.085, 0.03, z * 0.08]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.025, 10]} /><meshStandardMaterial color="#2c2f33" roughness={0.9} />
      </mesh>))}
    </group>
  </>
}
