// UI restyle (docs/tiny-dent-ui-spec): the hand-drawn filters, mounted once. #rough wobbles ink borders, #sketch wobbles
// route lines, #crayon gives the primary pill its waxy edge. Apply them only to borders and fills, never to text.
export function SvgFilters() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
    <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" /><feDisplacementMap in="SourceGraphic" scale="2.6" /></filter>
    <filter id="sketch"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="7" /><feDisplacementMap in="SourceGraphic" scale="4" /></filter>
    <filter id="crayon" x="-8%" y="-30%" width="116%" height="160%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="w" />
      <feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G" result="d" />
      <feGaussianBlur in="d" stdDeviation="1.4" result="b" />
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" result="g" />
      <feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.2 0 0 0 -0.1" result="ga" />
      <feComposite in="b" in2="ga" operator="arithmetic" k2="1" k3="0.8" k4="-0.45" result="m" />
      <feComponentTransfer in="m" result="t"><feFuncA type="linear" slope="7" intercept="-2.6" /></feComponentTransfer>
      <feComponentTransfer in="ga" result="tex"><feFuncA type="linear" slope="0.35" intercept="0.72" /></feComponentTransfer>
      <feComposite in="t" in2="tex" operator="in" result="t2" />
      <feComposite in="d" in2="t2" operator="in" />
    </filter>
  </svg>
}
