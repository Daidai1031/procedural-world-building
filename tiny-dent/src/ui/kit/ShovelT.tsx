// The final t of "Tiny Dent" as the pixel shovel from the title screen (OpeningTitle). The real letter stays in the text,
// invisible, so the name still reads and measures as "Tiny Dent". Sized in em, so it follows the heading's font size.
export function ShovelT() {
  return <span className="opening-title-t">t<svg viewBox="0 0 15 19" shapeRendering="crispEdges" aria-hidden="true">
    <g transform="rotate(9 7.5 2.28)">
      <rect x="1" y="0.5" width="13" height="3" fill="#e8a928" />
      <rect x="6" y="3.5" width="3" height="7.01" fill="currentColor" />
      <rect x="3" y="10.5" width="9" height="4.01" fill="currentColor" />
      <rect x="4" y="14.5" width="7" height="2.01" fill="currentColor" />
      <rect x="5" y="16.5" width="5" height="1.01" fill="currentColor" />
      <rect x="6" y="17.5" width="3" height="1.01" fill="currentColor" />
    </g>
  </svg></span>
}
