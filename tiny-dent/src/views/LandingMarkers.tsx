import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, DataTexture, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, Quaternion, RGBAFormat, Sprite, Vector3, type Group } from 'three'
import { palette } from '../config/palette'
import type { LandingSite } from '../systems/exploration'

function glowTexture() {
  const size = 64, data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const radius = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1)
    const at = (y * size + x) * 4
    data[at] = data[at + 1] = data[at + 2] = 255
    data[at + 3] = Math.round(255 * Math.exp(-radius * radius * 6) * Math.max(0, 1 - radius))
  }
  const texture = new DataTexture(data, size, size, RGBAFormat)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

function LandingPoint({ site, index, glow, motion, onLand }: {
  site: LandingSite; index: number; glow: DataTexture; motion: MutableRefObject<boolean>; onLand: (site: LandingSite) => void
}) {
  const root = useRef<Group>(null)
  const core = useRef<Sprite>(null)
  const halo = useRef<Sprite>(null)
  const ripple = useRef<Mesh>(null)
  const ring = useRef<MeshBasicMaterial>(null)
  const hovered = useRef(false)
  const clock = useRef(index * 0.57)
  const gl = useThree(state => state.gl)
  const frame = useMemo(() => {
    const normal = new Vector3(...site.direction).normalize()
    return { normal, position: new Vector3(...site.position), toCamera: new Vector3(), turn: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal) }
  }, [site])
  useEffect(() => () => { if (hovered.current && gl.domElement.style.cursor === 'pointer') gl.domElement.style.cursor = '' }, [gl])
  useFrame(({ camera }, delta) => {
    if (!root.current || !core.current || !halo.current || !ripple.current || !ring.current) return
    // A teleport destination belongs to the visible hemisphere, even on transparent ice.
    root.current.visible = frame.toCamera.subVectors(camera.position, frame.position).dot(frame.normal) > 0
    if (!root.current.visible && hovered.current) {
      hovered.current = false
      if (gl.domElement.style.cursor === 'pointer') gl.domElement.style.cursor = ''
    }
    if (motion.current) clock.current += Math.min(delta, 0.05)
    const breath = motion.current ? 0.5 + 0.5 * Math.sin(clock.current * Math.PI * 2 / 3.2) : 0.5
    const cycle = motion.current ? (clock.current / 3.2) % 1 : 0.35
    const emphasis = hovered.current ? 1.2 : 1
    core.current.material.opacity = Math.min(1, (0.75 + breath * 0.2) * emphasis)
    halo.current.material.opacity = (0.28 + breath * 0.14) * emphasis
    halo.current.scale.setScalar((0.32 + breath * 0.025) * emphasis)
    ring.current.opacity = (0.38 + breath * 0.12) * emphasis
    ripple.current.scale.setScalar(0.82 + cycle * 0.65)
    ;(ripple.current.material as MeshBasicMaterial).opacity = Math.sin(cycle * Math.PI) * 0.24 * emphasis
  })
  return <group ref={root} position={site.position} quaternion={frame.turn}
    onPointerOver={event => { if (!root.current?.visible || event.buttons === 2) return; event.stopPropagation(); hovered.current = true; gl.domElement.style.cursor = 'pointer' }}
    onPointerOut={() => { hovered.current = false; if (gl.domElement.style.cursor === 'pointer') gl.domElement.style.cursor = '' }}
    onPointerDown={event => { if (root.current?.visible && event.button === 0) event.stopPropagation() }}
    onClick={event => {
      if (!root.current?.visible || event.button !== 0 || event.delta >= 5) return
      event.stopPropagation()
      onLand(site)
    }}>
    <mesh position={[0, 0, 0.045]}>
      <sphereGeometry args={[0.15, 12, 8]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
    <sprite ref={halo} position={[0, 0, 0.055]} scale={0.34} raycast={() => {}}>
      <spriteMaterial map={glow} color={palette.landing.halo} transparent opacity={0.35} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
    <sprite ref={core} position={[0, 0, 0.055]} scale={0.12} raycast={() => {}}>
      <spriteMaterial map={glow} color={palette.landing.core} transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
    <mesh raycast={() => {}}>
      <ringGeometry args={[0.09, 0.096, 48]} />
      <meshBasicMaterial ref={ring} color={palette.landing.halo} transparent opacity={0.45} side={DoubleSide} depthWrite={false} toneMapped={false} />
    </mesh>
    <mesh ref={ripple} position={[0, 0, 0.005]} raycast={() => {}}>
      <ringGeometry args={[0.12, 0.123, 48]} />
      <meshBasicMaterial color={palette.landing.halo} transparent opacity={0.2} side={DoubleSide} depthWrite={false} toneMapped={false} />
    </mesh>
  </group>
}

export function LandingMarkers({ sites, onLand }: { sites: LandingSite[]; onLand: (site: LandingSite) => void }) {
  const glow = useMemo(glowTexture, [])
  const motion = useRef(false)
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { motion.current = !preference.matches }
    sync()
    preference.addEventListener('change', sync)
    return () => { preference.removeEventListener('change', sync); glow.dispose() }
  }, [glow])
  return <group>{sites.filter(site => site.available).map((site, index) => <LandingPoint key={site.id} site={site} index={index} glow={glow} motion={motion} onLand={onLand} />)}</group>
}
