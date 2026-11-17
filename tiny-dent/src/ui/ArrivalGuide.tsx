import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

const lessons = [
  { title: 'Your first little world.', text: 'From up here, you can shape the ground and watch the planet respond.', target: 'world' },
  { title: 'Make your first tiny dent.', text: 'Slide the switch from Manual to Auto, and your robots will start shaping the ground for you.', target: 'tools' },
  { title: 'There is life down there.', text: 'The planet board shares what is happening. Open World map & landing whenever you want to walk with the residents.', target: 'planet' },
] as const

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
  const handKind = waiting ? 'mode' : phase === 'guide' && lessons[step].target === 'tools' && mode === 'auto' ? 'lever' : null
  const [hand, setHand] = useState<CSSProperties | undefined>()
  useLayoutEffect(() => {
    if (!handKind) { setHand(undefined); return }
    const place = () => {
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
  if (phase === 'landing' || phase === 'overview') return <div className="arrival-status" role="status">{phase === 'landing' ? 'Arriving on your first planet' : 'Taking a look around'}</div>
  return <><section className="arrival-guide" data-phase={phase} style={phase === 'guide' ? pos : undefined} aria-labelledby="arrival-heading">
    {phase === 'welcome' && <p className="arrival-eyebrow">FIRST FOOTPRINTS</p>}
    {phase === 'guide' && <div className="arrival-shovels" role="img" aria-label={`Step ${step + 1} of ${lessons.length}`}>
      {Array.from({ length: lessons.length }, (_, i) => <svg key={i} data-done={i <= step} viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
        <rect x="9" y="1" width="10" height="2.6" rx="1.3" /><rect x="12.9" y="3" width="2.2" height="11" />
        <path d="M8 14h12v3.4c0 3.6-2.6 6.6-6 7.3-3.4-.7-6-3.7-6-7.3z" />
      </svg>)}
    </div>}
    <h2 id="arrival-heading" ref={heading} tabIndex={-1}>{phase === 'welcome' ? `Welcome, ${name}.` : lessons[step].title}</h2>
    {phase === 'guide' && <p>{waiting ? lessons[step].text : lessons[step].target === 'tools' ? 'Auto is on. For a hands-off planet, pull Autopilot from OFF to ON and the crew works everywhere.' : lessons[step].text}</p>}
    <div className="arrival-actions">
      {phase === 'guide' && <button className="arrival-skip" onClick={onComplete}>Skip guide</button>}
      <button className="arrival-next" disabled={waiting} onClick={phase === 'welcome' ? onOverview : () => { if (step < lessons.length - 1) setStep(step + 1); else onComplete() }}>
        {phase === 'welcome' ? 'Take a look around' : waiting ? 'Switch to Auto' : step === lessons.length - 1 ? 'Let’s begin' : 'Next'}<span aria-hidden="true">→</span>
      </button>
    </div>
  </section>
  {hand && <svg className="arrival-hand" style={hand} viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5a1.5 1.5 0 0 1 3 0V10l.2-.1c.7-.4 1.6-.1 2 .5l.3.1c.6-.4 1.5-.2 1.9.4.5-.2 1.3 0 1.7.7.6 1.2.9 2.8.6 4.4-.4 2-1.4 3.4-3 4.5H11c-1-.7-1.8-1.7-2.4-2.8L5.6 14c-.4-.8.4-1.7 1.3-1.4L9 13.4z" fill="#fffdf8" stroke="#353632" strokeWidth="1.3" strokeLinejoin="round" /></svg>}
  </>
}
