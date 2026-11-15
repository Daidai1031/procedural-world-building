import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { type Appearance, type Badge, type Expression } from '../content/contractor'
import { createDrifter, type DrifterClip } from '../render/models/drifter'
import { useContractor } from '../state/contractor'

type ColorField = Exclude<keyof Appearance, 'expression' | 'badge'>
const steps: { key: 'name' | keyof Appearance; title: string; hint: string }[] = [
  { key: 'name', title: 'Hello, contractor.', hint: 'Every small adventure starts with a name.' },
  { key: 'skin', title: 'Your color.', hint: 'A little explorer, made your way.' },
  { key: 'expression', title: 'Your expression.', hint: 'How will you greet the universe?' },
  { key: 'cape', title: 'Your cape.', hint: 'A little color in the solar wind.' },
  { key: 'cuffs', title: 'Your wristbands.', hint: 'The smallest details make you, you.' },
  { key: 'boots', title: 'Your shoes.', hint: 'Ready for your first footprints.' },
  { key: 'shovel', title: 'Your shovel.', hint: 'For the tiny dents ahead.' },
  { key: 'badge', title: 'Your badge.', hint: 'One small symbol for your journey.' },
]
const colorLabels: Record<ColorField, string> = { skin: 'Skin', cape: 'Cape', cuffs: 'Wristbands', boots: 'Shoes', shovel: 'Shovel' }
const swatches = [['Ivory', '#efe9dc'], ['Yellow', '#edc652'], ['Rose', '#c96a62'], ['Sage', '#93ab7d'], ['Blue', '#7a9ba9']] as const
const expressions: [Expression, string][] = [['calm', 'Calm'], ['happy', 'Happy'], ['curious', 'Curious'], ['sleepy', 'Sleepy']]
const badges: [Badge, string][] = [['rose', 'Rose'], ['star', 'Star'], ['ship', 'Spaceship'], ['rock', 'Rock']]
const stars = Array.from({ length: 160 }, (_, i) => ({
  left: `${((i * 73.79 + 11.3) % 100).toFixed(2)}%`, top: `${((i * i * 13.37 + i * 17.1) % 100).toFixed(2)}%`,
  width: i % 9 === 0 ? 3 : i % 3 === 0 ? 2 : 1, opacity: 0.2 + (i % 7) / 10,
}))

function OptionIcon({ kind }: { kind: Expression | Badge }) {
  return <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'star' ? <path d="m24 7 5 11 12 2-9 9 2 12-10-6-10 6 2-12-9-9 12-2Z" />
      : kind === 'ship' ? <><path d="M15 23a9 9 0 0 1 18 0" /><ellipse cx="24" cy="26" rx="18" ry="6" /><path d="m16 37-2 3m10-3v4m8-4 2 3M20 18h8" /></>
      : kind === 'rock' ? <><path d="m10 18 14-9 14 12-4 17H17L8 29Z" /><path d="m10 18 16 4 8 16M26 22l-9 16m9-16-2-13" /></>
      : kind === 'rose' ? <><path d="M24 30v12m0-5q-10-9-11-2 3 5 11 5m0-9q10-8 12-3-3 6-12 6" /><path d="M24 28c-13 0-15-10-9-13-3-8 7-11 10-5 9-5 15 3 10 8 5 7-3 13-11 10Z" /><path d="M19 20c0-7 10-7 10-1 0 5-8 6-8 1" /></>
      : <><rect x="6" y="7" width="36" height="34" rx="15" />{kind === 'happy' ? <path d="M13 24q4-8 8 0m6 0q4-8 8 0" /> : kind === 'sleepy' ? <path d="M13 25h8m6 0h8" /> : <><ellipse cx="17" cy="24" rx="2" ry="3" fill="currentColor" /><ellipse cx="31" cy="24" rx={kind === 'curious' ? 3 : 2} ry={kind === 'curious' ? 4 : 3} fill="currentColor" /></>}</>}
  </svg>
}

const previewGestures: { clip: DrifterClip; duration: number }[] = [
  { clip: 'wave', duration: 3.8 }, { clip: 'look', duration: 6.5 },
  { clip: 'sit', duration: 9 }, { clip: 'kneel', duration: 5 },
]

