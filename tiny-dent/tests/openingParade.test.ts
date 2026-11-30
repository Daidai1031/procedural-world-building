import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Mesh, Quaternion, Raycaster, Vector3 } from 'three'
import { createOpeningParade, openingArrival, openingIntro, openingCraterLane, openingResidents, openingRobots, openingPlanetRadius, openingRelief, openingRollAxis } from '../src/render/models/openingParade'
import { createRobot } from '../src/render/models/robots'

test('opening signature cues fire once when their actions start, and stay silent before the title or during exit', () => {
  const parade = createOpeningParade()
  const heard: string[] = []
  const cue = (kind: 'facet' | 'cairn') => {
    assert.ok(parade.residents.find(r => r.kind === kind)!.model.action(), 'the sound belongs to a running action')
    heard.push(kind)
  }
  const step = (time: number, still = false, walking = true) => {
    parade.setIntro(time)
    parade.update(time, 0.05, still, walking, cue)
  }
  try {
    step(openingIntro.ui - 0.1)
    assert.deepEqual(heard, [])
    step(openingIntro.ui)
    step(openingIntro.ui + 1.6)
    assert.deepEqual(heard, ['facet'])
    step(openingIntro.ui + 1.65)
    assert.deepEqual(heard, ['facet'], 'do not repeat the sound on every animation frame')
    step(openingIntro.ui + 5.6)
    assert.deepEqual(heard, ['facet', 'cairn'])
    step(openingIntro.ui + 60, true)
    step(openingIntro.ui + 120, false, false)
    assert.deepEqual(heard, ['facet', 'cairn'])
  } finally { parade.dispose() }
})

const transforms = (root: ReturnType<typeof createOpeningParade>['object']) => {
  root.updateMatrixWorld(true)
  const values: number[][] = []
  root.traverseVisible(child => { if (child instanceof Mesh) values.push([...child.matrixWorld.elements]) })
  return values
}

// Heading in the ground plane: actors tilt with the planet's normal, so their raw forward vector climbs or dips.
const heading = (front: Vector3) => front.setY(0).normalize()
const center = new Vector3(0, -openingPlanetRadius, 0)
/** Away from where the party heads, which is also the way the rock rolls. */
const behind = openingRollAxis.clone().cross(new Vector3(0, 1, 0))
const back = (p: Vector3) => p.dot(behind)
/** Sideways offset of a point from the roll axis's plane. It never changes as the planet rolls. */
const lane = (p: Vector3) => -p.clone().sub(center).dot(openingRollAxis)
const inCraterLane = (p: Vector3) => Math.abs(lane(p) - openingCraterLane.side) < openingCraterLane.halfWidth

test('the larger Drifter leads a loose wedge: residents behind on his left, robots further back on his right', () => {
  const parade = createOpeningParade()
  assert.deepEqual(openingResidents, ['sentinel', 'facet', 'cairn'])
  assert.deepEqual(openingRobots, ['miner', 'gardener', 'builder'])
  assert.deepEqual(parade.actors.map(actor => actor.name), [...openingResidents, 'drifter', ...openingRobots])
  const heroX = parade.hero.node.position.x
  assert.ok(parade.residents.every(actor => actor.node.position.x < heroX))
  assert.ok(parade.robots.every(actor => actor.node.position.x > heroX))
  assert.ok([...parade.residents, ...parade.robots].every(actor => actor.node.position.z < parade.hero.node.position.z))
  const lead = back(parade.hero.node.position)
  const residentsBack = Math.max(...parade.residents.map(r => back(r.node.position)))
  assert.ok(parade.residents.every(r => back(r.node.position) > lead + 1), 'residents follow behind the Drifter')
  const [miner, gardener, builder] = parade.robots
  assert.ok(back(miner.node.position) > residentsBack + 1 && back(gardener.node.position) > residentsBack + 1, 'the left two robots trail further back than the residents')
  assert.ok(back(builder.node.position) > lead + 1 && back(builder.node.position) < back(miner.node.position), 'the right robot is nearer than the others but still behind the Drifter')
  const heroHeight = new Box3().setFromObject(parade.hero.node).getSize(new Vector3()).y
  for (const actor of [...parade.residents, ...parade.robots]) {
    const height = new Box3().setFromObject(actor.node).getSize(new Vector3()).y
    assert.ok(heroHeight > height * 1.6, `${actor.node.name} stays smaller than the hero`)
  }
  for (const { model } of parade.residents) {
    assert.equal(model.look.variant, 0)
    assert.equal(model.look.color, 0)
    assert.equal(model.look.size, 1)
  }
  parade.dispose()
})

