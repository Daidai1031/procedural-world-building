import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { stepBurrowMotion } from '../src/views/burrowMotion'
import { tuning } from '../src/config/tuning'

const near = tuning.residents.look.walk.near
const mouth = new Vector3(0.4, 2.12, 0)
const pocket = new Vector3(0, 1.4, 0)

test('a peeking resident stays on its tunnel through repeated rise and retreat cycles', () => {
  for (const fps of [30, 60, 144]) {
    const shown = mouth.clone().lerp(pocket, 0.82)
    let inTunnel = true
    let groundSteps = 0
    for (let cycle = 0; cycle < 4; cycle++) {
      for (const depth of [0.1, 0.82]) {
        const goal = mouth.clone().lerp(pocket, depth)
        for (let frame = 0; frame < fps * 2; frame++) {
          const before = shown.distanceTo(goal)
          inTunnel = stepBurrowMotion(shown, goal, mouth, inTunnel, true, near, 12 / fps, () => { groundSteps++ })
          assert.ok(shown.distanceTo(goal) <= before + 1e-12)
        }
        assert.ok(shown.distanceTo(goal) < 1e-8)
      }
    }
    assert.equal(groundSteps, 0)
  }
})

test('a slanted tunnel keeps its mode when a peek crosses the mouth height threshold', () => {
  const shown = mouth.clone().lerp(pocket, 0.1)
  assert.ok(mouth.length() - shown.length() < near)
  assert.ok(shown.distanceTo(mouth) > near)
  const goal = mouth.clone().lerp(pocket, 0.82)
  let groundSteps = 0
  const inTunnel = stepBurrowMotion(shown, goal, mouth, true, true, near, 0.2, () => { groundSteps++ })
  assert.equal(inTunnel, true)
  assert.equal(groundSteps, 0)
})

test('a resident exits once to follow a visitor and reenters once on returning home', () => {
  const shown = mouth.clone().lerp(pocket, 0.82)
  const outside = new Vector3(0.8, 2, 0)
  const home = shown.clone()
  let inTunnel = true
  let groundSteps = 0
  const walk = (goal: Vector3) => { groundSteps++; shown.lerp(goal, 0.2) }
  for (let frame = 0; frame < 180; frame++) {
    inTunnel = stepBurrowMotion(shown, outside, mouth, inTunnel, false, near, 0.2, walk)
  }
  assert.equal(inTunnel, false)
  assert.ok(groundSteps > 0)
  assert.ok(shown.distanceTo(outside) < 1e-8)
  for (let frame = 0; frame < 180; frame++) {
    inTunnel = stepBurrowMotion(shown, home, mouth, inTunnel, true, near, 0.2, walk)
  }
  assert.equal(inTunnel, true)
  assert.ok(shown.distanceTo(home) < 1e-8)
  const afterEntry = groundSteps
  for (let frame = 0; frame < 180; frame++) {
    inTunnel = stepBurrowMotion(shown, home, mouth, inTunnel, true, near, 0.2, walk)
  }
  assert.equal(groundSteps, afterEntry)
})
