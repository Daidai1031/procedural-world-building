import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from './kit/Icon'

// UI restyle 5.5: each card says one short line; the full sentence stays as its tooltip.
const lessons = [
  { title: 'Your first little world.', text: 'From up here, you can shape the ground and watch the planet respond.', target: 'world',
    short: 'Shape the ground and watch it respond.' },
  { title: 'Make your first tiny dent.', text: 'Slide the switch from Manual to Auto, and your robots will start shaping the ground for you.', target: 'tools',
    short: 'Slide the switch from Manual to Auto.' },
  { title: 'There is life down there.', text: 'The planet board shares what is happening. Open World map & landing whenever you want to walk with the residents.', target: 'planet',
    short: 'The planet board shares what is happening.' },
] as const
const autoOn = { text: 'Auto is on. For a hands-off planet, pull Autopilot from OFF to ON and the crew works everywhere.',
  short: 'Pull Autopilot to ON for a hands-off planet.' }

export function ArrivalGuide({ phase, name, mode, onOverview, onComplete }: {
  phase: 'landing' | 'welcome' | 'overview' | 'guide'; name: string; mode?: 'auto' | 'manual'
  onOverview: () => void; onComplete: () => void
}) {
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (phase === 'welcome' || phase === 'guide') heading.current?.focus({ preventScroll: true })
    if (phase === 'guide') document.querySelector('main')?.setAttribute('data-guide', lessons[step].target)
    return () => { document.querySelector('main')?.removeAttribute('data-guide') }
  }, [phase, step])
  // The tools step asks for one real action: move the switch to Auto.
  const waiting = phase === 'guide' && lessons[step].target === 'tools' && mode === 'manual'
  const [pos, setPos] = useState<CSSProperties | undefined>()
  // A little hand shows each gesture: first Manual -> Auto on the mode switch, then OFF -> ON on the Autopilot lever.
  // On the first card a little shovel digs at the planet itself, inside a dashed yellow ring.
  const handKind = waiting ? 'mode' : phase === 'guide' && lessons[step].target === 'tools' && mode === 'auto' ? 'lever'
    : phase === 'guide' && lessons[step].target === 'world' ? 'world' : null
  const [hand, setHand] = useState<CSSProperties | undefined>()
  useLayoutEffect(() => {
    if (!handKind) { setHand(undefined); return }
    const place = () => {
      if (handKind === 'world') {
        const canvas = document.querySelector('.world-canvas')
        if (!canvas || window.innerWidth < 800) { setHand(undefined); return }
        const r = canvas.getBoundingClientRect(), x = `${r.left + r.width * 0.46}px`
        setHand({ top: r.top + r.height * 0.42, '--hand-from': x, '--hand-to': x } as CSSProperties)
        return
      }
      const [from, to] = handKind === 'mode'
        ? [document.querySelectorAll('.mode-switch button')[1], document.querySelectorAll('.mode-switch button')[0]]
        : [document.querySelector('.al-stop-off'), document.querySelector('.al-stop-on')]
      if (!from || !to || window.innerWidth < 800) { setHand(undefined); return }
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
      const y = handKind === 'mode' ? a.top + a.height * 0.55 : a.top + a.height / 2
      setHand({ top: y, '--hand-from': `${a.left + a.width / 2}px`, '--hand-to': `${b.left + b.width / 2}px` } as CSSProperties)
    }
    place()
    const ids = [450, 1000].map(ms => window.setTimeout(place, ms))
    window.addEventListener('resize', place)
    return () => { ids.forEach(window.clearTimeout); window.removeEventListener('resize', place) }
  }, [handKind])
  useLayoutEffect(() => {
    if (phase !== 'guide') { setPos(undefined); return }
    const place = () => {
      const target = lessons[step].target
      const el = document.querySelector(target === 'tools' ? '.left-sidebar' : target === 'planet' ? '.right-sidebar' : '.world-canvas')
      if (!el || window.innerWidth < 800) { setPos(undefined); return }
      const r = el.getBoundingClientRect()
      if (target === 'tools') setPos({ left: r.right + 20, top: r.top + 24, bottom: 'auto', translate: '0 0' })
      else if (target === 'planet') setPos({ left: r.left - 20, top: r.top + 24, bottom: 'auto', translate: '-100% 0' })
      else setPos({ left: r.left + r.width / 2, top: r.bottom - 40, bottom: 'auto', translate: '-50% -100%' })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [phase, step])
  if (phase === 'landing' || phase === 'overview') return <div className="sr-only" role="status">{phase === 'landing' ? 'Arriving on your first planet' : 'Taking a look around'}</div>
  const lesson = lessons[step]
  const copy = phase === 'guide' && !waiting && lesson.target === 'tools' ? autoOn : lesson
  return <><section className={phase === 'guide' ? 'arrival-guide rb' : 'arrival-guide'} data-phase={phase} data-target={phase === 'guide' && pos ? lesson.target : undefined}
    style={phase === 'guide' ? pos : undefined} aria-labelledby="arrival-heading">
    {phase === 'welcome' && <p className="arrival-eyebrow banner">First footprints</p>}
    {phase === 'guide' && <div className="arrival-progress">
      <div className="arrival-shovels" role="img" aria-label={`Step ${step + 1} of ${lessons.length}`}>
        {Array.from({ length: lessons.length }, (_, i) => <svg key={i} data-done={i <= step} viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
          <rect x="9" y="1" width="10" height="2.6" rx="1.3" /><rect x="12.9" y="3" width="2.2" height="11" />
          <path d="M8 14h12v3.4c0 3.6-2.6 6.6-6 7.3-3.4-.7-6-3.7-6-7.3z" />
        </svg>)}
      </div>
      <span aria-hidden="true">{step + 1} of {lessons.length}</span>
    </div>}
    <h2 id="arrival-heading" ref={heading} tabIndex={-1}>{phase === 'welcome' ? <>Welcome, <span className="arrival-name">{name}</span>.</> : lesson.title}</h2>
    {phase === 'guide' && <p title={copy.text}>{copy.short}</p>}
    <div className="arrival-actions">
      {phase === 'guide' && <button className="arrival-skip text-btn soft" onClick={onComplete}>Skip guide</button>}
      <button className={phase === 'welcome' ? 'arrival-next crayon-btn' : 'arrival-next crayon-btn sm'} disabled={waiting} onClick={phase === 'welcome' ? onOverview : () => { if (step < lessons.length - 1) setStep(step + 1); else onComplete() }}>
        {phase === 'welcome' ? 'Take a look around' : waiting ? 'Switch to Auto' : step === lessons.length - 1 ? 'Let’s begin' : 'Next'}<Icon name="right" />
      </button>
    </div>
  </section>
  {hand && <div className="arrival-hand" data-kind={handKind ?? undefined} style={hand} aria-hidden="true"><svg viewBox="0 0 42 42"><g transform="rotate(45 21 21)" stroke="#353632" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
    <path d="M14.6 4.3c2.2-.5 7.4-.7 12.6.1.7.9.6 2.4-.2 3.1-3.9.5-8.6.4-12.3-.1-.8-.8-.9-2.3-.1-3.1z" fill="#f0b93a" />
    <path d="M19.4 7.8l-.3 16.4M22.6 7.7l.2 16.6" fill="none" />
    <path d="M13.6 24.6c4.6-.9 10-.8 14.7.2.4 4.3-.3 8.4-2.6 11.3-1.6 2-3.3 3.4-4.8 4.1-1.8-.8-3.6-2.3-5-4.4-2-2.9-2.6-7-2.3-11.2z" fill="#8f8a80" />
  </g></svg></div>}
  </>
}