test('the performers keep their places and face the way the party heads while all three robot tools animate', () => {
  const parade = createOpeningParade()
  const x = parade.actors.map(actor => actor.position.x)
  const initial = parade.robots.map(robot => transforms(robot.model.object))
  for (let tick = 1; tick <= 30; tick++) parade.update(tick / 60, 1 / 60)
  assert.deepEqual(parade.actors.map(actor => actor.position.x), x)
  parade.object.updateMatrixWorld(true)
  for (const { model } of parade.residents) {
    const front = heading(new Vector3(0, 0, 1).applyQuaternion(model.rig.act.getWorldQuaternion(new Quaternion())))
    assert.ok(front.x < -0.3 && front.z > 0.8, `resident faces the viewer and a little left: ${front.toArray()}`)
  }
  parade.robots.forEach((robot, index) => {
    const front = heading(new Vector3(1, 0, 0).applyQuaternion(robot.model.object.getWorldQuaternion(new Quaternion())))
    // The right-most robot turns further left, toward the Drifter.
    if (robot.role === 'builder') assert.ok(front.x < -0.7 && front.z > 0.3, `builder turns toward the Drifter: ${front.toArray()}`)
    else assert.ok(front.x < -0.3 && front.z > 0.8, `${robot.role} faces the viewer and a little left: ${front.toArray()}`)
    assert.notDeepEqual(transforms(robot.model.object), initial[index], `${robot.role}'s tool moves`)
  })
  parade.dispose()
})

test('the rocky planet rolls back under the party continuously and repeats after a full revolution', () => {
  const parade = createOpeningParade()
  const top = () => {
    parade.object.updateMatrixWorld(true)
    return new Vector3(0, openingPlanetRadius, 0).applyMatrix4(parade.planet.matrixWorld)
  }
  const start = top()
  parade.update(0.2, 0.2)
  const before = top()
  parade.update(0.6, 0.4)
  assert.ok(back(top()) > back(before), 'the surface under the actors moves away from where they head')
  parade.update(2 * Math.PI * openingPlanetRadius / 0.8, 0.016)
  assert.ok(top().distanceTo(start) < 1e-8, 'the spherical surface loops without a tile edge')
  assert.equal(parade.planet.children.length, 1, 'only the rock surface remains')
  assert.equal(parade.planet.children[0].name, 'rock-surface')
  assert.ok(parade.context.children.every(child => child === parade.planet || child instanceof Mesh && child.name.endsWith('-contact-shadow') || parade.actors.some(actor => actor === child)))
  parade.dispose()
})

test('reduced motion holds the cast and all scenery still', () => {
  const parade = createOpeningParade()
  parade.update(40, 0.016, true)
  const before = transforms(parade.object)
  parade.update(90, 0.05, true)
  assert.deepEqual(transforms(parade.object), before)
  assert.ok(parade.planet.quaternion.equals(new Quaternion()))
  assert.equal(parade.hero.model.clip, 'idle')
  parade.dispose()
})

test('the title fade does not dim robot finishes used elsewhere in the game', () => {
  const other = createRobot.miner()
  const materials = new Map()
  other.object.traverse(child => { if (child instanceof Mesh) materials.set(child.material, child.material.opacity) })
  const parade = createOpeningParade()
  parade.fade(0.2)
  materials.forEach((opacity, material) => assert.equal(material.opacity, opacity))
  parade.fade(1)
  parade.dispose()
  materials.forEach((opacity, material) => assert.equal(material.opacity, opacity))
  other.dispose()
})

test('the same visible hero hands off to setup while only the rock planet and companions fade', () => {
  const parade = createOpeningParade()
  parade.update(0.5, 0.016)
  assert.equal(parade.hero.model.clip, 'walk')
  const hero = parade.hero.model
  parade.update(0.6, 0.016, false, false)
  assert.equal(hero.clip, 'idle')
  parade.fade(0)
  hero.object.traverse(child => { if (child instanceof Mesh) assert.ok(child.material.opacity > 0) })
  assert.equal(parade.hero.model, hero)
  parade.dispose()
})

test('the faceted rock mesh follows the surface the performers are grounded on, wherever they walk', () => {
  const parade = createOpeningParade()
  const ray = new Raycaster(), down = new Vector3(0, -1, 0)
  for (const time of [0, 7, 31]) {
    parade.update(time, 1 / 30)
    parade.object.updateMatrixWorld(true)
    // Crater bowls curve faster than a facet; they stay in their own lane, which no foot enters.
    for (let x = -8; x <= 6; x += 0.7) for (let z = -5; z <= 2; z += 0.25) {
      if (inCraterLane(new Vector3(x, 0, z))) continue
      ray.set(new Vector3(x, 16, z), down)
      const hit = ray.intersectObject(parade.terrain, false)[0]
      const error = hit.point.y - parade.surfaceY(x, z)
      assert.ok(Math.abs(error) < 0.008, `mesh and surface differ by ${error} at ${x}, ${z}, t=${time}`)
    }
  }
  parade.dispose()
})

