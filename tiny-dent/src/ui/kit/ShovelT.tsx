// The final t of "Tiny Dent" as the pixel shovel from the title screen (OpeningTitle). The real letter stays in the text,
// invisible, so the name still reads and measures as "Tiny Dent". Sized in em, so it follows the heading's font size.
import { shovelRects } from './shovelRects'

export function ShovelT() {
  return <span className="opening-title-t">t<svg viewBox="0 0 15 19" shapeRendering="crispEdges" aria-hidden="true">
    <g transform="rotate(9 7.5 2.28)">
      {shovelRects.map(([x, y, width, height, fill], i) => <rect key={i} x={x} y={y} width={width} height={height} fill={fill} />)}
    </g>
  </svg></span>
}
