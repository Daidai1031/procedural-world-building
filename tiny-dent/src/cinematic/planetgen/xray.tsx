import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, CanvasTexture, MeshBasicMaterial, SRGBColorSpace, type Material, type Mesh, type Object3D } from 'three'
import type { PlanetWorld } from '../../world/planet'
import type { ResourceCluster } from '../../world/resourceClusters'
import { VOXEL_WORLD_SIZE } from '../../world/voxels/voxelMath.js'

// D-121 X-ray, shared by B01 (Resources) and B02 (the Miner): the solid ground fades out and the same mesh is drawn as
// an ink wireframe, so the deposits inside show at their real positions, each glowing with a soft halo around it.
const shellColor = '#6f6e66'

/** A soft round glow, drawn once: a radial fade from the deposit colour to clear. */
export function haloTexture() {
  const size = 128, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(255, 240, 175, 1)')
  gradient.addColorStop(0.18, 'rgba(246, 196, 72, 0.75)')
  gradient.addColorStop(0.45, 'rgba(240, 185, 58, 0.28)')
  gradient.addColorStop(0.75, 'rgba(240, 185, 58, 0.08)')
  gradient.addColorStop(1, 'rgba(240, 185, 58, 0)')
  g.fillStyle = gradient
  g.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** The planet's own chunk meshes, as wire. `revision` changes when the ground is remeshed. */
export function Shell({ world, opacity, revision = 0 }: { world: PlanetWorld; opacity: number; revision?: number }) {
  const material = useMemo(() => new MeshBasicMaterial({ color: shellColor, wireframe: true, transparent: true, depthWrite: false }), [])
  useEffect(() => () => material.dispose(), [material])
  const geometries = useMemo(() => opacity <= 0.01 ? [] : world.chunks.filter(({ mesh }) => mesh.positions.length > 0).map(({ key, mesh }) => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3))
    return { key, geometry }
  }), [world, revision, opacity <= 0.01]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometries.forEach(g => g.geometry.dispose()), [geometries])
  material.opacity = 0.16 * opacity
  return <group position={[0, -VOXEL_WORLD_SIZE / 2, 0]} visible={opacity > 0.01}>
    {geometries.map(g => <mesh key={g.key} geometry={g.geometry} material={material} raycast={() => null} />)}
  </group>
}

/**
 * A deposit: a bright core, and a halo facing the camera that breathes slowly. Both are drawn over the wire (no depth
 * test), so the light reads as coming out through the shell.
 */
export function Deposit({ cluster, amount, halo, t, color = '#ffd25c' }: { cluster: ResourceCluster; amount: number; halo: CanvasTexture; t: number; color?: string }) {
  let phase = 0
  for (const c of cluster.id) phase = (phase * 31 + c.charCodeAt(0)) % 997
  const breathe = 1 + 0.12 * Math.sin(t * 2.2 + phase)
  return <group position={cluster.position} visible={amount > 0.02}>
    <sprite scale={cluster.radius * 8 * breathe} renderOrder={3}>
      <spriteMaterial map={halo} transparent opacity={amount} depthWrite={false} depthTest={false} />
    </sprite>
    <mesh scale={cluster.radius * 0.8} renderOrder={4}>
      <sphereGeometry args={[1, 20, 14]} />
      <meshBasicMaterial color={color} transparent opacity={amount} depthWrite={false} depthTest={false} />
    </mesh>
  </group>
}

/** Fades the planet's ground meshes under `root` to `solid` (1 opaque); fully clear, they stop writing depth. */
export function fadeGround(root: Object3D, solid: number) {
  root.traverse(object => {
    const mesh = object as Mesh
    if (!mesh.isMesh || !mesh.userData.arrivalGround) return
    mesh.visible = solid > 0.01
    const material = mesh.material as Material
    const see = solid < 0.999
    if (material.transparent !== see) { material.transparent = see; material.needsUpdate = true }
    material.opacity = solid
    material.depthWrite = !see
  })
}
