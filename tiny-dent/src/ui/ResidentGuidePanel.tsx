import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { residentGuide, sizeNote, type ClayKind } from '../content/residentGuide'
import { surfaces } from '../content/surfaces'
import { baseLook, createClayModel } from '../render/models/clayModels'
import { clayEnvironment } from '../render/models/clayResidents'
import { createResidentKit, type ResidentPose } from '../render/models/residents'
import type { createRunStore } from '../state/runState'
import { variantsHere } from '../systems/residentGuideVisit'

type Store = ReturnType<typeof createRunStore>

// D-097: the natives' manual. Everything it says is read from content/residentGuide.ts, as written there.
const standing: ResidentPose = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
const spread = 1.2

// The three variants side by side on the game's clay body, idling; a click makes all three play their signature action.
function Variants({ kind, cheer }: { kind: ClayKind; cheer: number }) {
  const gl = useThree(state => state.gl)
  const group = useRef<Group>(null)
  const clock = useRef(0)
  const stage = useMemo(() => {
    const kit = createResidentKit(clayEnvironment(gl))
    const models = [0, 1, 2].map(variant => createClayModel(kind, 0, kit, { ...baseLook, variant, seed: variant }))
    models.forEach((model, i) => model.object.position.set((i - 1) * spread, 0, 0))
    return { kit, models }
  }, [gl, kind])
  useEffect(() => {
    const holder = group.current
    stage.models.forEach(model => holder?.add(model.object))
    return () => { stage.models.forEach(model => model.dispose()); stage.kit.dispose() }
  }, [stage])
  useEffect(() => {
    if (cheer === 0) return
    const timers = stage.models.map((model, i) => window.setTimeout(() => model.play(residentGuide[kind].signature), i * 120))
    return () => timers.forEach(window.clearTimeout)
  }, [cheer, kind, stage])
  useFrame((_, delta) => {
    clock.current += Math.min(delta, 0.05)
    stage.models.forEach(model => model.update(standing, clock.current, Math.min(delta, 0.05), 1))
  })
  return <group ref={group} />
}

function VariantPreview({ kind }: { kind: ClayKind }) {
  const [cheer, setCheer] = useState(0)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return <div className="resident-guide-stage">
    <Canvas frameloop={reduced ? 'demand' : 'always'} camera={{ position: [0, 1.25, 4.5], fov: 30 }} dpr={[1, 1.5]}
      onCreated={({ camera }) => camera.lookAt(0, 0.45, 0)} onPointerDown={() => setCheer(count => count + 1)}
      fallback={<p>Enable WebGL2 to see the three variants.</p>}>
      <hemisphereLight args={['#ffffff', '#b8b5ae', 1.5]} />
      <directionalLight position={[4, 7, 5]} intensity={2.3} />
      <Variants kind={kind} cheer={cheer} />
    </Canvas>
    <p>Click to see them cheer</p>
  </div>
}

const swatch = (color: string | readonly string[]) =>
  Array.isArray(color) ? `linear-gradient(135deg, ${color[0]} 50%, ${color[1] ?? color[0]} 50%)` : (color as string)

export function ResidentGuidePanel({ kind, seed, store, onClose }: { kind: ClayKind; seed: string; store: Store; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const guide = residentGuide[kind]
  const residents = store(state => state.residents)
  const here = useMemo(() => variantsHere(seed, residents, kind), [seed, residents, kind])

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    return () => { if (node.open) node.close() }
  }, [])

  return createPortal(<dialog className="planet-handbook resident-guide" ref={dialog} aria-labelledby="resident-guide-title"
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === dialog.current) onClose() }}>
    <div className="planet-handbook-head">
      <p className="kicker">Resident manual</p>
      <h2 id="resident-guide-title">{guide.en}</h2>
      <span className="resident-guide-material"><i style={{ background: guide.swatch }} />{surfaces[guide.surface].name}</span>
      <button type="button" onClick={onClose}>Put away</button>
    </div>
    <div className="planet-handbook-body">
      <VariantPreview kind={kind} />
      <p className="resident-guide-persona">{guide.persona}</p>
      <dl className="resident-guide-facts">
        <div><dt>Character</dt><dd>{guide.keywords}</dd></div>
        <div><dt>How it moves</dt><dd>{guide.move}</dd></div>
        <div><dt>When a robot comes</dt><dd>{guide.robot}</dd></div>
        <div><dt>Wants most</dt><dd>{guide.want}</dd></div>
      </dl>
      <section>
        <h3>Story</h3>
        <p>{guide.story}</p>
      </section>
      <section>
        <h3>Satisfaction</h3>
        <div className="resident-guide-mood">
          <div className="resident-guide-up"><h4>Satisfaction goes up</h4><ul>{guide.up.map(line => <li key={line}>{line}</li>)}</ul></div>
          <div className="resident-guide-down"><h4>Satisfaction goes down</h4><ul>{guide.down.map(line => <li key={line}>{line}</li>)}</ul></div>
        </div>
      </section>
      <section>
        <h3>Emotions</h3>
        <ul className="resident-guide-actions">{guide.actions.map(action => <li key={action.id}><b>{action.label}</b>: {action.tip}</li>)}</ul>
      </section>
      <section>
        <h3>Variants on this planet</h3>
        <p>{guide.variants.note}</p>
        <ol className="resident-guide-variants">
          {guide.variants.list.map((variant, index) => <li key={variant.name} data-here={here[index] > 0}>
            <b>{variant.name}</b>: {variant.tip}
            <span className="resident-guide-count">{here[index] > 0 ? `${here[index]} living here` : 'None here'}</span>
          </li>)}
        </ol>
        <p className="resident-guide-colors"><span className="resident-guide-note"><b>Colour</b>: {guide.variants.colorNote}.</span></p>
        <p className="resident-guide-colors">{guide.palette.map(item => <span key={item.name}><i style={{ background: swatch(item.color) }} />{item.name}</span>)}</p>
        <p className="resident-guide-colors">{sizeNote}</p>
      </section>
    </div>
  </dialog>, document.body)
}