test('no crater reaches outside its lane, all the way round the planet', () => {
  const grain = (x: number, y: number, z: number) =>
    Math.sin(x * 31 + y * 23) * Math.cos(z * 27 - x * 13) * 0.035 + Math.sin(z * 9 + y * 6) * 0.025
  const side = openingRollAxis.clone().negate()
  for (let offset = -8; offset <= 8; offset += 0.1) {
    if (Math.abs(offset - openingCraterLane.side) < openingCraterLane.halfWidth) continue
    const ring = Math.sqrt(openingPlanetRadius ** 2 - offset * offset)
    for (let angle = 0; angle < 2 * Math.PI; angle += 0.01) {
      const n = new Vector3(0, ring * Math.cos(angle), 0).addScaledVector(behind, ring * Math.sin(angle)).addScaledVector(side, offset).normalize()
      const dent = openingRelief(n.x, n.y, n.z) - grain(n.x, n.y, n.z)
      assert.ok(Math.abs(dent) < 0.002, `crater relief ${dent} at offset=${offset}, angle=${angle}`)
    }
  }
})

test('every performer has a planted foot or tool on the actual rotating terrain throughout its gait', () => {
  const parade = createOpeningParade()
  const vertex = new Vector3()
  for (const time of [0, 0.15, 0.35, 0.6, 1.1, 1.6, 2.2, 10, 40, 90]) {
    parade.update(time, 1 / 30)
    parade.object.updateMatrixWorld(true)
    for (const contact of parade.contacts) {
      // The lowest sole vertex measured against the rock directly beneath it, whichever vertex that is.
      let closest = Infinity
      for (const sole of contact.activeSoles) for (const mesh of sole) {
        const positions = mesh.geometry.getAttribute('position')
        for (let i = 0; i < positions.count; i++) {
          vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
          if (vertex.y - (Math.sqrt(openingPlanetRadius ** 2 - vertex.x ** 2 - vertex.z ** 2) - openingPlanetRadius) > 0.25) continue
          assert.ok(!inCraterLane(vertex), `${contact.actor.name} steps into the crater lane at ${lane(vertex)}, t=${time}`)
          closest = Math.min(closest, vertex.y - parade.surfaceY(vertex.x, vertex.z))
        }
      }
      assert.ok(closest > -0.004, `${contact.actor.name} must not penetrate: ${closest} at ${time}`)
      assert.ok(closest < 0.012, `${contact.actor.name} must not float: ${closest} at ${time}`)
    }
  }
  parade.dispose()
})

test('the Drifter floats in, centered and high, then lands before the followers arrive one by one', () => {
  const parade = createOpeningParade()
  const grounded = (intro: number) => { parade.setIntro(intro); parade.update(50, 1 / 60); parade.object.updateMatrixWorld(true); return parade.hero.node.position.clone() }
  const finished = grounded(Infinity)
  const early = grounded(0.2), held = grounded(openingIntro.hold), mid = grounded(2.6), landed = grounded(openingIntro.land + 0.01)
  assert.ok(early.y - finished.y > 5, 'he starts high above the planet, out of the way of the close-up')
  assert.ok(Math.abs(held.y - early.y) < 0.6, 'he hovers while the camera holds on him')
  assert.ok(held.y > mid.y && mid.y > landed.y, 'he then descends')
  assert.ok(landed.distanceTo(finished) < 0.05, 'he lands on his spot')
  assert.equal(parade.hero.model.clip, 'walk', 'he walks once he is down')
  parade.setIntro(1)
  parade.update(50, 1 / 60)
  assert.equal(parade.hero.model.clip, 'drift', 'he floats while in the air')
  assert.ok(parade.actors.filter(a => a !== parade.hero.node).every(a => a.scale.x < 0.01), 'nobody else is there yet (drawn at a vanishing scale)')
  const seen: string[] = []
  for (let time = openingIntro.followFrom; time < openingIntro.ui; time += 0.05) {
    parade.setIntro(time)
    parade.update(50, 0.05)
    for (const actor of parade.actors) if (actor !== parade.hero.node && actor.scale.x > 0.01 && !seen.includes(actor.name)) seen.push(actor.name)
  }
  assert.deepEqual(seen, [...openingArrival], 'followers appear in the arrival order')
  const lastStart = openingIntro.followFrom + (openingArrival.length - 1) * openingIntro.gap
  assert.ok(openingIntro.ui >= lastStart, 'the title waits for the last arrival to start')
  parade.setIntro(lastStart + openingIntro.pop + 0.05)
  parade.update(50, 0.05)
  assert.ok(parade.actors.every(a => a === parade.hero.node || Math.abs(a.scale.x - 1) < 0.01), 'everyone ends at full size')
  parade.dispose()
})

test('the hand-off to setup starts from the grounded pose, not the float or squash', () => {
  const parade = createOpeningParade()
  const pose = (intro: number) => { parade.setIntro(intro); parade.update(50, 1 / 60); return [parade.hero.at.clone(), parade.hero.groundedRotation.clone()] as const }
  const [settledAt, settledQ] = pose(openingIntro.land + 0.05)
  const [finishedAt, finishedQ] = pose(Infinity)
  // The gait is still settling, so allow a footstep's worth of difference; a float or lean would be far larger.
  assert.ok(settledAt.distanceTo(finishedAt) < 0.2, `grounded position differs by ${settledAt.distanceTo(finishedAt)}`)
  assert.ok(settledQ.angleTo(finishedQ) < 1e-6, 'no lean in the grounded rotation')
  parade.dispose()
})
