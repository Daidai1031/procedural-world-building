import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, Vector3, type PerspectiveCamera, type Texture } from 'three'
import { smoothstep, type Shot } from './model'
import { useCinematic } from './state'
import { titleShardMotion, titleShards } from './titleShatter'

function stoneGeometry(seed: number) {
  const geometry = new IcosahedronGeometry(1, 1)
  const positions = geometry.getAttribute('position')
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const radius = 0.88 + Math.sin(x * 17 + y * 31 + z * 13 + seed * 70) * 0.13
    positions.setXYZ(i, x * radius, y * radius, z * radius * (0.85 + seed * 0.6))
  }
  geometry.computeVertexNormals()
  const colors: number[] = [], light = new Vector3(-0.5, 0.8, 1).normalize()
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i); b.fromBufferAttribute(positions, i + 1); c.fromBufferAttribute(positions, i + 2)
    const normal = b.sub(a).cross(c.sub(a)).normalize()
    const shade = 0.48 + Math.max(0, normal.dot(light)) * 0.52
    for (let k = 0; k < 3; k++) colors.push(shade, shade * 0.97, shade * 0.89)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

export function TitleFragments({ live, camera, texture }: { live: { current: Shot }; camera: PerspectiveCamera; texture: Texture }) {
  const group = useRef<Group>(null)
  const sampled = useRef(false)
  const shards = useMemo(() => titleShards().map(shard => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(shard.points.flatMap(p => [p[0] - shard.center[0], p[1] - shard.center[1], 0]), 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(shard.points.flatMap(p => [p[0] + 0.5, p[1] * 4 + 0.5]), 2))
    geometry.setAttribute('color', new Float32BufferAttribute([1, 1, 1, 0.62, 0.65, 0.61, 0.88, 0.85, 0.77], 3))
    const material = new MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: DoubleSide, vertexColors: true })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 1001
    const stone = new Mesh(stoneGeometry(shard.seed), new MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false }))
    stone.frustumCulled = false
    stone.renderOrder = 1002
    return { ...shard, mesh, stone, ink: false, radius: 0, origin: [...shard.center] }
  }), [texture])
  useEffect(() => () => { for (const { mesh, stone } of shards) {
    mesh.geometry.dispose(); mesh.material.dispose(); stone.geometry.dispose(); stone.material.dispose()
  } }, [shards])
  useFrame(() => {
    if (!group.current) return
    const title = live.current.script.title, shatter = title?.shatter
    const elapsed = useCinematic.getState().t - (title?.at ?? 0)
    group.current.visible = !!shatter && elapsed >= shatter.at && elapsed < shatter.at + shatter.seconds
    if (!group.current.visible) sampled.current = false
    if (!shatter || !group.current.visible) return
    if (!sampled.current) {
      const canvas = texture.image as HTMLCanvasElement
      const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
      let inkCount = 0
      for (const shard of shards) {
        let count = 0, x = 0, y = 0, red = 0, green = 0, blue = 0
        const [a, b, c] = shard.points
        for (let i = 0; i < 10; i++) for (let j = 0; j < 10 - i; j++) {
          const u = (i + 0.3) / 10, v = (j + 0.3) / 10
          const px = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v
          const py = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v
          const index = (Math.min(canvas.height - 1, Math.max(0, Math.floor((0.5 - py * 4) * canvas.height))) * canvas.width
            + Math.min(canvas.width - 1, Math.max(0, Math.floor((px + 0.5) * canvas.width)))) * 4
          if (pixels[index + 3] < 128) continue
          count++; x += px; y += py; red += pixels[index]; green += pixels[index + 1]; blue += pixels[index + 2]
        }
        shard.ink = count > 0
        if (!count) continue
        inkCount++
        shard.origin = [x / count, y / count]
        const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
        shard.radius = Math.sqrt(area * count / 55) * (0.6 + shard.seed * 0.55)
        shard.stone.material.color.setRGB(Math.min(0.65, red / count / 255 + 0.12), Math.min(0.65, green / count / 255 + 0.12), Math.min(0.65, blue / count / 255 + 0.12))
      }
      sampled.current = inkCount > 0
    }
    const progress = (elapsed - shatter.at) / shatter.seconds
    const width = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 0.8
    group.current.quaternion.copy(camera.quaternion)
    group.current.position.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
    group.current.scale.setScalar(width)
    for (const shard of shards) {
      const pose = titleShardMotion(shard, progress)
      const solid = smoothstep(progress / 0.13)
      shard.mesh.visible = progress < 0.13
      shard.mesh.position.set(shard.center[0] + pose.x, shard.center[1] + pose.y, pose.z)
      shard.mesh.rotation.set(pose.spin * 0.6, pose.spin * 0.8, pose.spin)
      shard.mesh.scale.setScalar(pose.scale)
      shard.mesh.material.opacity = 1 - solid
      shard.stone.visible = shard.ink && solid > 0
      shard.stone.position.set(shard.origin[0] + pose.x, shard.origin[1] + pose.y, pose.z)
      shard.stone.rotation.set(pose.spin * 0.6, pose.spin * 0.8, pose.spin)
      shard.stone.scale.setScalar(shard.radius * pose.scale * solid)
      shard.stone.material.opacity = pose.opacity * solid
    }
  })
  return <group ref={group} visible={false}>{shards.map((shard, i) => <group key={i}>
    <primitive object={shard.mesh} /><primitive object={shard.stone} />
  </group>)}</group>
}
