import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DirectionalLight, HemisphereLight, Matrix4, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Quaternion, Vector3, type ShadowMapType, type ToneMapping } from 'three'
import { createOpeningParade, openingDrift, openingHeroHeight, openingIntro, openingPlanetRadius, openingStations } from '../render/models/openingParade'
import { useOpeningIntro } from '../state/openingIntro'
import { clayEnvironment } from '../render/models/clayResidents'
import { useContractor } from '../state/contractor'
import { qualityProfile, useQuality } from '../state/quality'
import { CreditsButton } from './AudioCredits'
import { Icon } from './kit/Icon'
import { CreatureAudio } from '../audio/creatureAudio'

/** How long the Start button must be held before the game opens. */
const HOLD_MS = 1200
const FADE_MS = 400
const DUSK_MS = 2600
const DUSK_S = 2.35
const PREVIEW_ANGLE = -18 * Math.PI / 180
const previewRotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), PREVIEW_ANGLE)
const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const dayColor = new Color('#f6efe7'), nightColor = new Color('#111a21')
const skyDay = new Color('#fffaf5'), skyCool = new Color('#f4f6f8')
const groundDay = new Color('#cfc8c2'), groundCool = new Color('#c7c9cd')
const keyDay = new Color('#fff2e4'), keyCool = new Color('#f4f6f8')
const rimDay = new Color('#ffe8c6'), rimCool = new Color('#e6e8ec')
const fillDay = new Color('#f3f4f8')

// Title camera: in front of the Drifter, slightly to the left and a little above, so the residents on the left slope,
// the robots on the far arc and the crater in the foreground all show around him.
const TITLE_FOV = 32
const TITLE_YAW = -0.2, TITLE_PITCH = 0.26
// The Drifter stands 10 % taller than the height the camera distance was framed for, so he reads 10 % larger.
const HERO_HEIGHT = openingHeroHeight
const FRAMED_HEIGHT = 3.2
const FLOAT_CENTER = 2.7
const [heroX, heroZ] = openingStations.drifter
const heroGround = new Vector3(heroX, Math.sqrt(openingPlanetRadius ** 2 - heroX ** 2 - heroZ ** 2) - openingPlanetRadius, heroZ)
const heroNormal = heroGround.clone().setY(heroGround.y + openingPlanetRadius).normalize()
const titleAnchor = heroGround.clone().addScaledVector(heroNormal, HERO_HEIGHT * 0.5)
const titleDirection = new Vector3(Math.sin(TITLE_YAW) * Math.cos(TITLE_PITCH), Math.sin(TITLE_PITCH), Math.cos(TITLE_YAW) * Math.cos(TITLE_PITCH))
// The close-up opens almost head-on, slightly above.
const introDirection = new Vector3(0, Math.sin(0.08), Math.cos(0.08))
const previewPosition = new Vector3(0, 2.15, 9), previewLook = new Vector3(0, 2, 0)
// Low warm sun from the upper left (slightly toward the viewer): long shadows run right and back.
const keyTitle = new Vector3(-0.8, 0.46, 0.38).normalize().multiplyScalar(30)
// A pale-gold back light from behind-left draws the edge of the helmet and shoulders.
// It stays low so it grazes silhouettes instead of washing the upward-facing rock gold.
const rimTitle = new Vector3(-0.62, 0.22, -0.75).normalize().multiplyScalar(30)
// A soft neutral fill from the right keeps the shadow side readable.
const fillTitle = new Vector3(0.65, 0.3, 0.7).normalize().multiplyScalar(30)
// Title intensities stay put. During the hand-off only the colour cools a little; no light is added or moved.
// The suit is near-white, so the total stays low enough that its shadow side sits below the tone-map shoulder.
const TITLE_LIGHT = { hemi: 0.95, key: 2.3, rim: 1.5, fill: 0.9 }

