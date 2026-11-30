import { MusicLifecycle } from './audio/useMusic'
import { createRoot } from 'react-dom/client'
import { useFrame } from '@react-three/fiber'
import { Vector3, PerspectiveCamera } from 'three'
import { App } from './ArrivalPerfApp'
import { createRunStore } from './state/runState'
import './style.css'
const store = createRunStore('1380')
const frames: unknown[] = []
let lastPhase = ''
let remaining = 0
const point = new Vector3()
export function ArrivalTrace() {
  useFrame(({ camera, gl, size }, delta) => {
    const phase = document.querySelector('main')?.getAttribute('data-intro') ?? 'guide'
    if (phase !== lastPhase) remaining = 4
    if (remaining > 0) {
      const rect = gl.domElement.getBoundingClientRect()
      point.set(0, 0, 0).project(camera)
      frames.push({ phase, ms: Math.round(delta * 1000), size: [size.width, size.height], rect: [rect.x, rect.y, rect.width, rect.height], center: [rect.x + (point.x + 1) * rect.width / 2, rect.y + (1 - point.y) * rect.height / 2], fov: camera instanceof PerspectiveCamera ? camera.fov : 0 })
      document.getElementById('arrival-report')!.textContent = JSON.stringify(frames, null, 1)
      remaining--
    }
    lastPhase = phase
  })
  return null
}
createRoot(document.getElementById('root')!).render(<><MusicLifecycle /><App useRunStore={store} debug={false} intro /></>)
setTimeout(() => {
  const button = [...document.querySelectorAll('button')].find(button => button.textContent?.includes('Take a look around'))
  button?.click()
}, 5000)
