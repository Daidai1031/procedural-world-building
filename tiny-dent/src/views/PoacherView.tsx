import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, Matrix4, Vector3 } from 'three'
import type { createRunStore } from '../state/runState'
import type { Vec3 } from '../systems/geometry'
import { tuning } from '../config/tuning'
import { createResidentKit, createResidentModel, type ResidentPose } from '../render/models/residents'
import { clayEnvironment } from '../render/models/clayResidents'
import { createPilfererModel, createRoverModel, type PilfererGait } from '../render/models/poacher'
import { temperamentOf } from '../systems/residents'
import { hashSeed, planetConfig } from '../world/planet'
import { warehouseTarget } from '../systems/poacher'
import { warehouseGoods, warehouseSizeOf, warehouseSteal } from '../systems/depot'
import { warehouseBale } from '../render/models/warehouse'

// D-113/D-114: the Star Poacher (the Ore Pilferer) and the prison cart (the containment rover), as
// docs/boards/stations-trains.html designs them. Both follow the simulation and add only what is drawn: his gait and actions,
// the hatch folding down into a ramp, his walk up it into the pod, and the round window he looks out of afterwards.
type Store = ReturnType<typeof createRunStore>

const up = new Vector3(), fwd = new Vector3(), right = new Vector3(), last = new Map<Group, Vector3>(), basis = new Matrix4(), delta = new Vector3()

// Stand on the ground, upright, facing where the thing last moved, or toward `face` while standing still.
function place(group: Group, position: Vec3, lift = 0, face?: Vec3 | null) {
  up.set(...position).normalize()
  const before = last.get(group) ?? new Vector3(...position)
  delta.set(position[0] - before.x, position[1] - before.y, position[2] - before.z)
  delta.addScaledVector(up, -delta.dot(up))
  if (delta.lengthSq() > 1e-9) fwd.copy(delta).normalize()
  else if (face && (face[0] - position[0]) ** 2 + (face[1] - position[1]) ** 2 + (face[2] - position[2]) ** 2 > 1e-6) {
    fwd.set(face[0] - position[0], face[1] - position[1], face[2] - position[2]).addScaledVector(up, -fwd.dot(up))
    if (fwd.lengthSq() < 1e-9) fwd.copy(group.userData.fwd as Vector3 ?? new Vector3(0, 0, 1))
    fwd.normalize()
  }
  else if (group.userData.fwd) fwd.copy(group.userData.fwd as Vector3)
  else fwd.set(0, 0, 1).addScaledVector(up, -up.z).normalize()
  group.userData.fwd = fwd.clone()
  right.crossVectors(up, fwd).normalize()
  basis.makeBasis(right, up, fwd)
  group.quaternion.setFromRotationMatrix(basis)
  group.position.set(position[0] + up.x * lift, position[1] + up.y * lift, position[2] + up.z * lift)
  last.set(group, new Vector3(...position))
}

// The Nut Sentinel the cart brings where none lives (2026-11-29): it rides on the pod's roof, steps down to hold him
// while he is loaded, and rides back with him.
const riderPose: ResidentPose = { tuck: 0, shut: 0, peek: 0, shake: 0, walk: 0 }
const mix = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t)
/** The loading scene, as shares of `loadTicks`: the hatch opens, he walks to its foot, up the ramp, the hatch shuts. */
const boarding = { open: 0.2, foot: 0.45, inside: 0.75, shut: 0.95 }
const seg = (k: number, a: number, b: number) => Math.max(0, Math.min(1, (k - a) / (b - a)))

/**
 * D-118: his part of docs/boards/warehouse.html's steal.run, `k` 0 to 1 of the steal. At the small one he squeezes 0.62 model
 * units forward through the flap, squashed to 0.65 and a little lower, and back out holding it (from 47%); at the large
 * one he pulls the lever with one arm (to 40%), catches what rolls out (62%), and hops.
 */
function stealPose(size: 'small' | 'large', k: number) {
  if (size === 'small') {
    const inn = ease(seg(k, 0.2, 0.38)), out = ease(seg(k, 0.58, 0.76))
    return { forward: 0.62 * (inn - out), down: 0.12 * (inn - out), squeeze: inn - out, reach: null, hop: 0, holding: k > 0.47 }
  }
  const pull = seg(k, 0.1, 0.35)
  return { forward: 0, down: 0, squeeze: 0, reach: k < 0.4 ? ease(pull) : null,
    hop: k > 0.62 && k < 0.75 ? Math.sin(seg(k, 0.62, 0.75) * Math.PI) * 0.1 : 0, holding: k >= 0.62 }
}

