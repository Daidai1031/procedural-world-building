import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { createDrifter, type DrifterClip } from '../render/models/drifter'
import { useContractor } from '../state/contractor'

// A visitor stands at the edge of somebody else's world and thinks aloud. The planets stay the subject, so this is small.
const lines: { text: (owner: string) => string; clip: DrifterClip }[] = [
  { text: owner => `So this is ${owner}'s world. Hello!`, clip: 'wave' },
  { text: () => 'Their planets are really something…', clip: 'look' },
  { text: () => 'Let me see what they are up to down there.', clip: 'look' },
  { text: () => 'Oh, so that is where the robots dig.', clip: 'idle' },
  { text: () => 'I know what to do when I get home…', clip: 'kneel' },
  { text: () => 'Look, but do not touch. Nothing here is mine to change.', clip: 'idle' },
  { text: () => 'Maybe I should sit and watch for a while.', clip: 'sit' },
]
const LINE_SECONDS = 6.5

function Figure({ clip }: { clip: DrifterClip }) {
  const appearance = useContractor(state => state.appearance)
  const model = useMemo(() => createDrifter(appearance), [appearance])
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => { model.object.rotation.y = 0.35 }, [model])
  useEffect(() => { model.play(reduced.current ? 'idle' : clip, 0.8) }, [model, clip])
  useEffect(() => () => model.dispose(), [model])
  useFrame(({ camera }, delta) => {
    camera.position.set(0, 2.1, 9.5)
    camera.lookAt(0, 2, 0)
    if (!reduced.current) model.update(Math.min(delta, 0.05))
  })
  return <>
    <ambientLight intensity={0.8} />
    <hemisphereLight args={['#fff8e9', '#6a7d91', 1.6]} />
    <directionalLight position={[3, 5, 5]} intensity={2.4} />
    <primitive object={model.object} />
  </>
}

export function VisitorGuide({ owner }: { owner: string }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIndex(i => (i + 1) % lines.length), LINE_SECONDS * 1000)
    return () => window.clearInterval(timer)
  }, [])
  const line = lines[index]
  return <aside className="visitor-guide" aria-label="Your visitor">
    <p className="visitor-bubble" key={index} aria-live="polite">{line.text(owner)}</p>
    <Canvas className="visitor-figure" camera={{ position: [0, 2.1, 9.5], fov: 34 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
      <Figure clip={line.clip} />
    </Canvas>
  </aside>
}
