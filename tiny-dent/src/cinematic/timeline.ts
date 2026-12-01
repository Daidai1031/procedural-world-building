import gsap from 'gsap'
import { getProject, types, type IProject, type ISheet, type ISheetObject } from '@theatre/core'
import { drifterClipNames, type DrifterClip } from '../render/models/drifter'
import { cameraAt, type Channel, type Shot, type Vec3 } from './model'

export const THEATRE_PROJECT = 'Tiny Dent Cinematic'

/** Everything one frame needs, written by GSAP or Theatre and read by the scene. Plain numbers only. */
export interface Rig {
  position: Vec3
  lookAt: Vec3
  fov: number
  roll: number
  tick: number
  drifter: { visible: boolean; along: number; clip: DrifterClip }
  lighting: { sun: number; key: number; ambient: number; exposure: number }
  /** Which channels came from which source this frame, for the Inspector. */
  owners: Record<Channel, 'script' | 'keys'>
}

let project: IProject | null = null
export function theatreProject(state?: unknown) {
  // Without the editor, Theatre requires a state; an empty one plays every object at its defaults.
  project ??= getProject(THEATRE_PROJECT, { state: state ?? { sheetsById: {}, definitionVersion: '0.4.0', revisionHistory: [] } })
  return project
}

const clipOptions = Object.fromEntries(drifterClipNames.map(name => [name, name])) as Record<DrifterClip, string>

/** The Theatre objects of one shot. They are the Timeline's tracks; their defaults follow the shot's script. */
function sheetObjects(sheet: ISheet, shot: Shot) {
  const { camera, sim, drifter, lighting } = shot.script
  const options = { reconfigure: true }
  return {
    camera: sheet.object('Camera', {
      position: types.compound({ x: types.number(camera.from.position[0], { nudgeMultiplier: 0.01 }), y: types.number(camera.from.position[1], { nudgeMultiplier: 0.01 }), z: types.number(camera.from.position[2], { nudgeMultiplier: 0.01 }) }),
      lookAt: types.compound({ x: types.number(camera.from.lookAt[0], { nudgeMultiplier: 0.01 }), y: types.number(camera.from.lookAt[1], { nudgeMultiplier: 0.01 }), z: types.number(camera.from.lookAt[2], { nudgeMultiplier: 0.01 }) }),
      fov: types.number(camera.from.fov, { range: [10, 90] }),
      roll: types.number(0, { range: [-45, 45] }),
    }, options),
    sim: sheet.object('Sim', { tick: types.number(sim.from, { range: [0, 1e6], nudgeMultiplier: 30 }) }, options),
    drifter: sheet.object('Drifter', {
      visible: types.boolean(drifter.visible),
      along: types.number(0, { range: [0, 1] }),
      clip: types.stringLiteral(drifter.clip, clipOptions),
    }, options),
    lighting: sheet.object('Lighting', {
      sun: types.number(lighting.sun, { range: [-180, 180] }),
      key: types.number(lighting.key, { range: [0, 6] }),
      ambient: types.number(lighting.ambient, { range: [0, 3] }),
      exposure: types.number(lighting.exposure, { range: [0.2, 3] }),
    }, options),
  }
}
type Objects = ReturnType<typeof sheetObjects>

/**
 * D-119: one shot's playback. GSAP holds the scripted channels in a paused timeline; Theatre holds the keyframed ones in
 * the shot's sheet. `evaluate(t)` puts both on the same time and merges them by the owner table: GSAP gets tweens only
 * for channels the script owns, and Theatre values are read only for channels the keys own, so no property has two writers.
 */
export class ShotPlayer {
  readonly sheet: ISheet
  readonly objects: Objects
  private readonly timeline: gsap.core.Timeline
  private readonly proxy: { orbit: number; lx: number; ly: number; lz: number; fov: number; tick: number; along: number }

  constructor(readonly shot: Shot) {
    const { camera, sim, drifter } = shot.script
    this.sheet = theatreProject().sheet(shot.id)
    this.objects = sheetObjects(this.sheet, shot)
    const f = camera.from, to = camera.to
    this.proxy = { orbit: 0, lx: f.lookAt[0], ly: f.lookAt[1], lz: f.lookAt[2], fov: f.fov, tick: sim.from, along: 0 }
    const tl = gsap.timeline({ paused: true })
    const span = { duration: shot.duration, immediateRender: false }
    const owners = shot.owners
    // The camera moves on an arc round what it looks at, not on the straight line between the two positions. With the
    // planet's centre as the look-at, a straight line between two views far apart would pass through the planet.
    if (owners.camera === 'script') tl.fromTo(this.proxy,
      { orbit: 0, lx: f.lookAt[0], ly: f.lookAt[1], lz: f.lookAt[2] },
      { orbit: 1, lx: to.lookAt[0], ly: to.lookAt[1], lz: to.lookAt[2], ease: camera.ease, ...span }, 0)
    if (owners.fov === 'script') tl.fromTo(this.proxy, { fov: f.fov }, { fov: to.fov, ease: camera.ease, ...span }, 0)
    if (owners.sim === 'script') tl.fromTo(this.proxy, { tick: sim.from }, { tick: sim.to, ease: sim.ease, ...span }, 0)
    if (owners.drifter === 'script') tl.fromTo(this.proxy, { along: 0 }, { along: 1, ease: drifter.ease, ...span }, 0)
    // Keep the timeline exactly as long as the shot even when nothing is scripted.
    tl.set({}, {}, shot.duration)
    this.timeline = tl
  }

  private written: number | null = null
  /** The time someone set in Theatre's own timeline since the last frame, so the shared clock can follow it. */
  scrubbedInTheatre() {
    const position = this.sheet.sequence.position
    return this.written !== null && Math.abs(position - this.written) > 1e-6 ? position : null
  }

  evaluate(t: number): Rig {
    const { shot, proxy, objects } = this
    t = Math.max(0, Math.min(shot.duration, t))
    this.timeline.seek(t, true)
    this.sheet.sequence.position = t
    this.written = this.sheet.sequence.position
    const owners = shot.owners
    const cam = objects.camera.value, keyed = <T,>(object: ISheetObject<any>, read: (value: any) => T) => read(object.value)
    const script = shot.script
    return {
      position: owners.camera === 'keys' ? [cam.position.x, cam.position.y, cam.position.z] : cameraAt(script.camera.from, script.camera.to, proxy.orbit, [proxy.lx, proxy.ly, proxy.lz]),
      lookAt: owners.camera === 'keys' ? [cam.lookAt.x, cam.lookAt.y, cam.lookAt.z] : [proxy.lx, proxy.ly, proxy.lz],
      fov: owners.fov === 'keys' ? cam.fov : proxy.fov,
      roll: owners.camera === 'keys' ? cam.roll : 0,
      tick: owners.sim === 'keys' ? keyed(objects.sim, v => v.tick) : proxy.tick,
      drifter: owners.drifter === 'keys'
        ? keyed(objects.drifter, v => ({ visible: v.visible, along: v.along, clip: v.clip as DrifterClip }))
        : { visible: script.drifter.visible, along: proxy.along, clip: script.drifter.clip },
      lighting: owners.lighting === 'keys' ? { ...objects.lighting.value } : { ...script.lighting },
      owners,
    }
  }

  // The sheet and its keyframes stay in the Theatre project; a new player of the same shot reconfigures them.
  dispose() { this.timeline.kill() }
}

