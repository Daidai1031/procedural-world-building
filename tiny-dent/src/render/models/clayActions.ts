import { Vector3 } from 'three'
import type { ClayKind } from '../../content/residentGuide'
import { ease } from './clayResidents'
import type { ClayRig } from './clayModels'

// D-095: the emotion actions of docs/boards/creatures-clay.html (ACTIONS), ported line for line. Each runs for `dur`
// seconds on top of the idle pose. `k` is 0..1 through it; `t` is the stop-motion clock (twelve frames a second),
// `real` the smooth one; `w` rises and falls at the ends.

export interface ClayAction {
  dur: number
  run(c: ClayRig, k: number, t: number, real: number): void
  end?(c: ClayRig): void
}

const win = (k: number, a = 0.15) => Math.min(ease(k / a), ease((1 - k) / a))

/** Each seam opens after takeoff and closes later up the stack. Caps keep their rigid shape. */
export function capHop(c: ClayRig, k: number, weight = 1) {
  const flight = Math.max(0, Math.min(1, (k - 0.12) / 0.6))
  c.act.position.y = 4 * flight * (1 - flight) * 0.5 * weight
  const crouch = k < 0.12 ? Math.sin(k / 0.12 * Math.PI) : 0
  const landing = k > 0.72 ? Math.sin((k - 0.72) / 0.28 * Math.PI) * Math.exp(-(k - 0.72) * 10) : 0
  c.body.position.y = c.by - (crouch * 0.045 + landing * 0.035) * weight
  c.legs.forEach(l => { l.scale.y = Math.min(l.scale.y, 1 - (crouch * 0.25 + landing * 0.2) * weight) })
  let lift = 0
  c.wobble!.forEach((cp, i) => {
    const u = Math.max(0, Math.min(1, (k - 0.12 - i * 0.018) / 0.72))
    const opening = Math.sin(u * Math.PI) ** 2
    if (i > 0) lift += opening * 0.11 * weight
    cp.g.position.copy(cp.rest)
    cp.g.position.y += lift
    cp.g.position.x += Math.sin(i * 1.9) * opening * 0.012 * weight
    cp.g.rotation.set(Math.sin(i * 1.3) * opening * 0.035 * weight, 0, Math.sin(i * 2.1) * opening * 0.055 * weight)
  })
}

