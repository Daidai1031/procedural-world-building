import { shovelRects } from '../ui/kit/shovelRects'
import { letterMotion, shovelMotion } from './titleMotion'

/** Match the homepage's Black Ops One wordmark and its shovel-shaped final t. */
export function drawWordmark(context: CanvasRenderingContext2D, width: number, height: number, t = Infinity) {
  const size = 260, ink = '#353632'
  context.font = `400 ${size}px "Black Ops One"`
  context.letterSpacing = `${-0.015 * size}px`
  context.textAlign = 'left'; context.textBaseline = 'alphabetic'
  const prefix = context.measureText('Tiny Den').width
  const letter = context.measureText('t').width
  const total = prefix + letter + (0.6237 - 0.44 - 0.11) * size
  const left = (width - total) / 2, baseline = height / 2 + size * 0.35
  context.fillStyle = ink
  const word = 'Tiny Den'
  for (let i = 0; i < word.length; i++) {
    const motion = letterMotion(i, t)
    const offset = context.measureText(word.slice(0, i)).width
    const letterWidth = context.measureText(word[i]).width
    context.save()
    context.translate(left + offset + letterWidth / 2, baseline + motion.y * size)
    context.scale(motion.xScale, motion.yScale)
    context.globalAlpha = motion.opacity
    context.fillText(word[i], -letterWidth / 2, 0)
    context.restore()
  }
  const shovel = shovelMotion(t)
  context.save()
  context.translate(left + prefix + letter - 0.44 * size, baseline - 0.74 * size)
  context.translate(shovel.x * size, shovel.y * size)
  context.translate(0.312 * size, 0.095 * size)
  context.rotate(shovel.angle)
  context.scale(1 + shovel.squash, 1 - shovel.squash)
  context.translate(-0.312 * size, -0.095 * size)
  context.scale(0.79 * size / 19, 0.79 * size / 19)
  context.translate(7.5, 2.28); context.rotate(9 * Math.PI / 180); context.translate(-7.5, -2.28)
  for (const [x, y, w, h, fill] of shovelRects) {
    context.fillStyle = fill === 'currentColor' ? ink : fill
    context.fillRect(x, y, w, h)
  }
  context.restore()
}
