// Not imported from ./model: the homepage draws the same wordmark and must not bundle the whole cinematic model.
const smoothstep = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k) }

/** Small staggered arrivals and a ripple from the shovel digging, sampled from the shot clock. */
export function letterMotion(index: number, t: number) {
  if (!Number.isFinite(t)) return { y: 0, xScale: 1, yScale: 1, opacity: 1 }
  const elapsed = Math.max(0, t - index * 0.045)
  const spring = Math.exp(-6 * elapsed) * Math.cos(12 * elapsed)
  const ripple = Math.max(0, t - 0.5 - (7 - index) * 0.035)
  const wobble = Math.exp(-12 * ripple) * Math.sin(18 * ripple)
  return { y: 0.2 * spring - 0.035 * wobble,
    xScale: 1 + 0.08 * spring, yScale: 1 - 0.18 * spring,
    opacity: smoothstep((t - index * 0.045) / 0.16) }
}

export function shovelMotion(t: number) {
  const rest = { x: 0, y: 0, angle: 0, squash: 0 }
  if (!Number.isFinite(t) || t <= 0 || t >= 1.6) return rest
  const keys = [
    { at: 0, ...rest },
    { at: 0.25, x: 0.02, y: -0.035, angle: -0.18, squash: 0 },
    { at: 0.48, x: 0.025, y: 0.18, angle: 0.48, squash: 0.04 },
    { at: 0.62, x: 0.015, y: 0.24, angle: 0.58, squash: 0.06 },
    { at: 0.95, x: 0.13, y: -0.1, angle: -0.58, squash: 0 },
    { at: 1.15, x: 0.1, y: -0.07, angle: -0.28, squash: 0 },
    { at: 1.6, ...rest },
  ]
  const end = keys.findIndex(key => key.at >= t)
  const a = keys[end - 1], b = keys[end], u = smoothstep((t - a.at) / (b.at - a.at))
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u,
    angle: a.angle + (b.angle - a.angle) * u, squash: a.squash + (b.squash - a.squash) * u }
}
