// The hero title: the opening shot's wordmark (A01-00) drawn by the same code, letters dropping in one after another and the
// shovel digging out the final t, without the shatter that follows it in the film. It runs once, then rests on the finished word.
// The h1 keeps its real text, hidden, for readers and search.
import { drawWordmark } from '../../tiny-dent/src/cinematic/wordmark'

const canvas = document.querySelector('.hero-wordmark-canvas')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const DELAY = 0.35 // seconds after the font is ready
const END = 1.9 // the wordmark's motion is over by here (the shovel's last key is 1.6 s)

if (canvas) document.fonts.load('400 260px "Black Ops One"').then(start, () => {})

function start() {
  const width = 1500, height = 400
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const context = canvas.getContext('2d')
  const draw = t => {
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawWordmark(context, width, height, t)
  }
  canvas.dataset.ready = ''
  if (reducedMotion) { draw(Infinity); return }
  const begin = performance.now()
  const frame = now => {
    const t = (now - begin) / 1000 - DELAY
    if (t >= END) { draw(Infinity); return }
    if (t > 0) draw(t)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
