import { PerspectiveCamera, Vector3 } from 'three'
import type { Vec3 } from '../systems/geometry'

// A scene on the surface (the Star Poacher held, a Sentinel coming, the moment after landing beside him) is framed by
// the camera rather than followed from behind the Drifter. The pose is found the way the opening title's stations
// were: try a set of camera places around the Drifter, project every actor and the Drifter through each, and keep the
// nearest place where every actor is in frame and none is hidden, by the Drifter or by another actor.

/** One figure in the scene: the ground points it covers (his feet, and the ground under his head as he leans). */
export type StageActor = readonly Vec3[]

export interface SceneStage {
  /** Changes when the scene changes (a new phase, a new actor): the framing is solved again and a dismissal ends. */
  key: string
  actors: StageActor[]
  /** How big each actor is, by index: its reach to either side and its height. Default: a small figure. The rover
   * is 0.62 long and 0.43 tall, so the camera keeps further from it and it hides more. */
  sizes?: ({ reach: number; height: number } | undefined)[]
  /** A conversation: the one actor is the resident the Drifter talks to. The two are framed face to face, side-on
   * (solveTwoShot), and walking is held instead of ending the scene. */
  talk?: boolean
}

export interface StageShot {
  position: Vec3
  target: Vec3
  /** Where the Drifter should face: the middle of the actors. */
  face: Vec3
  /** How many rules the best place still breaks (0: every actor and the Drifter in frame, nobody hidden). */
  misses: number
}

export interface StageOptions {
  fov: number
  aspect: number
  /** The Drifter's drawn height in world units, as staged (already scaled). */
  drifterHeight: number
  /** The lowest a camera may go at a direction: ground radius plus clearance. */
  floor: (direction: Vec3) => number
  /** Where the camera is now. Among places that break no rule the nearest to it wins, so a scene that moves does
   * not make the camera swing from side to side between solutions (and pass through bad places on the way). */
  current?: Vec3
}

const v = (p: Vec3) => new Vector3(p[0], p[1], p[2])

/** Measured in the game window, 2026-11-29. The Drifter with arms and cape is about 0.38 of its height to either side
 * seen from behind, more from three-quarters; the actors (him, a Sentinel, the cart) stand up to about 0.26 tall. */
const drifterBreadth = 0.45
const actorHeight = 0.26
const actorBreadth = 0.4
/** Room for the covered body's own width around the point checked. */
const room = 0.06
/** No actor nearer the camera than this: closer, it fills the picture and its body runs out of the frame. */
const nearest = 0.4
/** Where on an actor the camera checks it can be seen: near its feet and near its head. */
const markHeights = [0.04, 0.2]

/**
 * A figure standing at `base`, `height` tall and `breadth` of its height to either side, is nearer the camera than
 * `mark` and covers it on screen. On screen the figure is a box from its feet to its head.
 */
export function figureCovers(camera: PerspectiveCamera, base: Vec3, height: number, breadth: number, mark: Vector3, aspect: number) {
  const up = v(base).normalize()
  const middle = v(base).addScaledVector(up, height / 2)
  if (camera.position.distanceTo(middle) >= camera.position.distanceTo(mark)) return false
  const foot = v(base).project(camera), top = v(base).addScaledVector(up, height).project(camera), seen = mark.clone().project(camera)
  const tall = Math.abs(top.y - foot.y)
  const across = Math.abs((seen.x - (foot.x + top.x) / 2) * aspect)
  return across < tall * breadth + room && seen.y < Math.max(top.y, foot.y) + room && seen.y > Math.min(top.y, foot.y) - room
}

/** The Drifter at `feet` covers `mark`. */
export const drifterCovers = (camera: PerspectiveCamera, feet: Vec3, height: number, mark: Vector3, aspect: number) =>
  figureCovers(camera, feet, height, drifterBreadth, mark, aspect)

const inFrame = (p: Vector3) => p.z < 1 && Math.abs(p.x) <= 0.82 && Math.abs(p.y) <= 0.78

/**
 * A conversation: the Drifter at `feet` and a resident at `partner`, seen side-on from a little above, so both stand
 * face to face in the middle of the picture. The Drifter is put on the left when the ground allows; otherwise the side,
 * then a swing toward either of them, is chosen so the hills do not hide the pair. `ground` is the ground radius at a
 * direction.
 */
export function solveTwoShot(feet: Vec3, partner: Vec3, ground: (direction: Vec3) => number, clearance: number): Omit<StageShot, 'misses'> {
  const a = v(feet), b = v(partner)
  const middle = a.clone().add(b).multiplyScalar(0.5)
  const up = middle.clone().normalize()
  const axis = b.clone().sub(a)
  axis.addScaledVector(up, -axis.dot(up))
  if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0).addScaledVector(up, -up.x)
  axis.normalize()
  const gap = a.distanceTo(b)
  const back = Math.max(0.62, gap * 2.1)
  // Aim a little below the heads, so the pair stands in the upper middle and the replies have room underneath.
  const target = middle.clone().addScaledVector(up, 0.06)
  let best: { position: Vector3; score: number } | null = null
  for (const [index, swing] of [0, 0.35, -0.35, 0.7, -0.7].entries()) for (const sign of [1, -1]) {
    // sign 1: looking along -side, the partner is on the right and the Drifter on the left.
    const side = new Vector3().crossVectors(axis, up).multiplyScalar(sign).applyAxisAngle(up, swing)
    const position = middle.clone().addScaledVector(side, back).addScaledVector(up, back * 0.32)
    const floor = ground(position.clone().normalize().toArray() as Vec3) + clearance
    if (position.length() < floor) position.setLength(floor)
    // How much of the line of sight to each of them runs under the ground.
    let blocked = 0
    for (const end of [a, b]) {
      const eye = end.clone().addScaledVector(up, 0.12)
      for (let step = 1; step < 8; step += 1) {
        const point = position.clone().lerp(eye, step / 8)
        if (point.length() < ground(point.clone().normalize().toArray() as Vec3)) blocked += 1
      }
    }
    const score = blocked * 10 + index + (sign < 0 ? 0.5 : 0)
    if (!best || score < best.score) best = { position, score }
  }
  return { position: best!.position.toArray() as Vec3, target: target.toArray() as Vec3, face: partner }
}