/**
 * Where the Drifter's middle sits on screen (fractions from the top-left) and how tall it stands,
 * by viewport aspect. Wide screens put the planet in the lower right beside the title;
 * narrow ones drop the cast toward the bottom so the title above stays clear.
 */
export function titleComposition(aspect: number) {
  const wide = smooth((aspect - 0.5) / (1.5 - 0.5))
  return { x: mix(0.56, 0.6, wide), y: mix(0.74, 0.56, wide), height: Math.min(0.42, 0.3 * aspect) }
}

// The Drifter stands front-right on a small rock planet; residents and robots spread over its arc.
export function OpeningGreeting({ dusk = false }: { dusk?: boolean }) {
  const audio = useMemo(() => new CreatureAudio(), [])
  const signature = useCallback((kind: 'facet' | 'cairn') => audio.signature(kind), [audio])
  useEffect(() => {
    const sync = () => audio.world(!dusk && !document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => { document.removeEventListener('visibilitychange', sync); audio.world(false) }
  }, [audio, dusk])
  const camera = useThree(state => state.camera)
  const gl = useThree(state => state.gl)
  const size = useThree(state => state.size)
  const hemi = useRef<HemisphereLight>(null)
  const key = useRef<DirectionalLight>(null)
  const rim = useRef<DirectionalLight>(null)
  const time = useRef(0)
  const clearColor = useMemo(() => new Color(), [])
  const scratch = useMemo(() => ({ position: new Vector3(), look: new Vector3() }), [])
  const { followAnchor, anchor, direction } = useMemo(() => ({ followAnchor: new Vector3(), anchor: new Vector3(), direction: new Vector3() }), [])
  const duskStart = useRef(-1)
  const target = useRef<{ fov: number; dx: number; dy: number; width: number; height: number } | null>(null)
  const reduced = useRef(false)
  const shadowState = useRef<{ enabled: boolean; type: ShadowMapType; tone: ToneMapping; exposure: number } | null>(null)
  const parade = useMemo(() => {
    // Shadows must be on before the first frame compiles the materials.
    shadowState.current ??= { enabled: gl.shadowMap.enabled, type: gl.shadowMap.type, tone: gl.toneMapping, exposure: gl.toneMappingExposure }
    // The default ACES curve crushes a cream-white suit toward tan; Neutral keeps the albedo and only rolls off the top.
    gl.toneMapping = NeutralToneMapping
    gl.toneMappingExposure = 1
    gl.shadowMap.enabled = qualityProfile[useQuality.getState().level].shadows
    gl.shadowMap.type = PCFShadowMap
    return createOpeningParade(clayEnvironment(gl), useContractor.getState().appearance)
  }, [gl])
  const credit = useRef<HTMLDivElement | null>(null)
  const creditProjection = useMemo(() => ({
    point: new Vector3(), matrix: new Matrix4(), viewProjection: new Matrix4(),
    robots: parade.robots.map(robot => {
      const meshes: { mesh: Mesh; points: Vector3[] }[] = []
      robot.model.object.traverse(child => {
        if (!(child instanceof Mesh)) return
        const positions = child.geometry.getAttribute('position')
        const unique = new Map<string, Vector3>()
        for (let i = 0; i < positions.count; i++) {
          const point = new Vector3().fromBufferAttribute(positions, i)
          unique.set(`${point.x},${point.y},${point.z}`, point)
        }
        meshes.push({ mesh: child, points: [...unique.values()] })
      })
      return { node: robot.node, meshes }
    }),
  }), [parade])
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { reduced.current = preference.matches }
    sync()
    preference.addEventListener('change', sync)
    const position = camera.position.clone(), rotation = camera.quaternion.clone()
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 42
    gl.setClearColor(dayColor, 0)
    gl.shadowMap.enabled = qualityProfile[useQuality.getState().level].shadows
    gl.shadowMap.type = PCFShadowMap
    return () => {
      preference.removeEventListener('change', sync)
      camera.position.copy(position)
      camera.quaternion.copy(rotation)
      if (camera instanceof PerspectiveCamera) { camera.clearViewOffset(); camera.fov = fov; camera.updateProjectionMatrix() }
      gl.setClearColor(0x000000, 0)
      if (shadowState.current) {
        gl.shadowMap.enabled = shadowState.current.enabled; gl.shadowMap.type = shadowState.current.type
        gl.toneMapping = shadowState.current.tone; gl.toneMappingExposure = shadowState.current.exposure
      }
    }
  }, [camera, gl])
  useEffect(() => () => { parade.dispose() }, [parade])
  // The pointer as a screen position in -1..1 (up is +y). A joystick would write the same value from its two axes.
  const pointer = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      pointer.current = { x: ((event.clientX - rect.left) / rect.width) * 2 - 1, y: 1 - ((event.clientY - rect.top) / rect.height) * 2 }
    }
    const away = () => { pointer.current = null }
    const lifted = (event: PointerEvent) => { if (event.pointerType !== 'mouse') pointer.current = null }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', move)
    window.addEventListener('pointerup', lifted)
    window.addEventListener('pointercancel', away)
    document.documentElement.addEventListener('pointerleave', away)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
      window.removeEventListener('pointerup', lifted)
      window.removeEventListener('pointercancel', away)
      document.documentElement.removeEventListener('pointerleave', away)
    }
  }, [gl])
  useEffect(() => {
    useOpeningIntro.setState({ shown: false })
    return () => useOpeningIntro.setState({ shown: false })
  }, [])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!reduced.current) time.current += dt
    if (dusk && duskStart.current < 0) duskStart.current = time.current
    const raw = !dusk ? 0 : reduced.current ? 1 : clamp01((time.current - duskStart.current) / DUSK_S)
    const e = smooth(raw)
    // Reduced motion skips the arrival and shows the finished scene at once.
    const intro = reduced.current ? Infinity : time.current
    parade.setIntro(intro)
    // The eyes follow the pointer once the cast is in; they let go as the night comes on.
    parade.setGaze(dusk || intro < openingIntro.followFrom ? null : pointer.current, camera, size.width / Math.max(1, size.height))
    if (intro >= openingIntro.ui && !useOpeningIntro.getState().shown) useOpeningIntro.setState({ shown: true })
    audio.listener(undefined, dt)
    parade.update(time.current, dt, reduced.current, !dusk, signature)
    parade.fade(1 - smooth(raw / 0.65))
    parade.context.visible = raw < 0.65
    const aspect = size.width / Math.max(1, size.height)
    // Arrival camera: first dead center on the floating Drifter, close enough that he fills the screen; then it pulls
    // back to the title framing while it follows him down, so the planet rises into view under his feet.
    const drift = openingDrift(intro)
    // The camera stays on him all the way down, so he holds the center while the planet rises; it only pulls back as he lands.
    // It begins with the descent and settles about a second after touchdown, so the zoom-out never starts or stops on the landing frame.
    const pull = smooth((intro - (openingIntro.hold + 0.2)) / (openingIntro.land + 0.9 - openingIntro.hold - 0.2))
    const title = titleComposition(aspect)
    const frame = {
      x: mix(0.5, title.x, pull), y: mix(0.5, title.y, pull),
      height: mix(Math.min(0.74, 0.95 * aspect), title.height, pull),
    }
    const distance = FRAMED_HEIGHT / (frame.height * 2 * Math.tan(TITLE_FOV * Math.PI / 360))
    const offsetX = (0.5 - frame.x) * size.width, offsetY = (0.5 - frame.y) * size.height
    // He is the anchor while he floats (without the bob, so the bob shows against the screen); the grounded one at rest.
    // His body's middle sits a little above the node's origin (the drift pose raises the hips).
    followAnchor.copy(parade.hero.node.position).addScaledVector(heroNormal, FLOAT_CENTER - drift.bob)
    anchor.lerpVectors(followAnchor, titleAnchor, pull)
    direction.lerpVectors(introDirection, titleDirection, pull).normalize()
    if (raw > 0 && !target.current) {
      const viewport = gl.domElement.getBoundingClientRect()
      const stage = document.querySelector('.contractor-preview-stage')?.getBoundingClientRect()
      const width = viewport.width || 1, height = viewport.height || 1
      target.current = {
        width, height,
        fov: stage && stage.height > 0 ? 2 * Math.atan(height / stage.height * Math.tan(17.5 * Math.PI / 180)) * 180 / Math.PI : 35,
        dx: stage ? width / 2 - (stage.left + stage.width / 2 - viewport.left) : 0,
        dy: stage ? height / 2 - (stage.top + stage.height / 2 - viewport.top) : 0,
      }
    }
    scratch.position.copy(anchor).addScaledVector(direction, distance).lerp(previewPosition, e)
    camera.position.copy(scratch.position)
    camera.lookAt(scratch.look.copy(anchor).lerp(previewLook, e))
    if (camera instanceof PerspectiveCamera) {
      const end = target.current ?? { fov: TITLE_FOV, dx: offsetX, dy: offsetY, width: size.width, height: size.height }
      camera.fov = 2 * Math.atan(mix(Math.tan(TITLE_FOV * Math.PI / 360), Math.tan(end.fov * Math.PI / 360), e)) * 180 / Math.PI
      // The view offset slides the anchor off-center for the title, then onto the setup stage.
      camera.setViewOffset(size.width, size.height, mix(offsetX, end.dx, e), mix(offsetY, end.dy, e), size.width, size.height)
      camera.updateProjectionMatrix()
    }
    const hero = parade.hero
    const handoff = smooth((raw - 0.65) / 0.35)
    // The hand-off glides the grounded Drifter to the setup preview. Before it starts, leave the arrival float alone.
    if (handoff > 0) {
      hero.node.position.copy(hero.at).multiplyScalar(1 - handoff)
      hero.node.quaternion.slerpQuaternions(hero.groundedRotation, previewRotation, handoff)
    }
    hero.model.object.scale.setScalar(mix(hero.scale, 1, handoff))
    if (intro >= openingIntro.ui && !dusk) {
      credit.current ??= document.querySelector<HTMLDivElement>('.opening-credit')
      if (credit.current) {
        parade.object.updateWorldMatrix(true, true)
        camera.updateMatrixWorld()
        const projection = creditProjection
        projection.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        let rightmost = -Infinity
        for (const robot of projection.robots) {
          if (!robot.node.visible) continue
          let left = Infinity, right = -Infinity
          for (const { mesh, points } of robot.meshes) {
            projection.matrix.multiplyMatrices(projection.viewProjection, mesh.matrixWorld)
            for (const point of points) {
              projection.point.copy(point).applyMatrix4(projection.matrix)
              const x = (projection.point.x + 1) * size.width / 2
              left = Math.min(left, x)
              right = Math.max(right, x)
            }
          }
          // A robot crossing the viewport edge gives way to the next complete robot.
          if (left >= 0 && right <= size.width) rightmost = Math.max(rightmost, right)
        }
        if (Number.isFinite(rightmost)) {
          const canvas = gl.domElement.getBoundingClientRect()
          // On the root so the mute stamp, outside this title, can share the credits' right edge.
          document.documentElement.style.setProperty('--opening-credit-right', `${window.innerWidth - canvas.left - rightmost}px`)
        }
      }
    }
    // Clear to transparent so the in-game sky (Starfield) shows behind the planet; the night colour fades in during dusk.
    // The same lamps stay where they are. Only their colour eases a step away from gold.
    gl.setClearColor(clearColor.lerpColors(dayColor, nightColor, e), e)
    if (hemi.current) { hemi.current.color.lerpColors(skyDay, skyCool, e); hemi.current.groundColor.lerpColors(groundDay, groundCool, e) }
    if (key.current) key.current.color.lerpColors(keyDay, keyCool, e)
    if (rim.current) rim.current.color.lerpColors(rimDay, rimCool, e)
  })
  return <group>
    <ambientLight intensity={0} />
    <hemisphereLight ref={hemi} intensity={TITLE_LIGHT.hemi} args={[skyDay, groundDay]} />
    <directionalLight ref={key} position={keyTitle} intensity={TITLE_LIGHT.key} color={keyDay} castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={4}
      shadow-camera-left={-13} shadow-camera-right={13} shadow-camera-top={13} shadow-camera-bottom={-13}
      shadow-camera-near={10} shadow-camera-far={50} />
    <directionalLight ref={rim} position={rimTitle} intensity={TITLE_LIGHT.rim} color={rimDay} />
    <directionalLight position={fillTitle} intensity={TITLE_LIGHT.fill} color={fillDay} />
    <primitive object={parade.object} />
  </group>
}