function Preview({ appearance, angle, dragging }: { appearance: Appearance; angle: number; dragging: boolean }) {
  const performance = useRef({ clip: 'idle' as DrifterClip, elapsed: 0, remaining: 4.5, next: 0 })
  const angleRef = useRef(angle)
  angleRef.current = angle
  const model = useMemo(() => {
    const next = createDrifter(appearance)
    next.object.rotation.y = angleRef.current * Math.PI / 180
    // Changing a color keeps the gesture and its progress instead of standing the traveller up.
    next.play(performance.current.clip, 0)
    next.update(performance.current.elapsed)
    return next
  }, [appearance])
  const camera = useThree(state => state.camera)
  const reduced = useRef(false)
  useEffect(() => {
    camera.position.set(0, 2.15, 9)
    camera.lookAt(0, 2, 0)
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { reduced.current = preference.matches }
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [camera])
  useEffect(() => () => model.dispose(), [model])
  useFrame((_, delta) => {
    const target = angle * Math.PI / 180
    model.object.rotation.y += (target - model.object.rotation.y) * (reduced.current ? 1 : 1 - Math.exp(-delta * 18))
    if (!reduced.current && !dragging) {
      const dt = Math.min(delta, 0.05)
      const act = performance.current
      act.remaining -= dt
      if (act.remaining <= 0) {
        if (act.clip === 'idle') {
          const gesture = previewGestures[act.next % previewGestures.length]
          act.clip = gesture.clip
          act.remaining = gesture.duration
          act.next += 1
        } else {
          act.clip = 'idle'
          act.remaining = 4.5 + (act.next % 3) * 1.25
        }
        act.elapsed = 0
        model.play(act.clip, 0.9)
      }
      act.elapsed += dt
      model.update(dt)
    }
  })
  return <>
    <ambientLight intensity={0.65} />
    <hemisphereLight args={['#fff8e9', '#6a7d91', 1.6]} />
    <directionalLight position={[3, 5, 5]} intensity={2.5} />
    <directionalLight position={[-3, 2, -4]} color="#a9c9ee" intensity={2} />
    <primitive object={model.object} />
  </>
}

// `entering` is the dusk before the page takes over: it is laid out and measured, but only the stars show.
export function ContractorSetup({ entering = false, onComplete, onBack }: { entering?: boolean; onComplete: () => void; onBack: () => void }) {
  const saved = useContractor.getState()
  const [name, setName] = useState(saved.name)
  const [appearance, setAppearance] = useState<Appearance>({ ...saved.appearance })
  const [angle, setAngle] = useState(-18)
  const [step, setStep] = useState(0)
  const [customOpen, setCustomOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const drag = useRef<{ id: number; x: number } | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const current = steps[step]
  const colorKey = current.key in colorLabels ? current.key as ColorField : null
  const colors = swatches
  const change = <K extends keyof Appearance>(key: K, value: Appearance[K]) => setAppearance(previous => ({ ...previous, [key]: value }))
  const go = (next: number) => { setStep(next); setCustomOpen(false) }
  useEffect(() => {
    if (entering) return
    if (step === 0 && window.matchMedia('(pointer: fine)').matches) nameInput.current?.focus()
    else heading.current?.focus()
  }, [step, entering])
  return <section className="contractor-setup" data-enter={entering ? 'dusk' : 'in'} inert={entering} aria-labelledby="contractor-title">
    <div className="contractor-stars" aria-hidden="true">{stars.map((style, index) => <i key={index} style={{ ...style, height: style.width }} />)}</div>
    <div className="contractor-top"><span>Tiny Dent</span><span className="contractor-departure">Departure preparation</span><button type="button" onClick={onBack}>Exit</button></div>
    <div className="contractor-layout">
      <div className="contractor-preview">
        <div className="contractor-preview-stage" role="slider" tabIndex={0} aria-label="Rotate astronaut" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round((angle % 360 + 360) % 360)} aria-valuetext={`${Math.round((angle % 360 + 360) % 360)} degrees`} aria-describedby="contractor-drag-hint" data-dragging={dragging}
          onPointerDown={event => { if (event.button !== 0 || drag.current) return; drag.current = { id: event.pointerId, x: event.clientX }; event.currentTarget.setPointerCapture(event.pointerId); setDragging(true) }}
          onPointerMove={event => { if (drag.current?.id !== event.pointerId) return; const movement = event.clientX - drag.current.x; drag.current.x = event.clientX; setAngle(previous => previous + movement * 0.55) }}
          onPointerUp={event => { if (drag.current?.id !== event.pointerId) return; drag.current = null; setDragging(false); event.currentTarget.releasePointerCapture(event.pointerId) }}
          onPointerCancel={() => { drag.current = null; setDragging(false) }} onLostPointerCapture={() => { drag.current = null; setDragging(false) }}
          onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); setAngle(previous => previous + (event.key === 'ArrowRight' ? 15 : -15)) } else if (event.key === 'Home') { event.preventDefault(); setAngle(0) } }}>
          <Canvas camera={{ position: [0, 2.15, 9], fov: 35 }} dpr={[1, 1.5]} fallback={<p>Enable WebGL2 to preview your character.</p>}><Preview appearance={appearance} angle={angle} dragging={dragging} /></Canvas>
        </div>
        <div className="contractor-preview-caption"><strong>{name.trim() || 'Your contractor'}</strong><span id="contractor-drag-hint">Drag to rotate</span></div>
      </div>
      <form className="contractor-form" onSubmit={event => {
        event.preventDefault()
        if (step === 0 && !name.trim()) { setError('Enter your name.'); nameInput.current?.focus(); return }
        if (step < steps.length - 1) { go(step + 1); return }
        useContractor.getState().save(name, appearance)
        onComplete()
      }}>
        <svg className="contractor-cable" viewBox="0 0 420 240" aria-hidden="true">
          <path className="contractor-cable-body" pathLength="1" d="M420 70C350 70 335 118 262 126S176 140 126 146" />
          <path className="contractor-cable-sheen" pathLength="1" d="M420 66C350 66 335 114 262 122S176 136 126 142" />
          <rect className="contractor-plug" x="402" y="52" width="26" height="36" rx="9" />
          <circle className="contractor-tip" cx="118" cy="147" r="9" />
        </svg>
        <div className="contractor-progress" aria-label={`Step ${step + 1} of ${steps.length}`}><span>{String(step + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span><div>{steps.map((item, index) => <i key={item.key} data-complete={index < step} data-current={index === step} />)}</div></div>
        <div className="contractor-step" key={current.key}>
          <h1 ref={heading} tabIndex={-1} id="contractor-title">{current.title}</h1><p className="contractor-step-hint">{current.hint}</p>
          {current.key === 'name' && <div className="contractor-name"><label htmlFor="contractor-name">Your name</label><input ref={nameInput} id="contractor-name" value={name} maxLength={24} autoComplete="nickname" spellCheck={false} placeholder="What should we call you?" aria-invalid={!!error} aria-describedby={error ? 'contractor-error' : undefined} onChange={event => { setName(event.target.value); if (error && event.target.value.trim()) setError('') }} />{error && <p id="contractor-error" role="alert">{error}</p>}</div>}
          {colorKey && <fieldset className="contractor-color"><legend>{colorLabels[colorKey]}</legend><div className="contractor-color-options">{colors.map(([colorName, color]) => <button type="button" className="contractor-swatch" key={color} style={{ backgroundColor: color }} aria-label={`${colorLabels[colorKey]}: ${colorName}`} title={colorName} aria-pressed={appearance[colorKey] === color} onClick={() => { change(colorKey, color); setCustomOpen(false) }}>{appearance[colorKey] === color && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 10 3 3 7-7" /></svg>}</button>)}<button type="button" className="contractor-more" aria-label="Customize color" aria-expanded={customOpen} aria-controls="contractor-custom-color" data-selected={!colors.some(([, color]) => color === appearance[colorKey])} onClick={() => setCustomOpen(value => !value)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg></button></div>{customOpen && <label id="contractor-custom-color" className="contractor-custom-color"><span>Customize</span><input type="color" aria-label={`Custom ${colorLabels[colorKey].toLowerCase()} color`} value={appearance[colorKey]} onChange={event => change(colorKey, event.target.value)} /><span>{appearance[colorKey].toUpperCase()}</span></label>}</fieldset>}
          {current.key === 'expression' && <fieldset className="contractor-options"><legend>Expression</legend><div>{expressions.map(([value, label]) => <button type="button" key={value} aria-pressed={appearance.expression === value} onClick={() => change('expression', value)}><OptionIcon kind={value} /><span>{label}</span></button>)}</div></fieldset>}
          {current.key === 'badge' && <fieldset className="contractor-options"><legend>Badge</legend><div>{badges.map(([value, label]) => <button type="button" key={value} aria-pressed={appearance.badge === value} onClick={() => change('badge', value)}><OptionIcon kind={value} /><span>{label}</span></button>)}</div></fieldset>}
        </div>
        <div className="contractor-actions"><button type="button" className="contractor-back" onClick={() => step === 0 ? onBack() : go(step - 1)}>Back</button><button className="contractor-enter" type="submit">{step === steps.length - 1 ? 'Enter world' : 'Next'}<span aria-hidden="true">&rarr;</span></button></div>
      </form>
    </div>
    <button type="button" className="contractor-skip" onClick={() => {
      useContractor.getState().save(name.trim() || 'Contractor', appearance)
      onComplete()
    }}>Skip</button>
  </section>
}
