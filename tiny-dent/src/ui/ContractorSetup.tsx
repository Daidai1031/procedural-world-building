import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { type Appearance, type Badge, type Expression } from '../content/contractor'
import type { ArrivalPreview } from '../views/ArrivalScene'
import { useContractor } from '../state/contractor'
import { cloudConfigured, findWorld, loadWorld, type WorldCard } from '../systems/cloudSave'
import { loadRun } from '../state/session'
import { ReturningDialog } from './WorldDialogs'
import { CloseX } from './kit/CloseX'
import { Icon } from './kit/Icon'
import { ShovelT } from './kit/ShovelT'

type ColorField = Exclude<keyof Appearance, 'expression' | 'badge'>
const steps: { key: 'name' | keyof Appearance; title: string; hint: string }[] = [
  { key: 'name', title: 'Hello, contractor.', hint: 'What should we call you?' },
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

// The title and then the hint appear one letter at a time. The full text is always laid out (the untyped rest is only hidden),
// so nothing shifts while typing and screen readers get the whole sentence at once.
function TypedMessage({ title, hint, headingRef, active }: { title: string; hint: string; headingRef: RefObject<HTMLHeadingElement | null>; active: boolean }) {
  const total = title.length + hint.length
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!active) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setCount(total); return }
    const timer = window.setInterval(() => setCount(value => {
      if (value >= total) { window.clearInterval(timer); return value }
      return value + 1
    }), 32)
    return () => window.clearInterval(timer)
  }, [active, total])
  // The caret follows the typing, keeps blinking at the end for a moment, then goes away.
  const [caretGone, setCaretGone] = useState(false)
  useEffect(() => {
    if (count < total) return
    const timer = window.setTimeout(() => setCaretGone(true), 1600)
    return () => window.clearTimeout(timer)
  }, [count, total])
  const part = (text: string, offset: number, caret: boolean) => {
    const shown = Math.max(0, Math.min(text.length, count - offset))
    return <>{text.slice(0, shown)}{caret && active && !caretGone && <span className="contractor-caret" data-typing={count < total} aria-hidden="true" />}<span className="contractor-untyped">{text.slice(shown)}</span></>
  }
  return <div className="contractor-message"><h1 ref={headingRef} tabIndex={-1} id="contractor-title">{part(title, 0, count <= title.length)}</h1><p className="contractor-step-hint">{part(hint, title.length, count > title.length)}</p></div>
}

