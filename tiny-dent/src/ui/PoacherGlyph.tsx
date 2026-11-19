import { useId } from 'react'

// D-113: the poacher's exclamation mark, drawn like a doodle: a lumpy speech blob with an ink outline, a bold uneven bar and
// a dot. A turbulence filter roughens every edge a little; the wobble in style.css jitters it by hand, a few frames a second.
export function PoacherGlyph({ size = 34 }: { size?: number }) {
  const id = useId()
  return <svg className="poacher-glyph" width={size} height={Math.round(size * 1.15)} viewBox="0 0 40 46" aria-hidden="true">
    <defs>
      <filter id={`rough${id}`} x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" />
      </filter>
    </defs>
    <g filter={`url(#rough${id})`} strokeLinejoin="round" strokeLinecap="round">
      <path d="M13 35 C12 39 10 42 7 44.5 C13 44 19 41.5 23 37 Z" fill="#f6c445" stroke="#353632" strokeWidth="2.4" />
      <path d="M20 2.5 C31 1.5 38.5 9.5 37.5 20.5 C36.5 31.5 29.5 38.5 19.5 38 C9.5 37.5 2 30 2.8 19.5 C3.6 9.5 10.5 3.5 20 2.5 Z" fill="#f6c445" stroke="#353632" strokeWidth="2.6" />
      <path d="M9.5 15 C10.5 11 13 8.5 16.5 7.2" fill="none" stroke="#fff3c4" strokeWidth="2.2" />
      <path d="M17.2 9.5 C18.8 8.4 22.4 8.6 23.2 10.6 C23.4 15 22.6 20.5 22 25.6 C21.6 27.6 19 27.8 18.5 25.6 C17.8 20.4 16.8 14.6 17.2 9.5 Z" fill="#353632" stroke="#353632" strokeWidth="1" />
      <path d="M17.6 30.4 C18.6 28.8 22.6 29 23.2 31.2 C23.6 33.4 21.4 34.6 19.6 34.2 C17.8 33.8 17 32.2 17.6 30.4 Z" fill="#353632" stroke="#353632" strokeWidth="1" />
    </g>
  </svg>
}