export function solveStageShot(feet: Vec3, actors: readonly StageActor[], options: StageOptions, sizes: SceneStage['sizes'] = []): StageShot | null {
  const sized = actors.map((actor, index) => ({ actor, size: sizes[index] })).filter(({ actor }) => actor.length > 0)
  const cast = sized.map(({ actor }) => actor)
  const reachOf = (index: number) => sized[index].size?.reach ?? 0
  const heightOf = (index: number) => Math.max(actorHeight, sized[index].size?.height ?? 0)
  if (!cast.length) return null
  const drifter = v(feet)
  const center = cast.reduce((sum, actor) => sum.add(v(actor[0])), new Vector3()).divideScalar(cast.length)
  const up = center.clone().normalize()
  // Facing the scene from where the Drifter stands; when it stands in the middle of it, any side will do.
  const along = center.clone().sub(drifter)
  along.addScaledVector(up, -along.dot(up))
  if (along.lengthSq() < 1e-6) along.set(0, 1, 0).addScaledVector(up, -up.y)
  if (along.lengthSq() < 1e-6) along.set(1, 0, 0).addScaledVector(up, -up.x)
  along.normalize()
  const side = new Vector3().crossVectors(up, along).normalize()
  const spread = Math.max(0.15, ...cast.flat().map(point => v(point).distanceTo(center)), drifter.distanceTo(center) * 0.5)
  // Look between the scene and the Drifter, at about chest height, so both stay in the picture.
  const target = center.clone().lerp(drifter, 0.3).addScaledVector(up, options.drifterHeight * 0.45)
  const drifterMarks = [0.1, 0.9].map(share => drifter.clone().addScaledVector(drifter.clone().normalize(), options.drifterHeight * share))
  // Each actor is checked at its feet and its head, over every ground point it covers.
  const marks = cast.map(actor => actor.flatMap(point => markHeights.map(height => v(point).addScaledVector(v(point).normalize(), height))))

  const camera = new PerspectiveCamera(options.fov, options.aspect, 0.01, 50)
  let best: { shot: StageShot; score: number } | null = null
  for (const back of [0.5, 0.65, 0.8, 1, 1.25, 1.55].map(step => step + spread)) {
    // Around the Drifter: from behind it, to side-on, to in front of it looking back past the actors at it.
    for (const turn of [0.5, -0.5, 0.8, -0.8, 1.15, -1.15, 1.5, -1.5, 0, 1.85, -1.85, 2.2, -2.2, 2.6, -2.6, Math.PI]) {
      // The ground under this place, read once: rising barely changes the direction (the floor costs a terrain search).
      const ground = drifter.clone().addScaledVector(along, -back * Math.cos(turn)).addScaledVector(side, back * Math.sin(turn))
      const floor = options.floor(ground.clone().normalize().toArray() as Vec3)
      for (const rise of [0.32, 0.5, 0.7, 1]) {
        const position = ground.clone().addScaledVector(up, rise)
        if (position.length() < floor) position.setLength(floor)
        camera.position.copy(position)
        camera.up.copy(position.clone().normalize())
        camera.lookAt(target)
        camera.updateMatrixWorld()
        let misses = 0
        for (const [index, points] of marks.entries()) {
          if (!points.every(point => inFrame(point.clone().project(camera)))) { misses += 1; continue }
          if (points.some(point => camera.position.distanceTo(point) < nearest + reachOf(index))) { misses += 1; continue }
          if (points.some(point => drifterCovers(camera, feet, options.drifterHeight, point, options.aspect))) { misses += 1; continue }
          // Another actor in front of this one, covering it.
          if (cast.some((other, at) => at !== index && points.some(point => figureCovers(camera, other[0], heightOf(at), Math.max(actorBreadth, reachOf(at) / heightOf(at)), point, options.aspect)))) misses += 1
        }
        // The Drifter is part of the scene: it watches it, in the picture and not behind an actor. When no place keeps
        // everyone, the actors come first: the Drifter counts half.
        if (!drifterMarks.every(point => inFrame(point.clone().project(camera)))) misses += 0.5
        else if (cast.some((actor, at) => drifterMarks.some(point => figureCovers(camera, actor[0], heightOf(at), Math.max(actorBreadth, reachOf(at) / heightOf(at)), point, options.aspect)))) misses += 0.5
        const stay = options.current ? position.distanceTo(v(options.current)) * 2 : 0
        const score = misses * 10 + back + Math.abs(turn) * 0.3 + rise * 0.2 + stay
        if (!best || score < best.score) {
          best = { score, shot: { position: position.toArray() as Vec3, target: target.toArray() as Vec3, face: center.toArray() as Vec3, misses } }
        }
      }
    }
  }
  return best?.shot ?? null
}
