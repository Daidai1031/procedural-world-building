import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { solveStageShot, type StageActor, type StageOptions } from '../src/views/stageFraming'
import type { Vec3 } from '../src/systems/geometry'

// A smooth ball of radius 2. The surface view is the middle column of the page, about as wide as it is tall (0.96 in
// the game window), with the surface camera's field of view; the Drifter is staged at 0.72 of its 0.38 height.
const options: StageOptions = { fov: 68, aspect: 0.96, drifterHeight: 0.38 * 0.72, floor: () => 2.05 }
const onBall = (north: number, east = 0): Vec3 => {
  const p = new Vector3(Math.sin(east) * Math.cos(north), Math.cos(east) * Math.cos(north), Math.sin(north)).setLength(2)
  return p.toArray() as Vec3
}

// What a player would see through the solved shot, worked out here on its own: each figure is a box on screen from its
// feet to its head (the Drifter 0.45 of its height to either side, an actor 0.26 tall and 0.4 to either side), and
// a point counts as hidden when a nearer box covers it.
function covered(camera: PerspectiveCamera, base: Vec3, height: number, breadth: number, mark: Vector3) {
  const up = new Vector3(...base).normalize()
  const middle = new Vector3(...base).addScaledVector(up, height / 2)
  if (camera.position.distanceTo(middle) >= camera.position.distanceTo(mark)) return false
  const f = new Vector3(...base).project(camera), t = new Vector3(...base).addScaledVector(up, height).project(camera)
  const p = mark.clone().project(camera)
  const tall = Math.abs(t.y - f.y)
  return Math.abs((p.x - (f.x + t.x) / 2) * options.aspect) < tall * breadth && p.y < Math.max(t.y, f.y) && p.y > Math.min(t.y, f.y)
}
function seen(shot: NonNullable<ReturnType<typeof solveStageShot>>, feet: Vec3, actors: StageActor[]) {
  const camera = new PerspectiveCamera(options.fov, options.aspect, 0.01, 50)
  camera.position.set(...shot.position)
  camera.up.copy(camera.position.clone().normalize())
  camera.lookAt(new Vector3(...shot.target))
  camera.updateMatrixWorld()
  const frame = (point: Vector3) => { const p = point.clone().project(camera); return p.z < 1 && Math.abs(p.x) <= 0.82 && Math.abs(p.y) <= 0.78 }
  const drifterMarks = [0.1, 0.9].map(share => new Vector3(...feet).addScaledVector(new Vector3(...feet).normalize(), options.drifterHeight * share))
  const drifterInFrame = drifterMarks.every(frame)
  const drifterHidden = drifterMarks.some(mark => actors.some(actor => covered(camera, actor[0], 0.26, 0.4, mark)))
  const views = actors.map((actor, index) => {
    const marks = actor.flatMap(point => [0.04, 0.2].map(height => new Vector3(...point).addScaledVector(new Vector3(...point).normalize(), height)))
    return {
      inFrame: marks.every(frame),
      tooNear: marks.some(mark => camera.position.distanceTo(mark) < 0.4),
      hiddenByDrifter: marks.some(mark => covered(camera, feet, options.drifterHeight, 0.45, mark)),
      hiddenByActor: marks.some(mark => actors.some((other, at) => at !== index && covered(camera, other[0], 0.26, 0.4, mark))),
    }
  })
  return { drifterInFrame, drifterHidden, views }
}

const cases: { name: string; feet: Vec3; actors: StageActor[] }[] = [
  // The follow camera's worst case: he and the Sentinel stand straight ahead of the Drifter, in one line.
  { name: 'in a line ahead', feet: onBall(0), actors: [[onBall(0.12)], [onBall(0.2)]] },
  // The Drifter stands between him and the cart.
  { name: 'Drifter in the middle', feet: onBall(0), actors: [[onBall(0.12)], [onBall(-0.2, 0.05)]] },
  // Right beside him, 0.2 apart (a landing puts the Drifter at least 0.18 from him).
  { name: 'right beside him', feet: onBall(0), actors: [[onBall(0.1)]] },
  // Digging: his head leans 0.13 toward the Drifter, over the ground between them.
  { name: 'leaning toward the Drifter', feet: onBall(0), actors: [[onBall(0.125), onBall(0.06)]] },
  // Loading: the Sentinel holds him between him and the cart, all three in a row, as far apart as in the game (it
  // holds him from 0.14, the cart loads from 0.15).
  { name: 'Sentinel between him and the cart', feet: onBall(0), actors: [[onBall(0.15)], [onBall(0.225)], [onBall(0.3)]] },
  // A Sentinel walking up between the Drifter and him, as one does when it is called from behind the Drifter.
  { name: 'a Sentinel walking up past the Drifter', feet: onBall(0), actors: [[onBall(0.2, -0.1)], [onBall(0.06, 0.03), onBall(0.1, -0.02)]] },
  // He, a Sentinel holding him, and the cart, around a Drifter standing among them.
  { name: 'a crowd around the Drifter', feet: onBall(0), actors: [[onBall(0.1, 0.06)], [onBall(0.16, 0.02)], [onBall(-0.05, 0.25)]] },
]

for (const { name, feet, actors } of cases) {
  test(`Scene framing (${name}): the Drifter and every actor are in frame, and nobody is hidden`, () => {
    const shot = solveStageShot(feet, actors, options)
    assert.ok(shot)
    assert.equal(shot.misses, 0)
    const { drifterInFrame, drifterHidden, views } = seen(shot, feet, actors)
    assert.ok(drifterInFrame, 'the Drifter watches from inside the picture')
    assert.ok(!drifterHidden, 'and no actor stands in front of it')
    for (const view of views) {
      assert.ok(view.inFrame, 'in frame')
      assert.ok(!view.tooNear, 'not so near the camera that it fills the picture')
      assert.ok(!view.hiddenByDrifter, 'not behind the Drifter')
      assert.ok(!view.hiddenByActor, 'not behind another actor')
    }
    assert.ok(Math.hypot(...shot.position) >= options.floor(shot.position) - 1e-9, 'the camera stays above the ground')
  })
}

test('Scene framing: nothing to frame gives no shot', () => {
  assert.equal(solveStageShot(onBall(0), [], options), null)
})

test('Scene framing: the rover is big, so the camera keeps further from it than from a small figure', () => {
  // As in the game: he stands 0.25 from the Drifter, the rover loads him from 0.15 beyond, its middle 0.31 further.
  const feet = onBall(0), him: Vec3 = onBall(0.125), rover: Vec3 = onBall(0.3)
  const rules = { reach: 0.31, height: 0.43 }
  const shot = solveStageShot(feet, [[him], [rover]], options, [undefined, rules])
  assert.ok(shot)
  assert.equal(shot.misses, 0)
  const away = new Vector3(...shot.position).distanceTo(new Vector3(...rover).addScaledVector(new Vector3(...rover).normalize(), 0.2))
  assert.ok(away >= 0.4 + rules.reach - 1e-9, `the camera is ${away.toFixed(2)} from the rover`)
})
