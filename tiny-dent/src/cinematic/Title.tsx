import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Mesh, type MeshBasicMaterial, type PerspectiveCamera } from 'three'
import { smoothstep, type Shot } from './model'
import { useCinematic } from './state'
import { drawWordmark } from './wordmark'
import { TitleFragments } from './TitleFragments'

/** Render in the WebGL canvas so preview, scrubbing and MP4 export share the same title frame. */
export function CinematicTitle({ live, camera }: { live: { current: Shot }; camera: PerspectiveCamera }) {
  const mesh = useRef<Mesh>(null), material = useRef<MeshBasicMaterial>(null)
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2048; canvas.height = 512
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return { canvas, texture }
  }, [])
  const label = useRef('')
  const fontReady = useRef(false)
  useEffect(() => {
    let active = true
    document.fonts.load('400 320px "Black Ops One"').then(() => { if (active) { fontReady.current = true; label.current = '' } })
    return () => { active = false }
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  useFrame(() => {
    if (!mesh.current || !material.current) return
    const title = live.current.script.title, { t } = useCinematic.getState()
    mesh.current.visible = !!title && fontReady.current && t >= title.at && t < title.at + title.seconds
    if (!title || !mesh.current.visible) return
    const elapsed = t - title.at
    if (label.current !== title.text || title.mark === 'tiny-dent') {
      const context = canvas.getContext('2d')!
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (title.mark === 'tiny-dent') drawWordmark(context, canvas.width, canvas.height, Math.min(elapsed, title.shatter?.at ?? Infinity))
      else {
        context.font = '400 320px "Black Ops One"'
        context.letterSpacing = '0px'
        context.textAlign = 'center'; context.textBaseline = 'middle'
        context.fillStyle = '#353732'
        context.fillText(title.text, canvas.width / 2, canvas.height / 2, canvas.width * 0.9)
      }
      label.current = title.text
      texture.needsUpdate = true
    }
    mesh.current.visible = !title.shatter || elapsed < title.shatter.at
    material.current.opacity = smoothstep(elapsed / title.fade) * (title.shatter ? 1 : smoothstep((title.at + title.seconds - t) / title.fade))
    mesh.current.quaternion.copy(camera.quaternion)
    mesh.current.position.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
    const width = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 0.8
    mesh.current.scale.set(width, width / 4, 1)
  })
  return <><mesh ref={mesh} visible={false} renderOrder={1000} frustumCulled={false}>
    <planeGeometry args={[1, 1]} />
    <meshBasicMaterial ref={material} map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh><TitleFragments live={live} camera={camera} texture={texture} /></>
}
