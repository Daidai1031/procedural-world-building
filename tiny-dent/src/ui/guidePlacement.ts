export interface GuideRect { left: number; top: number; width: number; height: number }
type Side = 'left' | 'right' | 'top' | 'bottom'
const right = (r: GuideRect) => r.left + r.width
const bottom = (r: GuideRect) => r.top + r.height
const overlap = (a: GuideRect, b: GuideRect) => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.top, b.top))
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(Math.max(min, max), value))

export function placeGuideCard(target: GuideRect, card: { width: number; height: number }, viewport: { width: number; height: number }, obstacles: GuideRect[], preferred: Side) {
  const margin = 16, gap = 28, topInset = Math.min(72, Math.max(margin, viewport.height - card.height - margin))
  const sides: Side[] = [preferred, ...(['right', 'left', 'bottom', 'top'] as Side[]).filter(side => side !== preferred)]
  const candidates = sides.map((side, index) => {
    const x = side === 'left' ? target.left - gap - card.width : side === 'right' ? right(target) + gap : target.left + (target.width - card.width) / 2
    const y = side === 'top' ? target.top - gap - card.height : side === 'bottom' ? bottom(target) + gap : target.top + (target.height - card.height) / 2
    const rect = { ...card, left: clamp(x, margin, viewport.width - card.width - margin), top: clamp(y, topInset, viewport.height - card.height - margin) }
    const collision = [target, ...obstacles].reduce((sum, obstacle) => sum + overlap(rect, obstacle), 0)
    const shift = Math.abs(rect.left - x) + Math.abs(rect.top - y)
    return { ...rect, score: collision * 1000 + shift + index * 80 }
  })
  const best = candidates.sort((a, b) => a.score - b.score)[0]
  return { left: best.left, top: best.top }
}

export function guideArrow(card: GuideRect, target: GuideRect) {
  const cx = card.left + card.width / 2, cy = card.top + card.height / 2
  const tx = target.left + target.width / 2, ty = target.top + target.height / 2
  const dx = tx - cx, dy = ty - cy
  if (Math.abs(dx) + Math.abs(dy) < 1) return ''
  const fromScale = 1 / Math.max(Math.abs(dx) / (card.width / 2 + 6), Math.abs(dy) / (card.height / 2 + 6))
  const endScale = 1 / Math.max(Math.abs(dx) / (target.width / 2 + 12), Math.abs(dy) / (target.height / 2 + 12))
  const x = cx + dx * fromScale, y = cy + dy * fromScale
  const ex = tx - dx * endScale, ey = ty - dy * endScale
  if (overlap(card, target) > 0 || Math.hypot(ex - x, ey - y) < 8) return ''
  const bend = Math.min(30, Math.hypot(ex - x, ey - y) * 0.12)
  const mx = (x + ex) / 2 - dy / Math.hypot(dx, dy) * bend
  const my = (y + ey) / 2 + dx / Math.hypot(dx, dy) * bend
  const angle = Math.atan2(ey - my, ex - mx)
  const wing = (offset: number) => `${ex - Math.cos(angle + offset) * 10} ${ey - Math.sin(angle + offset) * 10}`
  return `M${x} ${y}Q${mx} ${my} ${ex} ${ey}M${wing(-0.5)}L${ex} ${ey}L${wing(0.5)}`
}