// `headRef` receives where his head is drawn (he leans into his hole while digging), so a scene can be framed on what
// is on screen rather than on his feet; null while he is not drawn.
export function PoacherView({ store, headRef }: { store: Store; headRef?: MutableRefObject<Vec3 | null> }) {
  const figureSpot = useRef<Group>(null), cartSpot = useRef<Group>(null), riderSpot = useRef<Group>(null)
  const { gl } = useThree()
  const kit = useMemo(() => createResidentKit(clayEnvironment(gl)), [gl])
  const pilferer = useMemo(() => createPilfererModel(kit), [kit])
  const rover = useMemo(() => createRoverModel(kit), [kit])
  const rider = useMemo(() => createResidentModel('sentinel', hashSeed('prison-cart:sentinel'), kit), [kit])
  useEffect(() => () => { pilferer.dispose(); rover.dispose(); rider.dispose() }, [pilferer, rover, rider])
  const riderScale = temperamentOf('sentinel').look.scale
  // D-118: the bale he hugs when he steals material is the planet's.
  const seed = store(state => state.seed)
  useEffect(() => { const { bale, kind } = warehouseBale[planetConfig(seed).surface]; pilferer.setBale(bale, kind) }, [pilferer, seed])
  // What he did last frame, so a new take, a catch or a step aboard plays its action once.
  const was = useRef({ taken: 0, seized: false, aboard: false, rolled: 0, cartAt: null as Vec3 | null, carry: 'ore' as 'ore' | 'bale' })

  useFrame(({ clock }, dt) => {
    const state = store.getState()
    const body = state.poachers?.[0], wagon = state.carts?.[0]
    const seconds = clock.elapsedTime
    const memory = was.current

    // The rover: drives with its beacon flashing the whole trip, as the page has it, opens its hatch into a ramp to load him, shuts it, and drives off.
    const cart = cartSpot.current
    let loading = 0
    if (cart) {
      cart.visible = !!wagon
      if (wagon) {
        place(cart, wagon.position)
        if (memory.cartAt) memory.rolled += Math.hypot(wagon.position[0] - memory.cartAt[0], wagon.position[1] - memory.cartAt[1], wagon.position[2] - memory.cartAt[2])
        memory.cartAt = wagon.position
        loading = wagon.phase === 'loading' ? wagon.phaseTicks / tuning.poacher.cart.loadTicks : wagon.phase === 'returning' ? 1 : 0
        const open = loading <= 0 ? 0 : loading < boarding.open ? loading / boarding.open : loading < boarding.shut ? 1 : 1 - (loading - boarding.shut) / (1 - boarding.shut)
        rover.update({ open: wagon.phase === 'returning' ? 0 : open, lights: true, rolled: memory.rolled }, seconds)
      } else memory.cartAt = null
    }

    // Him.
    const spot = figureSpot.current
    if (spot) {
      spot.visible = !!body
      if (body) {
        const held = !!body.seizedBy
        // Actions on what has just happened: a take is grabbed and hugged; a catch startles him, then he acts innocent.
        if (body.taken > memory.taken) pilferer.play('grab')
        if (held && !memory.seized) pilferer.play('startle')
        memory.taken = body.taken
        memory.seized = held
        // D-118: at the warehouse he steals as docs/boards/warehouse.html has him (below), not with his pick.
        const atWarehouse = body.targetId === warehouseTarget && (body.phase === 'stealing' || body.phase === 'lurking') && !!state.depot
        const working = body.phase === 'digging' || (body.phase === 'stealing' && !atWarehouse)
        if (working && pilferer.action() !== 'grab') pilferer.play('dig', true)
        else if (!working && pilferer.action() === 'dig') pilferer.play('innocent', false)
        if (held && !pilferer.action()) pilferer.play('innocent', true)

        let gait: PilfererGait = null
        let steal: ReturnType<typeof stealPose> | null = null
        if (body.phase === 'walking') gait = 'sneak'
        else if (body.phase === 'leaving') gait = 'walk'
        else if (held && body.meet && !body.aboard) gait = 'sulk'

        if (wagon && (loading > 0 || body.aboard)) {
          // Up the ramp and into the pod; afterwards he sits behind the round window.
          cart!.updateMatrixWorld(true)
          const foot = cart!.localToWorld(new Vector3(...rover.hinge)).toArray() as Vec3
          const seat = cart!.localToWorld(new Vector3(...rover.seat)).toArray() as Vec3
          const k = body.aboard ? 1 : loading
          let at: Vec3 = body.position
          if (k >= boarding.inside) at = seat
          else if (k >= boarding.foot) at = mix(foot, seat, ease((k - boarding.foot) / (boarding.inside - boarding.foot)))
          else if (k >= boarding.open) at = mix(body.position, foot, ease((k - boarding.open) / (boarding.foot - boarding.open)))
          gait = k >= boarding.open && k < boarding.inside ? 'sulk' : null
          // On the ramp and inside he is placed by the rover, not stood on the ground.
          if (k >= boarding.foot) {
            spot.position.set(...at)
            spot.quaternion.copy(cart!.quaternion)
          } else place(spot, at, 0, seat)
        } else {
          // Held, he faces whoever holds him: the called or patrolling Sentinel, or the cart.
          const holder = held ? (state.residents.find(r => r.id === (state.deputy?.residentId ?? body.captorId))?.position ?? wagon?.position ?? null) : null
          if (atWarehouse && !held) {
            // D-118: by the warehouse he faces the page's way (the small one's back wall, the large one's lever).
            const depot = state.depot!, size = warehouseSizeOf(depot), frame = depot.warehouseFrame ?? depot.frame!
            const face = warehouseSteal[size].face, sx = Math.sin(face), cz = Math.cos(face)
            const facing = [0, 1, 2].map(i => -frame.along[i] * sx + frame.across[i] * cz)
            const k = body.phase === 'stealing' ? Math.min(1, body.phaseTicks / tuning.poacher.warehouse.stealTicks) : 0
            steal = stealPose(size, k)
            memory.carry = warehouseGoods(state).ore > 0 ? 'ore' : 'bale'
            const s = tuning.depot.warehouseScale, len = Math.hypot(...body.position) || 1
            const at = body.position.map((v, i) => v + facing[i] * steal!.forward * s - (body.position[i] / len) * steal!.down * 0.12) as Vec3
            place(spot, at, 0, at.map((v, i) => v + facing[i]) as Vec3)
          } else place(spot, body.position, 0, holder)
        }
        // Lurking by the warehouse he plays a rock until the robots go.
        pilferer.update({ gait, hide: body.phase === 'lurking' ? 1 : 0, holding: body.taken > 0 || held || !!steal?.holding,
          squeeze: steal?.squeeze ?? 0, reach: steal?.reach ?? null, hop: steal?.hop ?? 0, carry: memory.carry }, seconds, dt)
      }
    }
    if (headRef) {
      if (body && !body.aboard && spot) {
        spot.updateMatrixWorld(true)
        headRef.current = pilferer.head.getWorldPosition(new Vector3()).toArray() as Vec3
      } else headRef.current = null
    }

    const riding = riderSpot.current
    if (riding) {
      riding.visible = !!wagon?.sentinel
      if (wagon?.sentinel) {
        const holding = loading > 0 && loading < boarding.inside && !!body && !body.aboard
        if (holding) {
          // On the ground between him and the cart, holding him.
          const between: Vec3 = [0, 1, 2].map(axis => body!.position[axis] * 0.55 + wagon.position[axis] * 0.45) as Vec3
          place(riding, between, 0, body!.position)
          Object.assign(riderPose, { tuck: 0, shut: 0, peek: 1, shake: 0.3, walk: 0 })
        } else {
          // On the pod's roof.
          place(riding, wagon.position, 0.36)
          Object.assign(riderPose, { tuck: 0.6, shut: 0, peek: 0, shake: 0, walk: 0 })
        }
        rider.object.scale.setScalar(riderScale)
        rider.update(riderPose, seconds, dt, 1)
      }
    }
  })
  return <>
    <group ref={riderSpot} visible={false}><primitive object={rider.object} /></group>
    <group ref={figureSpot} visible={false}><primitive object={pilferer.object} /></group>
    <group ref={cartSpot} visible={false}><primitive object={rover.object} /></group>
  </>
}