export const ACTIONS: Record<ClayKind, Record<string, ClayAction>> = {
  facet: {
    happy: { dur: 1.8, run(c, k) { const b = Math.abs(Math.sin(k * Math.PI * 3)); c.act.position.y = b * 0.2; c.act.scale.set(1 + (1 - b) * 0.06 * win(k), 1 - (1 - b) * 0.1 * win(k), 1); c.eyes.forEach(e => e.lid.scale.y = 0.35) } },
    lonely: { dur: 3.4, run(c, k) { const w = win(k, 0.2); c.act.rotation.y = Math.sin(k * Math.PI * 3) * 0.7 * w; c.body.rotation.x = 0.16 * w; c.eyes.forEach(e => { e.pupil.position.x = Math.sin(k * Math.PI * 3) * e.r * 0.5; e.lid.scale.y = 0.75 }) },
      end(c) { c.body.rotation.x = 0 } },
    tired: { dur: 3.4, run(c, k, t) { const w = win(k, 0.2); c.legs.forEach(l => l.scale.y = 1 - 0.55 * w); c.body.position.y = c.by - 0.1 * w; c.act.scale.y = 1 + Math.sin(t * 2.4) * 0.03 * w; c.eyes.forEach(e => e.lid.scale.y = 1 - 0.65 * w) } },
  },
  sentinel: {
    patrol: { dur: 4.2, run(c, k) {
      const w = win(k, 0.12)
      c.legs.forEach(l => l.scale.y = Math.max(0.01, 1 - w))
      const x = Math.sin(k * Math.PI * 2) * 0.55 * w
      if (c.nail) {
        // A nail cannot roll: it pogo-hops along its beat on the tip, legs tucked up.
        const hop = Math.abs(Math.sin(k * Math.PI * 7))
        c.act.position.x = x; c.body.position.y = c.by + hop * 0.22 * w - 0.06 * w; c.spin!.rotation.z = Math.cos(k * Math.PI * 2) * -0.18 * w
        return
      }
      const a = -x / c.edgeR!
      c.act.position.x = x; c.spin!.rotation.z = a
      // A square nut thumps from face to face; a hex nut rolls almost smoothly.
      const bump = Math.abs(Math.sin(a * c.sides! / 2))
      c.body.position.y = c.by + (c.sides === 4 ? -0.33 + 0.12 * bump : -0.19 - 0.06 * bump) * w },
      end(c) { c.spin!.rotation.z = 0 } },
    tune: { dur: 2.2, run(c, k) { c.bolt!.rotation.y = ease(k) * Math.PI * 6; c.act.position.y = Math.abs(Math.sin(k * Math.PI * 4)) * 0.05; c.eyes[0].lid.scale.y = 0.55 }, end(c) { c.bolt!.rotation.y = 0 } },
    angry: { dur: 1.8, run(c, k, _t, real) { const w = win(k, 0.1); c.spin!.rotation.z = Math.sin(real * 45) * 0.1 * w; c.act.position.x = Math.sin(real * 60) * 0.015 * w; c.eyes[0].lid.scale.y = 1 - 0.55 * w }, end(c) { c.spin!.rotation.z = 0 } },
  },
  cairn: {
    excited: { dur: 2.0, run(c, k) {
      if (k < 0.6) { const kk = k / 0.6; c.act.rotation.y = ease(kk) * Math.PI * 4; c.wobble!.forEach((cp, i) => cp.g.rotation.z = Math.sin(kk * 30 + i * 2) * 0.12) }
      else { c.act.rotation.y = 0; capHop(c, (k - 0.6) / 0.4) }
      c.eyes.forEach(e => e.lid.scale.y = 0.4) },
      end(c) { c.body.position.y = c.by; c.wobble!.forEach(cp => { cp.g.position.copy(cp.rest); cp.g.rotation.set(0, 0, 0) }) } },
    sad: { dur: 4, run(c, k) {
      const top = c.top!, fall = ease(k / 0.18), back = ease((k - 0.6) / 0.35)
      const ground = new Vector3(0.48, -0.17, 0.16)
      const p = top.rest.clone().lerp(ground, fall)
      if (k > 0.6) { p.copy(ground).lerp(top.rest, back); p.y += Math.sin(back * Math.PI) * 0.25 }
      top.g.position.copy(p); top.g.rotation.z = -1.3 * (k > 0.6 ? 1 - back : fall)
      c.eyes.forEach(e => { e.lid.scale.y = 0.55; e.pupil.position.y = -e.r * 0.2 }) },
      end(c) { c.top!.g.position.copy(c.top!.rest); c.top!.g.rotation.z = 0; c.eyes.forEach(e => e.pupil.position.y = 0) } },
  },
  moss: {
    roll: { dur: 3.6, run(c, k) {
      const w = win(k, 0.1), cy = c.cy!
      c.legs.forEach(l => l.scale.y = Math.max(0.01, 1 - w))
      const x = Math.sin(k * Math.PI * 2) * 0.5 * w, th = -x / 0.4
      c.act.rotation.z = th; c.act.position.set(x + cy * Math.sin(th), cy - cy * Math.cos(th) - 0.1 * w, 0) } },
    cold: { dur: 2.6, run(c, k, _t, real) { const w = win(k, 0.15); c.body.scale.set(1 + 0.12 * w, 1 + 0.12 * w, 1 + 0.12 * w); c.act.position.x = Math.sin(real * 55) * 0.014 * w; c.eyes.forEach(e => e.lid.scale.y = 1 - 0.35 * w) } },
    sleepy: { dur: 4, run(c, k, t) { const w = win(k, 0.2); c.act.rotation.z = 0.22 * w; c.body.scale.set(1 + Math.sin(t * 1.8) * 0.04 * w, 1 - Math.sin(t * 1.8) * 0.03 * w, 1); c.eyes.forEach(e => e.lid.scale.y = Math.max(0.06, 1 - w)) } },
  },
  crystal: {
    shine: { dur: 2.4, run(c, k) { c.crown!.rotation.y = ease(k) * Math.PI * 2; c.crystals!.forEach((g, i) => g.scale.setScalar(1 + Math.abs(Math.sin(k * Math.PI * 4 + i)) * 0.3 * win(k))); c.act.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.08; c.eyes.forEach(e => e.lid.scale.y = 0.4) },
      end(c) { c.crown!.rotation.y = 0; c.crystals!.forEach(g => g.scale.setScalar(1)) } },
    melt: { dur: 5, run(c, k) {
      const m = k < 0.35 ? ease(k / 0.35) : k < 0.65 ? 1 : 1 - ease((k - 0.65) / 0.35)
      c.body.scale.set(1 + 0.55 * m, 1 - 0.85 * m, 1 + 0.55 * m); c.body.position.y = c.by - 0.1 * m
      c.eyes.forEach(e => { e.g.scale.set(1 / (1 + 0.55 * m), 1 / (1 - 0.85 * m) * (1 - 0.25 * m), 1); e.lid.scale.y = 0.6; e.pupil.position.y = -e.r * 0.25 })
      c.legs.forEach(l => l.scale.y = Math.max(0.01, 1 - m)); c.crystals!.forEach(g => g.scale.setScalar(Math.max(0.01, 1 - m)))
      c.puddle!.visible = m > 0.02; c.puddle!.scale.set(0.3 + 0.8 * m, 1, 0.3 + 0.8 * m) },
      end(c) { c.body.scale.set(1, 1, 1); c.body.position.y = c.by; c.eyes.forEach(e => { e.g.scale.set(1, 1, 1); e.pupil.position.y = 0 }); c.crystals!.forEach(g => g.scale.setScalar(1)); c.puddle!.visible = false } },
    vapor: { dur: 4.6, run(c, k) {
      const gone = k < 0.25 ? ease(k / 0.25) : k < 0.6 ? 1 : 1 - ease((k - 0.6) / 0.35)
      c.body.scale.setScalar(Math.max(0.01, 1 - gone)); c.legs.forEach(l => l.scale.y = Math.max(0.01, 1 - gone))
      const spread = k < 0.6 ? ease(k / 0.5) : 1 - ease((k - 0.6) / 0.35)
      c.vaporMat!.opacity = Math.min(0.85, Math.sin(Math.min(1, k / 0.55) * Math.PI) * 0.85 + (k > 0.6 ? Math.sin((k - 0.6) / 0.4 * Math.PI) * 0.5 : 0))
      c.vapor!.forEach(v => { v.m.visible = c.vaporMat!.opacity > 0.02; v.m.position.set(v.dir.x * spread * 0.6 * v.sp, 0.4 + v.dir.y * spread * 0.9 * v.sp + spread * 0.25, v.dir.z * spread * 0.6 * v.sp); v.m.scale.setScalar(0.6 + spread * 0.8) }) },
      end(c) { c.body.scale.setScalar(1); c.vaporMat!.opacity = 0; c.vapor!.forEach(v => v.m.visible = false) } },
    angry: { dur: 1.8, run(c, k, _t, real) { const w = win(k, 0.12); c.crystals!.forEach(g => g.scale.set(1 - 0.2 * w, 1 + 0.6 * w, 1 - 0.2 * w)); c.act.position.x = Math.sin(real * 50) * 0.012 * w; c.eyes.forEach(e => e.lid.scale.y = 1 - 0.5 * w) },
      end(c) { c.crystals!.forEach(g => g.scale.setScalar(1)) } },
  },
}
