// The final t of "Tiny Dent" as the pixel shovel from the title screen (OpeningTitle). The real letter stays in the text,
// invisible, so the name still reads and measures as "Tiny Dent". Sized in em, so it follows the heading's font size.
export const shovelRects = [
  [1, 0.5, 13, 3, '#e8a928'], [6, 3.5, 3, 7.01, 'currentColor'],
  [3, 10.5, 9, 4.01, 'currentColor'], [4, 14.5, 7, 2.01, 'currentColor'],
  [5, 16.5, 5, 1.01, 'currentColor'], [6, 17.5, 3, 1.01, 'currentColor'],
] as const

export function ShovelT() {
  return <span className="opening-title-t">t<svg viewBox="0 0 15 19" shapeRendering="crispEdges" aria-hidden="true">
    <g transform="rotate(9 7.5 2.28)">
      {shovelRects.map(([x, y, width, height, fill], i) => <rect key={i} x={x} y={y} width={width} height={height} fill={fill} />)}
    </g>
  </svg></span>
}