// `entering` is the dusk before the page takes over: it is laid out and measured, but only the stars show.
// `editing` reopens the same steps from inside the game: the name is kept, so it starts at the color step and ends with Done.
export function ContractorSetup({ entering = false, departing = false, editing = false, onPreview, onComplete, onBack }: { entering?: boolean; departing?: boolean; editing?: boolean; onPreview: (preview: ArrivalPreview) => void; onComplete: () => void; onBack: () => void }) {
  const rotationFadeId = useId()
  const saved = useContractor.getState()
  const first = editing ? 1 : 0
  const [name, setName] = useState(saved.name)
  const [appearance, setAppearance] = useState<Appearance>({ ...saved.appearance })
  const [angle, setAngle] = useState(-18)
  const [arcProgress, setArcProgress] = useState(0.5)
  const [step, setStep] = useState(first)
  const [customOpen, setCustomOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [returning, setReturning] = useState<WorldCard | null>(null)
  const [checking, setChecking] = useState(false)
  const drag = useRef<{ id: number; x: number; arc?: { progress: number; start: number; startX: number; span: number } } | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const current = steps[step]
  const colorKey = current.key in colorLabels ? current.key as ColorField : null
  const colors = swatches
  const change = <K extends keyof Appearance>(key: K, value: Appearance[K]) => setAppearance(previous => ({ ...previous, [key]: value }))
  const go = (next: number) => { setStep(next); setCustomOpen(false) }
  const arcX = 20 + 280 * arcProgress
  const arcY = 8 + 84.8 * arcProgress * (1 - arcProgress)
  const turnBy = (degrees: number) => {
    setAngle(previous => previous + degrees)
    setArcProgress(previous => ((previous + degrees / 360) % 1 + 1) % 1)
  }
  const beginRotation = (event: PointerEvent<Element>, onArc = false) => {
    if (event.button !== 0 || drag.current) return
    const matrix = onArc && event.currentTarget instanceof SVGGraphicsElement ? event.currentTarget.getScreenCTM() : null
    if (onArc && !matrix) return
    drag.current = { id: event.pointerId, x: event.clientX,
      arc: matrix ? { progress: arcProgress, start: arcProgress, startX: event.clientX, span: 280 * Math.hypot(matrix.a, matrix.b) } : undefined }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  const moveRotation = (event: PointerEvent<Element>) => {
    if (drag.current?.id !== event.pointerId) return
    const movement = event.clientX - drag.current.x
    drag.current.x = event.clientX
    if (!movement) return
    if (drag.current.arc) {
      const arc = drag.current.arc
      const progress = Math.max(0, Math.min(1, arc.start + (event.clientX - arc.startX) / arc.span))
      const degrees = (progress - arc.progress) * 360
      arc.progress = progress
      setArcProgress(progress)
      setAngle(previous => previous + degrees)
    } else turnBy(movement * 0.55)
  }
  const endRotation = (event: PointerEvent<Element>) => {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const rotationKeys = (event: KeyboardEvent<Element>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      turnBy(event.key === 'ArrowRight' ? 15 : -15)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setAngle(0)
      setArcProgress(0.55)
    }
  }
  useEffect(() => {
    if (entering) return
    heading.current?.focus({ preventScroll: true })
  }, [step, entering])
  useEffect(() => { onPreview({ appearance, angle, dragging }) }, [appearance, angle, dragging, onPreview])
  return <section className="contractor-setup" data-enter={entering ? 'dusk' : 'in'} data-departing={departing} inert={entering || departing} aria-hidden={departing || undefined} aria-labelledby="contractor-title">
    <div className="contractor-stars" aria-hidden="true">
      {stars.map((style, index) => <i key={index} style={{ ...style, height: style.width, '--star-opacity': style.opacity, animationDuration: `${6 + index % 9}s`, animationDelay: `${-(index * 1.73 % 15)}s` } as CSSProperties} />)}
    </div>
    <div className="contractor-top"><span>Tiny Den<ShovelT /></span><CloseX label={editing ? 'Cancel' : 'Exit'} onClick={onBack} /></div>
    <div className="contractor-layout">
      <div className="contractor-preview">
        <div className="contractor-preview-stage" role="slider" tabIndex={0} aria-label="Rotate astronaut" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round((angle % 360 + 360) % 360)} aria-valuetext={`${Math.round((angle % 360 + 360) % 360)} degrees`} aria-describedby="contractor-drag-hint" data-dragging={dragging}
          onPointerDown={beginRotation} onPointerMove={moveRotation} onPointerUp={endRotation}
          onPointerCancel={endRotation} onLostPointerCapture={endRotation} onKeyDown={rotationKeys}>
          <span id="contractor-drag-hint" className="contractor-drag-description">Hold and drag to rotate the character, or use the arrow keys.</span>
        </div>
        <div className="contractor-preview-rotation" role="group" aria-label="Character rotation">
          <svg className="contractor-rotation-arc" viewBox="0 0 320 36" aria-label="Character rotation arc">
            <defs>
              <linearGradient id={rotationFadeId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
                <stop offset="18%" stopColor="currentColor" stopOpacity="0.16" />
                <stop offset="50%" stopColor="currentColor" stopOpacity="0.7" />
                <stop offset="82%" stopColor="currentColor" stopOpacity="0.16" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M20 8Q160 52 300 8Q160 48.8 20 8Z" fill={`url(#${rotationFadeId})`} />
            <g className="contractor-rotation-handle" role="slider" tabIndex={0} aria-label="Drag to rotate character"
              transform={`translate(${arcX} ${arcY})`}
              aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={359}
              aria-valuenow={Math.round((angle % 360 + 360) % 360)}
              aria-valuetext={`${Math.round((angle % 360 + 360) % 360)} degrees`}
              aria-describedby="contractor-drag-hint" data-dragging={dragging}
              onPointerDown={event => beginRotation(event, true)} onPointerMove={moveRotation} onPointerUp={endRotation}
              onPointerCancel={endRotation} onLostPointerCapture={endRotation} onKeyDown={rotationKeys}>
              <circle className="contractor-rotation-hit" r="24" />
              <circle className="contractor-rotation-dot" r="3.5" />
            </g>
          </svg>
          <button type="button" aria-label="Rotate character left" onClick={() => turnBy(-30)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4" /></svg>
          </button>
          <span>360°</span>
          <button type="button" aria-label="Rotate character right" onClick={() => turnBy(30)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
          </button>
        </div>
        <div className="contractor-preview-caption"><strong>{name.trim() || 'Your contractor'}</strong></div>
      </div>
      <form className="contractor-form" onSubmit={event => {
        event.preventDefault()
        if (step === 0 && !name.trim()) { setError('Enter your name.'); nameInput.current?.focus(); return }
        // A name that already has a saved world asks whether to pick it up. If the lookup fails the game just starts fresh.
        if (step === 0 && cloudConfigured && !checking) {
          setChecking(true)
          findWorld(name).then(card => { if (card) setReturning(card); else go(1) }, () => go(1)).finally(() => setChecking(false))
          return
        }
        if (step < steps.length - 1) { go(step + 1); return }
        if (editing) useContractor.getState().save(saved.name, appearance, saved.named)
        else useContractor.getState().save(name, appearance)
        onComplete()
      }}>
        <div className="contractor-progress" aria-label={`Step ${step - first + 1} of ${steps.length - first}`}><span>{String(step - first + 1).padStart(2, '0')} / {String(steps.length - first).padStart(2, '0')}</span><div>{steps.slice(first).map((item, index) => <svg key={item.key} viewBox="7 0 14 26" aria-hidden="true" data-complete={index < step - first} data-current={index === step - first}><rect x="9" y="1" width="10" height="2.6" rx="1.3" /><rect x="12.9" y="3" width="2.2" height="11" /><path d="M8 14h12v3.4c0 3.6-2.6 6.6-6 7.3-3.4-.7-6-3.7-6-7.3z" /></svg>)}</div></div>
        <div className="contractor-step" key={current.key}>
          <TypedMessage title={current.title} hint={current.hint} headingRef={heading} active={!entering} />
          <div className="contractor-response" data-kind={current.key}>
          {current.key === 'name' && <div className="contractor-name"><label htmlFor="contractor-name">Your name</label><div className="contractor-name-field"><input ref={nameInput} id="contractor-name" value={name} maxLength={24} autoComplete="nickname" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? 'contractor-error' : undefined} onChange={event => { setName(event.target.value); if (error && event.target.value.trim()) setError('') }} /><button className="contractor-reply crayon-btn sm" type="submit" disabled={checking}>Reply<Icon name="right" /></button></div>{error && <p id="contractor-error" role="alert">{error}</p>}</div>}
          {colorKey && <fieldset className="contractor-color"><legend>{colorLabels[colorKey]}</legend><div className="contractor-color-options">{colors.map(([colorName, color]) => <button type="button" className="contractor-swatch" key={color} style={{ backgroundColor: color }} aria-label={`${colorLabels[colorKey]}: ${colorName}`} title={colorName} aria-pressed={appearance[colorKey] === color} onClick={() => { change(colorKey, color); setCustomOpen(false) }}>{appearance[colorKey] === color && <svg className="contractor-swatch-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" /></svg>}</button>)}<button type="button" className="contractor-more" aria-label="Customize color" aria-expanded={customOpen} aria-controls="contractor-custom-color" data-selected={!colors.some(([, color]) => color === appearance[colorKey])} onClick={() => setCustomOpen(value => !value)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg></button></div>{customOpen && <label id="contractor-custom-color" className="contractor-custom-color"><span>Customize</span><input type="color" aria-label={`Custom ${colorLabels[colorKey].toLowerCase()} color`} value={appearance[colorKey]} onChange={event => change(colorKey, event.target.value)} /><span>{appearance[colorKey].toUpperCase()}</span></label>}</fieldset>}
          {current.key === 'expression' && <fieldset className="contractor-options"><legend>Expression</legend><div>{expressions.map(([value, label]) => <button type="button" key={value} aria-pressed={appearance.expression === value} onClick={() => change('expression', value)}><OptionIcon kind={value} /><span>{label}</span></button>)}</div></fieldset>}
          {current.key === 'badge' && <fieldset className="contractor-options"><legend>Badge</legend><div>{badges.map(([value, label]) => <button type="button" key={value} aria-pressed={appearance.badge === value} onClick={() => change('badge', value)}><OptionIcon kind={value} /><span>{label}</span></button>)}</div></fieldset>}
          {current.key !== 'name' && <div className="contractor-actions">{step > first && <button type="button" className="contractor-back text-btn soft" onClick={() => go(step - 1)}><Icon name="left" />Back</button>}{step === steps.length - 1 ? <button className="contractor-enter crayon-btn" type="submit" disabled={checking}>{editing ? 'Done' : 'Enter world'}<Icon name="right" /></button> : <button className="contractor-reply crayon-btn sm" type="submit" disabled={checking}>Reply<Icon name="right" /></button>}</div>}
          </div>
        </div>
      </form>
    </div>
    {!editing && <button type="button" className="contractor-skip text-btn soft" onClick={() => {
      useContractor.getState().save(name.trim() || 'Contractor', appearance, !!name.trim())
      onComplete()
    }}>Skip<svg className="ui-icon" viewBox="0 0 17 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>}
    {returning && <ReturningDialog card={returning}
      onContinue={async () => { loadRun(await loadWorld(returning.name), null) }}
      onCancel={() => { setReturning(null); nameInput.current?.focus() }} />}
  </section>
}
