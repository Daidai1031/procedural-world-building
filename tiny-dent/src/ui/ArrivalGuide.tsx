import { useEffect, useRef, useState } from 'react'

const lessons = [
  { title: 'Your first little world.', text: 'From up here, you can shape the ground and watch the planet respond.', target: 'world' },
  { title: 'Make your first tiny dent.', text: 'Use Manual to shape the surface, or switch to Auto and let your robots help.', target: 'tools' },
  { title: 'There is life down there.', text: 'The planet board shares what is happening. Open World map & landing whenever you want to walk with the residents.', target: 'planet' },
] as const

export function ArrivalGuide({ phase, name, onOverview, onComplete }: {
  phase: 'landing' | 'welcome' | 'overview' | 'guide'; name: string
  onOverview: () => void; onComplete: () => void
}) {
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (phase === 'welcome' || phase === 'guide') heading.current?.focus({ preventScroll: true })
    if (phase === 'guide') document.querySelector('main')?.setAttribute('data-guide', lessons[step].target)
    return () => { document.querySelector('main')?.removeAttribute('data-guide') }
  }, [phase, step])
  if (phase === 'landing' || phase === 'overview') return <div className="arrival-status" role="status">{phase === 'landing' ? 'Arriving on your first planet' : 'Taking a look around'}</div>
  return <section className="arrival-guide" data-phase={phase} aria-labelledby="arrival-heading">
    <p className="arrival-eyebrow">{phase === 'welcome' ? 'FIRST FOOTPRINTS' : `A LITTLE GUIDANCE · ${step + 1} / ${lessons.length}`}</p>
    <h2 id="arrival-heading" ref={heading} tabIndex={-1}>{phase === 'welcome' ? `Welcome, ${name}.` : lessons[step].title}</h2>
    {phase === 'guide' && <p>{lessons[step].text}</p>}
    <div className="arrival-actions">
      {phase === 'guide' && <button className="arrival-skip" onClick={onComplete}>Skip guide</button>}
      <button className="arrival-next" onClick={phase === 'welcome' ? onOverview : () => { if (step < lessons.length - 1) setStep(step + 1); else onComplete() }}>
        {phase === 'welcome' ? 'Take a look around' : step === lessons.length - 1 ? 'Let’s begin' : 'Next'}<span aria-hidden="true">→</span>
      </button>
    </div>
  </section>
}