export function OpeningTitle({ onReveal, onComplete, onVisit }: { onReveal: () => void; onComplete: () => void; onVisit?: () => void }) {
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const block = content.current!
    const title = block.querySelector('h1')!
    const subtitle = block.querySelector('em')!
    const context = document.createElement('canvas').getContext('2d')!
    const measure = (element: HTMLElement, size: number) => {
      const style = getComputedStyle(element)
      context.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`
      context.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
      return context.measureText(element.textContent!)
    }
    const align = () => {
      const tip = title.querySelector('.opening-title-t svg rect:last-child')!
      // The final pixel of the shovel-shaped t is the shared right edge.
      const width = tip.getBoundingClientRect().right - title.getBoundingClientRect().left
      block.style.setProperty('--opening-copy-width', `${width}px`)
      subtitle.style.removeProperty('font-size')
      const size = parseFloat(getComputedStyle(subtitle).fontSize)
      const natural = measure(subtitle, size)
      subtitle.style.fontSize = `${size * Math.min(1, width / natural.width)}px`
      const fitted = measure(subtitle, parseFloat(subtitle.style.fontSize))
      subtitle.style.setProperty('--opening-sub-overhang', `${fitted.width - fitted.actualBoundingBoxRight}px`)
      const credits = block.parentElement!.querySelector<HTMLDivElement>('.opening-credit')!
      const creditLink = credits.querySelector('a')!
      const creditMetrics = measure(creditLink, parseFloat(getComputedStyle(creditLink).fontSize))
      document.documentElement.style.setProperty('--opening-credit-overhang', `${creditMetrics.width - creditMetrics.actualBoundingBoxRight}px`)
      const actions = [...block.querySelectorAll<HTMLButtonElement>('.opening-actions button')]
      block.style.removeProperty('--opening-action-growth')
      block.style.removeProperty('--opening-action-tracking')
      if (actions.length === 2) {
        const naturalWidth = actions.reduce((sum, action) => sum + action.offsetWidth, 0)
        const trackingWidth = actions.reduce((sum, action) => sum + action.textContent!.trim().length * parseFloat(getComputedStyle(action).fontSize) * 0.06, 0)
        const targetGap = Math.max(16, Math.min(48, width * 0.07))
        let low = 0, high = 1
        // Spend excess space on type, keeping a modest gap and bounded text expansion.
        for (let step = 0; step < 10; step++) {
          const amount = (low + high) / 2
          const expandedWidth = (naturalWidth + trackingWidth * amount) * (1 + 0.35 * amount)
          if (expandedWidth <= width - targetGap) low = amount
          else high = amount
        }
        block.style.setProperty('--opening-action-growth', `${1 + 0.35 * low}`)
        block.style.setProperty('--opening-action-tracking', `${0.06 * low}em`)
      }
    }
    const observer = new ResizeObserver(align)
    observer.observe(title)
    window.addEventListener('resize', align)
    document.fonts.addEventListener('loadingdone', align)
    align()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', align)
      document.fonts.removeEventListener('loadingdone', align)
    }
  }, [])
  const [leaving, setLeaving] = useState(false)
  const shown = useOpeningIntro(state => state.shown)
  const started = useRef(false)
  useEffect(() => {
    if (!leaving) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const finish = window.setTimeout(onComplete, reduced ? FADE_MS : DUSK_MS)
    return () => window.clearTimeout(finish)
  }, [leaving, onComplete])
  const begin = () => {
    if (started.current) return
    started.current = true
    setLeaving(true)
    onReveal()
  }
  // Press and hold fills the button; letting go early drains it again, and a full fill goes in.
  const [holding, setHolding] = useState(false)
  const holdTimer = useRef(0)
  const hold = () => {
    if (started.current || holdTimer.current) return
    setHolding(true)
    holdTimer.current = window.setTimeout(begin, HOLD_MS)
  }
  const release = () => {
    if (started.current) return
    window.clearTimeout(holdTimer.current)
    holdTimer.current = 0
    setHolding(false)
  }
  useEffect(() => () => window.clearTimeout(holdTimer.current), [])
  return <section className="opening-title" data-leaving={leaving} data-ui={shown ? 'shown' : 'pending'} aria-label="Game introduction">
    <div className="opening-content" ref={content}>
    <div className="opening-title-copy">
      <h1>Tiny Den<span className="opening-title-t">t<svg viewBox="0 0 15 19" shapeRendering="crispEdges" aria-hidden="true">
        <g transform="rotate(9 7.5 2.28)">
          <rect x="1" y="0.5" width="13" height="3" fill="#e8a928" />
          <rect x="6" y="3.5" width="3" height="7.01" fill="currentColor" />
          <rect x="3" y="10.5" width="9" height="1.01" fill="currentColor" />
          <rect x="3" y="11.5" width="9" height="1.01" fill="currentColor" />
          <rect x="3" y="12.5" width="9" height="1.01" fill="currentColor" />
          <rect x="3" y="13.5" width="9" height="1.01" fill="currentColor" />
          <rect x="4" y="14.5" width="7" height="1.01" fill="currentColor" />
          <rect x="4" y="15.5" width="7" height="1.01" fill="currentColor" />
          <rect x="5" y="16.5" width="5" height="1.01" fill="currentColor" />
          <rect x="6" y="17.5" width="3" height="1.01" fill="currentColor" />
        </g>
      </svg></span></h1>
      <em>We’re here to put a dent in the universe.</em>
    </div>
    <div className="opening-actions">
    <button className="opening-start" data-holding={holding} style={{ '--hold-ms': `${HOLD_MS}ms` } as CSSProperties}
      disabled={!shown} aria-label="Ready to go. Press and hold."
      onPointerDown={event => { if (event.button === 0) hold() }}
      onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onContextMenu={event => event.preventDefault()}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (!event.repeat) hold() } }}
      onKeyUp={event => { if (event.key === 'Enter' || event.key === ' ') release() }}
      onBlur={release}
      onClick={event => { if (event.detail === 0) begin() }}>
      <span className="opening-start-fill" aria-hidden="true" />
      <span className="opening-start-label">
        <span aria-hidden={holding}>Ready to go</span>
        <span aria-hidden="true">Hold…</span>
      </span>
    </button>
    {onVisit && !leaving && <button className="opening-visit" onClick={onVisit} disabled={!shown}><Icon name="globe" />Visit other worlds</button>}
    </div>
    </div>
    <div className="opening-credit">
      {shown && !leaving && <CreditsButton />}
      <span>Designed by <a href="https://www.daidingrdesigns.com/" target="_blank" rel="noopener noreferrer">Dingran Dai</a></span>
    </div>
  </section>
}
