import assert from 'node:assert/strict'
import test from 'node:test'
import { cameraMoveAt, evenTurn } from '../src/state/cameraMove'

test('REC-04: a scripted orbit turns once, at an even speed between a gentle start and stop', () => {
  assert.equal(evenTurn(0, 0.1), 0)
  assert.ok(Math.abs(evenTurn(1, 0.1) - 1) < 1e-12)
  const step = (k: number) => evenTurn(k + 0.01, 0.1) - evenTurn(k, 0.1)
  for (const k of [0.2, 0.4, 0.6, 0.8]) assert.ok(Math.abs(step(k) - step(0.5)) < 1e-12, 'even in the middle')
  assert.ok(step(0) < step(0.5) / 5 && step(0.99) < step(0.5) / 5, 'slow at both ends')
  for (let k = 0; k < 1; k += 0.01) assert.ok(evenTurn(k + 0.01, 0.1) >= evenTurn(k, 0.1), 'never turns back')
})

test('REC-04: the level orbit ends level with the equator, the rising one 35° above it', () => {
  const level = cameraMoveAt({ kind: 'orbit', seconds: 20, startedAt: 0, azimuth: 1, polar: 0.6 }, 20)
  assert.ok(level.done && Math.abs(level.polar - Math.PI / 2) < 1e-9 && Math.abs(level.azimuth - (1 + 2 * Math.PI)) < 1e-9)
  const rise = cameraMoveAt({ kind: 'rise', seconds: 20, startedAt: 0, azimuth: 0, polar: Math.PI / 2 }, 20)
  assert.ok(Math.abs(rise.polar - (Math.PI / 2 - 35 * Math.PI / 180)) < 1e-9)
})
