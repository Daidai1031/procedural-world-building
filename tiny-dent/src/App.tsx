import { useMusic } from './audio/useMusic'
import { ContractorSetup } from './ui/ContractorSetup'
import { ArrivalGuide } from './ui/ArrivalGuide'
import { ArrivalScene, type ArrivalPhase, type ArrivalPreview } from './views/ArrivalScene'
import { OpeningGreeting, OpeningTitle } from './ui/OpeningTitle'
import { GameOver } from './ui/GameOver'
import { Starfield } from './ui/Starfield'
import { SkySync } from './views/SkySync'
import { SignalView } from './views/SignalView'
import { DistantPlanetsView } from './views/DistantPlanetsView'
import { travelTo, visiblePlanetCount } from './systems/signal'
import { planetName, registryFor } from './state/planets'
import { planetConfig, surfaceOf } from './world/planet'
import { brushScale } from './content/surfaces'
import { useSession, saveRun, hasUnsavedChanges } from './state/session'
import { useContractor } from './state/contractor'
import { cloudConfigured } from './systems/cloudSave'
import { VisitorGuide } from './ui/VisitorGuide'
import { OwnerPresence, usePublishPresence } from './ui/OwnerPresence'
import { LeaveDialog, VisitDialog, useUnsavedWarning } from './ui/WorldDialogs'
import { SystemLabels } from './ui/SystemLabels'
import { SystemCaption, SystemVeil, SystemWorldList } from './ui/SystemCaption'
import { HoldToTravel } from './ui/HoldToTravel'
import { SystemWorlds } from './views/SystemWorlds'
import { SystemArcs } from './views/SystemArcs'
import { RailRoutes } from './views/RailRoutes'
import { LogisticsPanel } from './ui/LogisticsPanel'
import { DiscoveryGuide } from './ui/DiscoveryGuide'
import { ActiveReadouts } from './views/ActiveReadouts'
import { SystemCamera, useSystemLayout } from './views/SystemCamera'
import { useSystemPlanets } from './state/useSystemPlanets'
import { clearFocus, escapeSystem, openSystem, resetSystem, systemViewFrame, toggleSystem, useSystemView } from './state/systemView'
import { showWorkArea } from './render/terrainMaterial'
import { WorldMap } from './ui/WorldMap'
import { Icon } from './ui/kit/Icon'
import { ShovelT } from './ui/kit/ShovelT'
import { IntroMute, SettingsMenu } from './ui/SoundToggle'
import { ConsoleStatus } from './ui/ConsoleStatus'
import { ConsoleControl } from './ui/ConsoleControl'
import { useConsole } from './console/consoleStore'
import { QualityGovernor } from './ui/QualityGovernor'
import { qualityDpr, useQuality } from './state/quality'
import { useRecordFrame, useRecordFrameDocument, useRecordFrameKeys } from './state/recordFrame'
import { RecordInfo } from './ui/RecordInfo'
import { SurfaceCamera } from './views/SurfaceCamera'
import type { SceneStage, StageActor } from './views/stageFraming'
import { inspectVisit, type FieldCard, type VisitPose } from './systems/fieldVisit'
import { FieldCardPanel } from './ui/FieldCardPanel'
import { callSentinel, canCall, summonPoacher } from './systems/poacher'
import { clearDepotGround, depotSpots, levelWarehouseGround } from './systems/depot'
import { PoacherView } from './views/PoacherView'
import { PoacherBeacon } from './views/PoacherBeacon'
import { PoacherMarker } from './ui/PoacherMarker'
import { MiniMap } from './ui/MiniMap'
import { setWitness } from './systems/poacherWitness'
import { ResidentGuidePanel } from './ui/ResidentGuidePanel'
import { guideOnLanding } from './systems/residentGuideVisit'
import type { ClayKind } from './content/residentGuide'
import { ResidentEncounter } from './ui/ResidentEncounter'
import { PlanetBoard } from './ui/PlanetBoard'
import { WorldClock } from './ui/WorldClock'
import { crewNames } from './content/crew'
import { landingQuality, surfaceBasis } from './systems/exploration'
import { LandHint, type LandTarget } from './ui/LandHint'
import { distance, unit, type Vec3 } from './systems/geometry'
import { updateSiteIndicators } from './systems/economy'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Group } from 'three'
import type { createRunStore } from './state/runState'
import { tuning } from './config/tuning'
import { palette } from './config/palette'
import { modeForClick } from './config/controls'
import { cycleTerrainMode, useTerrainTool } from './tools/terrainTool'
import { detectedClusters, scanWithDetector } from './tools/detector'
import { collectExposedResources } from './tools/collector'
import { placeRobot } from './systems/miner'
import { placeGardener } from './systems/gardener'
import { placeRigger } from './systems/rigger'
import { placeBuilder } from './systems/builder'
import { pruneStructures } from './systems/structures'
import type { ResourceCategory, ResourceCluster } from './world/resourceClusters'
import { CollectChip, type CollectFlight } from './ui/CollectChip'
import { ModeSwitch, type PlayMode } from './ui/ModeSwitch'
import { AutoPanel } from './ui/AutoPanel'
import { cancelAutopilot, startAutopilot } from './systems/autopilot'
import { ManualPanel } from './ui/ManualPanel'
import { ScreenProjector, type ProjectSphere, type ProjectToScreen } from './views/ScreenProjector'
import { PlanetView } from './views/PlanetView'
import { DetectorView } from './views/DetectorView'
import { MinerRunner } from './views/MinerRunner'
import { BackgroundRunner } from './views/BackgroundRunner'
import { MinerView } from './views/MinerView'
import { PlacerView } from './views/PlacerView'
import { BuilderView } from './views/BuilderView'
import { StructuresView } from './views/StructuresView'
import { PatchesView } from './views/PatchesView'
import { RoadsView } from './views/RoadsView'
import { ResidentRunner, ResidentsView } from './views/ResidentsView'
import { SpaceportView } from './views/SpaceportView'
import { WarehouseView } from './views/WarehouseView'
import { disturbanceAt, residentSummary } from './systems/residents'
import { AtmosphereView } from './views/AtmosphereView'
import { SurfaceRunner } from './views/SurfaceRunner'
import { OrbitCamera } from './views/OrbitCamera'
import { RemeshScheduler } from './views/RemeshScheduler'
import { DebugHandles, DebugOverlay, FrameMeter } from './debug/DebugOverlay'
import { PerfPanel, PerfProbe, perfEnabled } from './debug/PerfPanel'
import { VOXEL_WORLD_SIZE } from './world/voxels/voxelMath.js'

type ManualTool = 'terrain' | 'detector'

const messages = {
  terrain: 'Left click to shape the surface',
  detector: 'Left click the surface to inspect a local volume',
  auto: 'Left click the surface to place the selected robot',
}

export function App({ useRunStore, debug, intro = true }: { useRunStore: ReturnType<typeof createRunStore>; debug: boolean; intro?: boolean }) {
  const hasIntro = useRef(intro).current
  const [introPhase, setIntroPhase] = useState<'wave' | 'reveal' | ArrivalPhase>(intro ? 'wave' : 'done')
  const [arrivalPreview, setArrivalPreview] = useState<ArrivalPreview>(() => ({ appearance: useContractor.getState().appearance, angle: -18, dragging: false }))
  const quality = useQuality(state => state.level)
  const [outfitOpen, setOutfitOpen] = useState(false)
  const introOpen = introPhase !== 'done' || outfitOpen
  // D-120: only the scene, in a 16:9 frame, for screen recording. Never during the opening, where its dialogs lead on.
  useRecordFrameKeys()
  const recordSize = useRecordFrame(state => state.size)
  const recording = useRecordFrame(state => state.on) && !introOpen
  useRecordFrameDocument(recording, recordSize)
  const cinematic = introOpen && introPhase !== 'guide'
  // The guide step asks the player to use the real controls, so only the earlier intro phases lock the page.
  const guideLocked = introOpen && introPhase !== 'guide'
  const arrivalPhase = introPhase === 'landing' || introPhase === 'welcome' || introPhase === 'overview' || introPhase === 'guide' ? introPhase : null
  const worldLights = useRef<Group>(null)
  const welcomeArrival = useCallback(() => setIntroPhase('welcome'), [])
  const overviewArrival = useCallback(() => setIntroPhase('overview'), [])
  const guideArrival = useCallback(() => setIntroPhase('guide'), [])
  const revealIntro = useCallback(() => setIntroPhase(phase => phase === 'done' ? phase : 'reveal'), [])
  const [leaving, setLeaving] = useState<'home' | 'visit' | null>(null)
  const [visitOpen, setVisitOpen] = useState(false)
  const visiting = useSession(state => state.visiting)
  const ownName = useContractor(state => state.named ? state.name : '')
  const [saveNote, setSaveNote] = useState('')
  const beginArrival = useCallback(() => {
    setIntroPhase(phase => phase === 'customize' ? 'landing' : phase)
    // Entering a name starts the save: the world is claimed now, and later saves happen when the player asks or leaves.
    if (cloudConfigured && useSession.getState().savedTick === null) saveRun().catch(() => setSaveNote('Could not reach the world server. Your world will be saved when you leave.'))
  }, [])
  const completeIntro = useCallback(() => setIntroPhase('done'), [])
  useEffect(() => {
    if (hasIntro && introPhase === 'done') document.querySelector<HTMLElement>('.sidebar-controls button')?.focus({ preventScroll: true })
  }, [hasIntro, introPhase])
  useUnsavedWarning(cloudConfigured && !visiting)
  const closeOutfit = useCallback(() => setOutfitOpen(false), [])
  const cancelOutfit = useCallback(() => {
    setArrivalPreview(preview => ({ ...preview, appearance: useContractor.getState().appearance }))
    setOutfitOpen(false)
  }, [])
  const leaveWorld = useCallback(() => { window.location.assign('/') }, [])
  const customizeIntro = useCallback(() => setIntroPhase('customize'), [])
  const seed = useRunStore((state) => state.seed)
  const registry = useMemo(() => registryFor(useRunStore), [useRunStore])
  const bankrupt = useRunStore((state) => state.economy.bankrupt)
  const terrainMode = useRunStore((state) => state.loadout.terrainMode)
  const flattenOrientation = useRunStore((state) => state.loadout.flattenOrientation)
  const activeTool = useRunStore((state) => state.loadout.activeTool)
  const clusters = useRunStore((state) => state.resourceClusters)
  const collectedIds = useRunStore((state) => state.collectedIds)
  const detector = useRunStore((state) => state.detector)
  const autoRobot = useRunStore((state) => state.loadout.autoRobot)
  const autopilotOn = useRunStore((state) => state.autopilot.enabled)
  // Ids are joined into one string so the selector stays stable while robots only change phase.
  const minerIds = useRunStore((state) => state.robots.map(({ id }) => id).join())
  const gardenerIds = useRunStore((state) => state.gardeners.map(({ id }) => id).join())
  const riggerIds = useRunStore((state) => state.riggers.map(({ id }) => id).join())
  const builderIds = useRunStore((state) => state.builders.map(({ id }) => id).join())
  const world = useMemo(() => registry.world(seed), [registry, seed])
  useEffect(() => { if (debug) Object.assign(window, { __world: world, __registry: registry, __travel: (to: string) => travelTo(useRunStore, to), __poacher: (seed?: string) => summonPoacher(useRunStore, seed), __callSentinel: () => callSentinel(world, useRunStore),
    // D-114: stand the station and the warehouse at once, without waiting for the Rigger.
    __buildDepot: () => { const depot = { ...depotSpots(world, useRunStore.getState()), stationBuilt: true, warehouseBuilt: true, warehouseSize: 'small' as const, progress: 0, lastPickup: 0 }; levelWarehouseGround(world, depot); useRunStore.setState({ depot }); clearDepotGround(useRunStore) } }) }, [debug, world, registry, useRunStore])
  const [surfaceSite, setSurfaceSite] = useState<{ direction: Vec3 } | null>(null)
  const [fieldCard, setFieldCard] = useState<FieldCard | null>(null)
  const visitPose = useRef<VisitPose | null>(null)
  usePublishPresence(ownName, cloudConfigured && !visiting && !!ownName && !introOpen, () => surfaceSite
    ? { place: 'planet', planet: planetName(seed, registry.homeSeed), sitting: !!visitPose.current?.sitting } : { place: 'orbit', planet: '', sitting: false }, surfaceSite ? 'planet:' + seed : 'orbit')
  const residentPlaces = useRef(new Map<string, Vec3>())
  const [landingVisit, setLandingVisit] = useState(0)
  // D-097: the natives' manual, opened by the first landing on each planet.
  const [guide, setGuide] = useState<ClayKind | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  // Either rail can be folded to about a third of its height, to see more of the world. Presentation only.
  const [folded, setFolded] = useState({ left: false, right: false })
  const foldButton = (side: 'left' | 'right', name: string) => <button type="button" className="rail-fold" aria-expanded={!folded[side]}
    aria-label={folded[side] ? `Show the whole ${name} panel` : `Fold the ${name} panel`} title={folded[side] ? 'Show more' : 'Show less'}
    onClick={() => setFolded(current => ({ ...current, [side]: !current[side] }))}><Icon name={folded[side] ? 'down' : 'up'} /></button>
  const [encounter, setEncounter] = useState<string | null>(null)
  const [landTarget, setLandTarget] = useState<LandTarget | null>(null)
  const phase = useSystemView(state => state.phase)
  // D-130: with the console in hand both sidebars start shut; its two buttons open them (D-129).
  const consolePanel = useConsole(state => (state.link === 'live' || state.link === 'stale') && state.source === 'console' ? state.panel : undefined)
  useMusic(introPhase, world.surface, phase === 'diving' || phase === 'arriving')
  const pulledBack = phase !== 'orbit'
  const viewMode = surfaceSite ? 'surface' : pulledBack && phase !== 'arriving' ? 'system' : 'orbit'
  const systemWorlds = useSystemPlanets(useRunStore)
  const layout = useSystemLayout(systemWorlds, seed)
  const sphereRef = useRef<ProjectSphere | null>(null)
  const knownPlanets = registry.list(state => state.planets.length)
  const signalPlanets = useRunStore(state => visiblePlanetCount(state.signal.broadcastCount))
  const canPull = !introOpen && !surfaceSite && !bankrupt && (knownPlanets > 1 || signalPlanets > 0 || !!visiting)
  // Anything that takes over the screen ends the pull-back at once, with no animation.
  useEffect(() => { if (introOpen || surfaceSite || bankrupt) resetSystem() }, [introOpen, surfaceSite, bankrupt])
  // A visitor arrives high above the system, looking at the planets rather than at any one of them.
  useEffect(() => { if (visiting && !intro) openSystem() }, [visiting, intro])
  const walkerPosition = useRef<Vec3 | null>(null)
  const movement = useRef(new Set<string>())
  useEffect(() => { if (surfaceSite) showWorkArea(null) }, [surfaceSite])
  // Going back to orbit plays the take-off first (SurfaceCamera); leaveSurface ends the visit once the camera is up.
  const [takingOff, setTakingOff] = useState(false)
  const leaveSurface = useCallback(() => { setTakingOff(false); setSurfaceSite(null); setFieldCard(null); setEncounter(null); movement.current.clear() }, [])
  const returnToOrbit = useCallback(() => { setFieldCard(null); setEncounter(null); movement.current.clear(); setTakingOff(true) }, [])
  // D-108: any clicked place on the map, if its ground can be stood on.
  const land = useCallback((direction: Vec3) => {
    if (landingQuality(world, direction) > 0.13) return false
    movement.current.clear()
    landedBeside.current = false
    setFieldCard(null)
    setEncounter(null)
    setLandingVisit(visit => visit + 1)
    setTakingOff(false)
    setSurfaceSite({ direction }); setLandTarget(null)
    setMapOpen(false)
    const first = guideOnLanding(registry, world.seed)
    if (first) setGuide(first)
    return true
  }, [world, registry])
  // Debug only: the performance test lands on the first standable ground it finds, and leaves again, without the map.
  useEffect(() => {
    if (!debug) return
    const landAnywhere = () => {
      const count = 400
      for (let i = 0; i < count; i += 1) {
        const y = 1 - 2 * (i + 0.5) / count, ring = Math.sqrt(1 - y * y), turn = i * Math.PI * (3 - Math.sqrt(5))
        if (land([Math.cos(turn) * ring, y, Math.sin(turn) * ring] as Vec3)) return true
      }
      return false
    }
    // The performance test leaves at once, without the take-off; __takeOff plays it.
    Object.assign(window, { __landAnywhere: landAnywhere, __returnToOrbit: leaveSurface, __takeOff: returnToOrbit })
  }, [debug, land, leaveSurface, returnToOrbit])
  // D-113: an exclamation mark shows where the Star Poacher is. Pressing it lands next to him: on his own spot if that ground
  // can be stood on, otherwise on the nearest standable ground around it.
  const poacherMark = useRef<HTMLButtonElement>(null)
  // The capture plays only while the Drifter is on this planet's surface near him. Tell the simulation where the Drifter is.
  useEffect(() => {
    const tell = () => setWitness(useRunStore, surfaceSite ? visitPose.current?.feet ?? null : null)
    tell()
    const timer = window.setInterval(tell, 200)
    return () => { window.clearInterval(timer); setWitness(useRunStore, null) }
  }, [useRunStore, surfaceSite])
  const poacherPending = useRunStore(state => !!state.poachers?.[0]?.pending)
  const poacherHere = useRunStore(state => !!state.poachers?.[0] && !state.poachers[0].aboard)
  // Uncaught, he leaves a trace: the mark stays on the planet he left until he is caught or lands somewhere else.
  const poacherTrace = registry.poachers(ledger => ledger.lastSeen?.planet === seed)
  const poacherSeed = registry.poachers(ledger => ledger.place.kind === 'planet' ? ledger.place.seed : ledger.lastSeen?.planet ?? null)
  // Land on standable ground beside a point, not on it: first south-east of it, then the other sides, then further out.
  // D-130: the Joystick held in orbit lands on the middle of the view, or the nearest standable ground to it.
  const landAtCentre = useCallback(() => {
    const { azimuth, polar } = systemViewFrame
    const at = unit([Math.sin(polar) * Math.sin(azimuth), Math.cos(polar), Math.sin(polar) * Math.cos(azimuth)] as Vec3)
    if (land(at)) return true
    const { north, east } = surfaceBasis(at)
    for (let reach = 0.06; reach <= 1.1; reach += 0.06) for (let i = 0; i < 12; i += 1) {
      const angle = i * Math.PI / 6
      if (land(unit([0, 1, 2].map(axis => at[axis] * Math.cos(reach) + (east.getComponent(axis) * Math.cos(angle) + north.getComponent(axis) * Math.sin(angle)) * Math.sin(reach)) as Vec3))) return true
    }
    return false
  }, [land])
  const landBeside = useCallback((where: Vec3, reaches: number[]) => {
    const at = unit(where), radius = Math.hypot(...where)
    const { north, east } = surfaceBasis(at)
    for (const reach of reaches) for (let i = 0; i < 8; i += 1) {
      const angle = -Math.PI / 4 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 4
      const along = reach / Math.max(radius, 0.5)
      const spot = unit([0, 1, 2].map(axis => at[axis] + (east.getComponent(axis) * Math.cos(angle) + north.getComponent(axis) * Math.sin(angle)) * along) as Vec3)
      if (land(spot)) return true
    }
    return false
  }, [land])
  const landOnPoacher = useCallback(() => {
    const body = useRunStore.getState().poachers?.[0]
    const trace = registry.poachers.getState().lastSeen
    const where = body ? body.position : trace?.planet === useRunStore.getState().seed ? trace.spot : null
    if (!where) return
    // Close enough to watch and to call a Sentinel. The landing is framed as a scene (poacherStage below) until the
    // player walks, so the side it lands on does not decide whether he can be seen.
    if (landBeside(where, [0.25, 0.32, 0.18, 0.45, 0.6])) landedBeside.current = true
  }, [useRunStore, registry, landBeside])
  // A Star Poacher scene on the surface, framed by the camera (views/stageFraming.ts): after landing beside him by his
  // marker (until the player walks: walking hands the camera back, see SurfaceCamera),
  // while a called Sentinel is on its way or holding him, and while he is held for the cart. Only near the Drifter.
  const landedBeside = useRef(false)
  const poacherHead = useRef<Vec3 | null>(null)
  const poacherStage = useCallback((): SceneStage | null => {
    const stage = stageNow()
    // Debug: what the scene framing sees, and why there is none.
    if (debug) Object.assign(window, { __poacherStage: stage ?? stageWhy.current })
    return stage
  }, [debug])
  const stageWhy = useRef('')
  const stageNow = useCallback((): SceneStage | null => {
    const state = useRunStore.getState()
    const body = state.poachers?.[0]
    const feet = visitPose.current?.feet
    const framing = tuning.poacher.stage
    const cart = state.carts?.[0]
    // Sent away: the rover leaving with him aboard is watched until it is past `cartNear` (and kept out of the camera).
    if (body?.aboard && cart && feet && distance(cart.position, feet) <= framing.cartNear * 1.5) {
      return { key: 'sent-away', actors: [[cart.position]], sizes: [framing.rover] }
    }
    if (!body || body.aboard || !feet) { stageWhy.current = 'no poacher or no Drifter'; return null }
    if (distance(body.position, feet) > tuning.poacher.witness) { stageWhy.current = `too far: ${distance(body.position, feet).toFixed(2)}`; return null }
    const deputy = state.deputy && state.deputy.phase !== 'going-home' ? state.deputy : null
    if (!deputy && !body.seizedBy && !landedBeside.current) { stageWhy.current = 'no scene'; return null }
    const placeOf = (id: string) => {
      const resident = state.residents.find(candidate => candidate.id === id)
      return resident ? residentPlaces.current.get(resident.id) ?? resident.position : null
    }
    // Him: his feet, and his head as drawn brought down to the ground (leaning into a hole, it is not above his feet).
    const head = poacherHead.current
    const actors: StageActor[] = [head ? [body.position, unit(head).map(axis => axis * Math.hypot(...body.position)) as Vec3] : [body.position]]
    const sizes: SceneStage['sizes'] = [undefined]
    const helper = deputy ? placeOf(deputy.residentId) : body.captorId ? placeOf(body.captorId) : null
    if (helper && distance(helper, body.position) <= framing.helperNear) {
      // A Sentinel on its way is framed where it is and a little further along toward him, so the shot holds as it walks.
      const gap = distance(helper, body.position)
      const ahead = gap > 0.05 && deputy?.phase === 'coming'
        ? helper.map((axis, i) => axis + (body.position[i] - axis) * Math.min(1, framing.lead / gap)) as Vec3 : null
      actors.push(ahead ? [helper, ahead] : [helper])
      sizes.push(undefined)
    }
    if (cart && distance(cart.position, body.position) <= framing.cartNear) {
      // Driving up, it is framed where it is and a little further along toward him, as a walking Sentinel is.
      const gap = distance(cart.position, body.position)
      const ahead = cart.phase === 'driving' && gap > 0.05
        ? cart.position.map((axis, i) => axis + (body.position[i] - axis) * Math.min(1, framing.lead / gap)) as Vec3 : null
      actors.push(ahead ? [cart.position, ahead] : [cart.position])
      sizes.push(framing.rover)
    }
    const phase = deputy ? deputy.phase : body.seizedBy ? `held-${cart?.phase ?? 'none'}` : 'landed'
    return { key: `${phase}-${actors.length}`, actors, sizes }
  }, [useRunStore])
  const visitUnhappyResident = useCallback((creatureId: string) => {
    const resident = useRunStore.getState().residents.find(resident => resident.creatureId === creatureId)
    if (!resident) return
    // The Drifter lands a few steps away and the resident comes over to meet it (ResidentsView), so the two can talk
    // face to face. Landing on top of the resident put the camera inside its hill.
    if (!landBeside(resident.position, [0.4, 0.32, 0.5, 0.25, 0.65])) {
      movement.current.clear()
      setFieldCard(null)
      setMapOpen(false)
      setLandTarget(null)
      setLandingVisit(visit => visit + 1)
      setTakingOff(false)
      setSurfaceSite({ direction: unit(resident.position) })
    }
    setGuide(null)
    setEncounter(creatureId)
  }, [useRunStore, landBeside])
  useEffect(() => { if (debug) Object.assign(window, { __visitResident: visitUnhappyResident }) }, [debug, visitUnhappyResident])
  const encounterTarget = useCallback(() => {
    const resident = useRunStore.getState().residents.find(resident => resident.creatureId === encounter)
    return resident ? residentPlaces.current.get(resident.id) ?? resident.position : null
  }, [useRunStore, encounter])
  // What the surface camera frames (views/stageFraming.ts): the resident the Drifter talks to, face to face, while a
  // conversation lasts; otherwise a Star Poacher scene, if one is under way.
  const cameraStage = useCallback((): SceneStage | null => {
    if (encounter) {
      const partner = encounterTarget()
      return partner ? { key: 'talk', actors: [[partner]], talk: true } : null
    }
    return poacherStage()
  }, [encounter, encounterTarget, poacherStage])
  // Where the speech bubbles hang: just above the Drifter's head and the resident's.
  const encounterSpeakers = useCallback(() => {
    const above = (at: Vec3 | null | undefined, height: number) => at ? at.map((axis, i) => axis + unit(at)[i] * height) as Vec3 : null
    return {
      you: above(visitPose.current?.feet, tuning.drifter.height * tuning.poacher.stage.drifterScale + 0.02),
      them: above(encounterTarget(), tuning.residents.look.talkHead),
    }
  }, [encounterTarget])
  // What the camera must see in a conversation: both speakers, from just above their feet to their heads. Plants and
  // antennas in the way are hidden until it ends (StructuresView).
  const encounterSight = useCallback(() => {
    const { you, them } = encounterSpeakers()
    const feet = visitPose.current?.feet, partner = encounterTarget()
    const lift = (at: Vec3) => at.map((axis, i) => axis + unit(at)[i] * 0.05) as Vec3
    return {
      points: [you, them, feet ? lift(feet) : null, partner ? lift(partner) : null].filter((point): point is Vec3 => !!point),
      speakers: feet && partner ? [feet, partner] as [Vec3, Vec3] : null,
    }
  }, [encounterSpeakers, encounterTarget])
  const inspectSurface = useCallback((ray: { origin: Vec3; direction: Vec3 }) => {
    const state = useRunStore.getState()
    const card = inspectVisit(ray.origin, ray.direction, {
      seed: state.seed,
      nameOf: (seed: string) => planetName(seed, registry.homeSeed),
      residents: state.residents,
      shown: residentPlaces.current,
      structures: state.structures,
      tick: state.simTick,
      pose: visitPose.current,
      pits: state.pits,
      habitat: state.habitat,
      patches: state.patches,
      poachers: state.poachers,
      ledger: registry.poachers.getState(),
      deputy: state.deputy,
      densityAt: world.densityAt.bind(world),
    })
    setFieldCard(card)
  }, [useRunStore, registry, world])
  // D-113, 2026-11-29: the player calls a Nut Sentinel on the Star Poacher; it comes and holds him for the prison cart.
  const catchPoacher = useCallback((id: 'call-sentinel') => {
    if (id !== 'call-sentinel') return
    const state = useRunStore.getState()
    const feet = visitPose.current?.feet
    if (feet && canCall(state, feet)) callSentinel(world, useRunStore)
    setFieldCard(null)
  }, [useRunStore, world])
  const [radius, setRadius] = useState<number>(tuning.brush.radius.default)
  const [meshRevision, setMeshRevision] = useState(0)
  const [message, setMessage] = useState(messages.terrain)
  const [flights, setFlights] = useState<CollectFlight[]>([])
  const projectRef = useRef<ProjectToScreen | null>(null)
  const slotRefs = useRef<Partial<Record<ResourceCategory, HTMLElement | null>>>({})
  const lastManualTool = useRef<ManualTool>('terrain')
  const [fps, setFps] = useState<number | null>(null)
  // Autopilot is a state of the crew rather than a mode: it runs the crew exactly as Auto does, but nobody places anything.
  const mode: 'auto' | 'manual' = autopilotOn || activeTool === 'auto' ? 'auto' : 'manual'
  const manualTool: ManualTool = activeTool === 'detector' ? 'detector' : 'terrain'
  const scanResults = useMemo(() => detector.center
    ? detectedClusters(clusters, detector.center, detector.radius).filter(({ id }) => !collectedIds.includes(id)) : [],
  [clusters, detector.center, detector.radius, collectedIds])
  const arrive = useCallback((flight: CollectFlight) => {
    setFlights((current) => current.filter(({ key }) => key !== flight.key))
  }, [])

  const flyCollected = useCallback((collected: ResourceCluster[]) => {
    setFlights((current) => [...current, ...collected.map((cluster) => ({
      key: cluster.id, category: cluster.category,
      from: projectRef.current?.(cluster.position) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    }))])
  }, [])

  const selectTool = useCallback((tool: ManualTool | 'auto') => {
    if (tool !== 'auto') lastManualTool.current = tool
    useRunStore.setState((state) => ({ loadout: { ...state.loadout, activeTool: tool } }))
    setMessage(messages[tool])
  }, [useRunStore])

  const selectMode = useCallback((next: PlayMode) => {
    // When switching modes, cancel autopilot if it's running
    if (useRunStore.getState().autopilot.enabled) {
      cancelAutopilot(useRunStore)
    }
    selectTool(next === 'auto' ? 'auto' : lastManualTool.current)
  }, [selectTool, useRunStore])

  // The guide starts in Manual so the tools step can show the way to Auto.
  useEffect(() => { if (introPhase === 'guide') selectMode('manual') }, [introPhase, selectMode])

  const handOver = useCallback(() => {
    if (!startAutopilot(useRunStore, world, useRunStore.getState().autopilot.counts)) return
    showWorkArea(null)
    setMessage('')
  }, [useRunStore, world])

  // Once the guide is over the crew takes the planet: Auto with Autopilot already ON.
  const wasGuide = useRef(false)
  useEffect(() => {
    const finished = wasGuide.current && introPhase === 'done'
    wasGuide.current = introPhase === 'guide'
    if (!finished || useRunStore.getState().autopilot.enabled) return
    useRunStore.setState((state) => ({ loadout: { ...state.loadout, activeTool: 'auto' } }))
    handOver()
  }, [introPhase, useRunStore, handOver])

  const takeOver = useCallback(() => {
    cancelAutopilot(useRunStore)
    setMessage(messages.auto)
  }, [useRunStore])

  const adjustRadius = useCallback((direction: number) => {
    setRadius((current) => Math.max(tuning.brush.radius.min,
      Math.min(tuning.brush.radius.max, Math.round((current - direction * tuning.brush.radius.step) * 100) / 100)))
  }, [])

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (introOpen || surfaceSite || mapOpen) return
      const key = event.key.toLowerCase()
      const editing = !!useSession.getState().visiting
      if ((key === 'o' || key === 'escape') && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey
        && !(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
        if (key === 'escape') escapeSystem()
        else if (canPull || useSystemView.getState().phase !== 'orbit') toggleSystem()
        return
      }
      // While pulled back only the mode keys still work: the crew keeps running, tools do nothing.
      if (useSystemView.getState().phase !== 'orbit' && !['a', 'm'].includes(key)) return
      if (editing || !['f', 'd', 't', 'a', 'm'].includes(key) || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement && event.target.closest('button, input, textarea, select, [contenteditable]')) return
      const current = useRunStore.getState().loadout.activeTool
      if (key === 'a' || key === 'm') {
        event.preventDefault()
        selectMode(key === 'a' ? 'auto' : 'manual')
        return
      }
      if (current === 'auto' || useRunStore.getState().autopilot.enabled) return
      event.preventDefault()
      if (key === 'd' || key === 't') selectTool(key === 'd' ? 'detector' : 'terrain')
      else if (current === 'terrain') cycleTerrainMode(useRunStore)
    }
    window.addEventListener('keydown', keyDown)
    return () => window.removeEventListener('keydown', keyDown)
  }, [useRunStore, selectTool, selectMode, surfaceSite, mapOpen, introOpen, canPull])

  const target = useCallback((point: { x: number; y: number; z: number }, alt: boolean, ctrl: boolean) => {
    if (surfaceSite || mapOpen || visiting || useRunStore.getState().autopilot.enabled) return
    const tool = useRunStore.getState().loadout.activeTool
    if (tool === 'auto') {
      const center: [number, number, number] = [point.x, point.y - VOXEL_WORLD_SIZE / 2, point.z]
      const state = useRunStore.getState()
      if (state.loadout.autoRobot === 'builder') {
        const robot = state.builders[0]
        if (!robot) return
        placeBuilder(useRunStore, world, robot.id, center, robot.area?.radius ?? tuning.builder.area.default)
        setMessage('Leveler placed. Press Start.')
      } else if (state.loadout.autoRobot === 'gardener') {
        const robot = state.gardeners[0]
        if (!robot) return
        placeGardener(useRunStore, world, robot.id, center, robot.area?.radius ?? tuning.gardener.area.default)
        setMessage('Gardener placed. Press Start.')
      } else if (state.loadout.autoRobot === 'rigger') {
        const robot = state.riggers[0]
        if (!robot) return
        placeRigger(useRunStore, world, robot.id, center, robot.area?.radius ?? tuning.rigger.area.default)
        setMessage('Rigger placed. Press Start.')
      } else {
        const robot = state.robots[0]
        if (!robot) return
        placeRobot(useRunStore, world, robot.id, center, robot.area?.radius ?? tuning.miner.area.default)
        setMessage('Miner placed. Press Start.')
      }
      return
    }
    if (tool === 'detector') {
      const center: [number, number, number] = [point.x, point.y - VOXEL_WORLD_SIZE / 2, point.z]
      scanWithDetector(useRunStore, center)
      const found = detectedClusters(useRunStore.getState().resourceClusters, center, detector.radius)
      setMessage(`Local scan: ${found.length} signal${found.length === 1 ? '' : 's'}`)
      return
    }
    const terrain = modeForClick(useRunStore.getState().loadout.terrainMode, alt, ctrl)
    if (!terrain) return
    const orientation = useRunStore.getState().loadout.flattenOrientation
    const result = useTerrainTool(world, useRunStore, terrain, point, radius, orientation)
    if (result.changed) pruneStructures(world, useRunStore)
    const collected = result.changed ? collectExposedResources(world, useRunStore) : []
    if (result.changed) updateSiteIndicators(useRunStore)
    if (collected.length > 0) flyCollected(collected)
    setMessage(collected.length > 0
      ? `Collected ${collected.map(({ category }) => category).join(', ')}`
      : result.changed
      ? `${terrain === 'dig' ? 'Dug' : terrain === 'add' ? 'Added' : `Flattened (${orientation})`} / ${result.removedSamples} removed, ${result.addedSamples} added samples`
      : 'No terrain changed at this point')
  }, [world, useRunStore, radius, detector.radius, flyCollected, surfaceSite, mapOpen, introOpen, visiting])

  const hint = visiting && !surfaceSite ? [['Right drag', 'turn'], ['Wheel', 'zoom'], ['Click', 'focus'], ['O', 'system view']] : surfaceSite
    ? [['WASD / arrows', 'walk'], ['Shift', 'hurry'], ['Space', 'jump'], ['Drag', 'look'], ['Click', 'inspect'], ['1 / 2 / 3', 'wave / kneel / sit'], ['Esc', 'orbit']]
    : pulledBack ? [['Right drag', 'turn'], ['Wheel', 'zoom'], ['Click', 'focus'], ['Esc', 'back'], ['O', 'orbit view']]
    : autopilotOn
    ? [['Right drag', 'orbit'], ['A', 'auto'], ['M', 'manual']]
    : mode === 'auto'
    ? [['Click', `place ${crewNames[autoRobot]}`], ['Right drag', 'orbit'], ['M', 'manual']]
    : [['Click', manualTool === 'detector' ? 'scan' : terrainMode === 'dig' ? 'dig' : terrainMode === 'add' ? 'add' : 'flatten'],
      ['Right drag', 'orbit'], ['D / T', 'detector / terrain'], ['F', 'cycle mode'], ['Wheel', 'brush'], ['A', 'auto']]

  return (
    <>
    <Starfield view={viewMode} />
    <main inert={guideLocked || bankrupt} aria-hidden={guideLocked || bankrupt || undefined} data-intro={introPhase === 'overview' ? 'overview' : cinematic ? 'wave' : undefined} data-view={viewMode} data-surface={world.surface} data-visiting={visiting ? '' : undefined} data-console-panel={!introOpen ? consolePanel : undefined} data-record={recording ? '' : undefined}>
      {introPhase === 'overview' && <div className="arrival-viewport" />}
      <div className="app-topbar">
        <header className="brand">
          <h1>Tiny Den<ShovelT /></h1>
        </header>
        {!introOpen && <WorldClock registry={registry} />}
        <nav className="project-nav" aria-label="Project navigation">
          {cloudConfigured && !introOpen && <button className="save-world topbar-icon" aria-label="Visit worlds" title="Visit worlds" onClick={() => { if (!introOpen && hasUnsavedChanges()) setLeaving('visit'); else setVisitOpen(true) }}><Icon name="globe" /></button>}
          {!visiting && !introOpen && !surfaceSite && <button type="button" className="topbar-icon" aria-label="Outfit" title="Outfit" onClick={() => setOutfitOpen(true)}><Icon name="shirt" /></button>}
          <ConsoleStatus />
          <SettingsMenu />
          <a href="/" className="topbar-icon" aria-label={visiting ? 'Leave' : 'Home'} title={visiting ? 'Leave' : 'Home'} onClick={event => {
            if (cloudConfigured && hasUnsavedChanges()) { event.preventDefault(); setLeaving('home') }
          }}><Icon name="home" /></a></nav>
        {saveNote && <p className="save-note" role="status" onAnimationEnd={() => setSaveNote('')}>{saveNote}</p>}
      </div>
      <Canvas className="world-canvas" camera={{ position: [0, 0, 8], fov: 42 }} dpr={recording ? Math.min(2, window.devicePixelRatio || 1) : qualityDpr[quality]}
        onPointerMissed={event => { if (event.button === 0) clearFocus() }}
        fallback={<p className="fallback">This game needs a browser with WebGL2 enabled.</p>}>
        {introPhase === 'wave' || introPhase === 'reveal' ? <OpeningGreeting dusk={introPhase === 'reveal'} /> : <>
        {(hasIntro || outfitOpen) && <ArrivalScene world={world} phase={outfitOpen ? 'customize' : introPhase} preview={arrivalPreview} visible={!surfaceSite} worldLights={worldLights}
          onLand={welcomeArrival} onOverview={guideArrival} />}
        <group visible={introPhase !== 'customize' && !outfitOpen}>
        {/* VIS-01, D-027: warm white studio with one soft key light. */}
        <SkySync />
        <group ref={worldLights}>
        <ambientLight intensity={0.55} />
        <hemisphereLight args={[palette.light.sky, palette.light.ground, 1.8]} />
        <directionalLight position={tuning.visual.sun} intensity={2} />
        <directionalLight position={[-3, -5, 2]} intensity={1.3} color={palette.light.sky} />
        <directionalLight position={[2, 1, -5]} intensity={0.6} />
        </group>
        {surfaceSite ? <SurfaceCamera key={landingVisit} world={world} start={surfaceSite.direction}
          positionRef={walkerPosition} movement={movement} onExit={returnToOrbit} leaving={takingOff} onLeft={leaveSurface}
          onInspect={encounter || takingOff ? undefined : inspectSurface} poseRef={visitPose} stage={cameraStage} /> : !cinematic && <OrbitCamera onWheel={adjustRadius} />}
        {!surfaceSite && !cinematic && <SystemCamera layout={layout} planets={systemWorlds} store={useRunStore} />}
        {!surfaceSite && <SystemWorlds planets={systemWorlds} layout={layout} registry={registry} />}
        {!surfaceSite && <ActiveReadouts store={useRunStore} seed={seed} />}
        {!surfaceSite && <SystemArcs planets={systemWorlds} layout={layout} store={useRunStore} />}
        {!surfaceSite && <RailRoutes layout={layout} store={useRunStore} />}
        <PlanetView world={world} baseRadius={planetConfig(seed).radius * VOXEL_WORLD_SIZE} clusters={clusters} collectedIds={collectedIds} radius={radius * brushScale(surfaceOf(seed))} detectorRadius={detector.radius}
          activeTool={introOpen || surfaceSite || pulledBack || autopilotOn || visiting ? 'explore' : activeTool === 'detector' ? 'detector' : activeTool === 'auto' ? 'miner' : 'terrain'} selectedMode={terrainMode}
          flattenOrientation={flattenOrientation} onTarget={target} onLandHover={setLandTarget} />
        <AtmosphereView seed={seed} world={world} />
        <SurfaceRunner world={world} store={useRunStore} active={!introOpen && !bankrupt} />
        <DetectorView world={world} clusters={clusters} collectedIds={collectedIds} center={detector.center} radius={detector.radius}
          active={!surfaceSite && activeTool === 'detector'} meshRevision={meshRevision} />
        {/* Only the first robot of each kind has a work area to show; the rest belong to Autopilot. */}
        {minerIds.split(',').filter(Boolean).map((id, index) => <MinerView key={id} robotId={id} world={world} store={useRunStore} active={mode === 'auto' || !!surfaceSite} selected={index === 0 && !autopilotOn && !surfaceSite && autoRobot === 'miner'} />)}
        {gardenerIds.split(',').filter(Boolean).map((id, index) => <PlacerView key={id} role="gardener" robotId={id} store={useRunStore} active={mode === 'auto' || !!surfaceSite} selected={index === 0 && !autopilotOn && !surfaceSite && autoRobot === 'gardener'} />)}
        {riggerIds.split(',').filter(Boolean).map((id, index) => <PlacerView key={id} role="rigger" robotId={id} store={useRunStore} active={mode === 'auto' || !!surfaceSite} selected={index === 0 && !autopilotOn && !surfaceSite && autoRobot === 'rigger'} />)}
        {builderIds.split(',').filter(Boolean).map((id, index) => <BuilderView key={id} robotId={id} store={useRunStore} active={mode === 'auto' || !!surfaceSite} selected={index === 0 && !autopilotOn && !surfaceSite && autoRobot === 'builder'} />)}
        <StructuresView store={useRunStore} world={world} clearSight={surfaceSite && encounter ? encounterSight : undefined} />
        <PatchesView store={useRunStore} />
        <RoadsView world={world} store={useRunStore} />
        <SpaceportView world={world} store={useRunStore} onSurface={!!surfaceSite} />
        <WarehouseView world={world} store={useRunStore} />
        <ResidentsView audioActive={!introOpen && phase === 'orbit'} focusCreature={encounter} world={world} store={useRunStore} visitRef={visitPose} placesRef={residentPlaces} onSurface={!!surfaceSite} />
        <PoacherView store={useRunStore} headRef={poacherHead} />
        <ResidentRunner world={world} store={useRunStore} active={mode === 'manual' && !bankrupt && !introOpen} />
        <SignalView store={useRunStore} />
        {!surfaceSite && !pulledBack && <DistantPlanetsView store={useRunStore} seed={seed}
          onHover={planet => setMessage(planet ? `Distant planet ${planet.name} · click to see it in the system view` : messages[mode === 'auto' ? 'auto' : manualTool])}
          onSelect={planet => openSystem(planet.seed)} />}
        <MinerRunner world={world} store={useRunStore} active={mode === 'auto' && !bankrupt && !introOpen && !visiting} onCollect={flyCollected} />
        {/* D-107: a visitor does not start the owner's robots or world clock. */}
        <BackgroundRunner store={useRunStore} active={!introOpen && !bankrupt && !visiting} />
        <ScreenProjector projectRef={projectRef} sphereRef={sphereRef} />
        {tuning.poacher.showBeacon && !surfaceSite && !pulledBack && <PoacherBeacon store={useRunStore} markerRef={poacherMark} />}
        <RemeshScheduler world={world} freezeLod={introPhase === 'overview'} onRemesh={() => setMeshRevision((revision) => revision + 1)} />
        <QualityGovernor paused={introOpen || !!surfaceSite} />
        {debug && <FrameMeter onSample={setFps} />}
        {debug && <DebugHandles />}
        </group>
        </>}
        {debug && perfEnabled() && <PerfProbe />}
      </Canvas>
      {recording && <div className="record-frame" aria-hidden="true" />}
      {recording && <RecordInfo canMove={!surfaceSite && !cinematic && !pulledBack} />}
      {debug && perfEnabled() && <PerfPanel />}
      <div className="left-sidebar" data-folded={folded.left && !visiting}>
        {visiting ? null : <>
        <span className="rail-tag banner" aria-hidden="true">Crew</span>
        {foldButton('left', 'crew')}
        <div className="sidebar-controls"><ModeSwitch mode={mode} onChange={selectMode} /></div>
        <section className="panel" tabIndex={0} aria-label={mode === 'auto' ? 'Auto mode controls' : 'Manual mode controls'}>
        {mode === 'auto'
          ? <AutoPanel useRunStore={useRunStore} onMessage={setMessage} onStartAutopilot={handOver} onCancelAutopilot={takeOver} />
          : <ManualPanel useRunStore={useRunStore} tool={manualTool} terrainMode={terrainMode} flattenOrientation={flattenOrientation}
            brush={radius} onBrush={setRadius} onTool={selectTool} detectorCount={detector.center ? scanResults.length : null} />}
        <p className="action-message" aria-live="polite" title={message}>{message}</p>
        </section>
        </>}
      </div>
      {visiting && !introOpen && <OwnerPresence owner={visiting} />}
      {visiting && !introOpen && !surfaceSite && <VisitorGuide owner={visiting} />}
      <div className="right-sidebar" data-folded={folded.right}>
        <span className="rail-tag banner" aria-hidden="true">Planet</span>
        {foldButton('right', 'planet')}
        <PlanetBoard onResident={visitUnhappyResident} store={useRunStore} registry={registry} active={!introOpen && !bankrupt} nav={<>
          <MiniMap world={world} useRunStore={useRunStore} positionRef={walkerPosition} onOpen={() => { movement.current.clear(); setMapOpen(true) }} />
          {canPull && <button type="button" className="rail-icon" title="System overview" aria-label="System overview" onClick={() => openSystem()}><Icon name="orbit" /></button>}
          {surfaceSite && <button type="button" className="rail-icon" title="Return to orbit" aria-label="Return to orbit" onClick={returnToOrbit}><Icon name="fly" /></button>}
        </>} />
      </div>
      {flights.map((flight) => <CollectChip key={flight.key} flight={flight}
        target={slotRefs.current[flight.category] ?? null} onDone={() => arrive(flight)} />)}
      {debug && <DebugOverlay fps={fps} seed={seed} chunkCount={world.chunks.length}
        dirtyChunks={world.dirtyChunkCount} remeshMs={world.lastRemeshMs} lodCounts={world.lodCounts}
        residents={(({ peeking, hiding, moving, searching }) => `${peeking} peek · ${hiding} hide · ${moving} move · ${searching} search`)(residentSummary(useRunStore.getState().residents))}
        habitat={(({ residents, habitat }) => `${residents.filter(r => r.home && r.homeValid).length}/${residents.length} homes ok · ${habitat.candidates.length} dug · peak ${Math.max(0, ...residents.map(r => r.home ? disturbanceAt(habitat, r.home) : 0)).toFixed(2)}`)(useRunStore.getState())} />}
      {tuning.poacher.showBeacon && (poacherHere || poacherTrace) && !surfaceSite && !pulledBack && !mapOpen && <PoacherMarker markerRef={poacherMark} onLand={landOnPoacher} state={poacherPending ? 'pending' : poacherHere ? 'here' : 'last'} />}
      {!mapOpen && !surfaceSite && <LandHint target={landTarget} onLand={land} />}
      {mapOpen && <WorldMap world={world} useRunStore={useRunStore} positionRef={walkerPosition}
        onLand={land} onClose={() => setMapOpen(false)} />}
      {pulledBack && <SystemLabels planets={systemWorlds} layout={layout} sphereRef={sphereRef} alert={tuning.poacher.showBeacon ? poacherSeed : null} />}
      {pulledBack && <HoldToTravel planets={systemWorlds} layout={layout} sphereRef={sphereRef} />}
      <SystemWorldList planets={systemWorlds} />
      <ConsoleControl enabled={!introOpen && !bankrupt} planets={systemWorlds} layout={layout} sphereRef={sphereRef} canPull={canPull} surface={!!surfaceSite} onLand={landAtCentre} onLeaveSurface={returnToOrbit} />
      {!visiting && <LogisticsPanel useRunStore={useRunStore} planets={systemWorlds} />}
      <SystemCaption planets={systemWorlds} />
      {surfaceSite && encounter && <ResidentEncounter key={encounter} store={useRunStore} world={world} creatureId={encounter} readOnly={!!visiting} onClose={() => setEncounter(null)}
        project={projectRef} speakers={encounterSpeakers} />}
      {surfaceSite && !encounter && fieldCard && <FieldCardPanel card={fieldCard} onClose={() => setFieldCard(null)} onAction={catchPoacher} />}
      {guide && <ResidentGuidePanel kind={guide} seed={seed} store={useRunStore} onClose={() => setGuide(null)} />}
      <footer>{hint.map(([keys, action]) => <span key={keys}><kbd>{keys}</kbd>{action}</span>)}
        {surfaceSite && <div className="walk-pad" aria-label="Walking controls">{[['w', 'Forward ↑'], ['a', 'Left ←'], ['s', 'Back ↓'], ['d', 'Right →']].map(([key, label]) =>
          <button key={key} aria-label={label} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); movement.current.add(key) }}
            onPointerUp={() => movement.current.delete(key)} onPointerCancel={() => movement.current.delete(key)}
            onLostPointerCapture={() => movement.current.delete(key)} onBlur={() => movement.current.delete(key)}>{label}</button>)}</div>}
      </footer>
    </main>
    {(introPhase === 'wave' || introPhase === 'reveal' || introPhase === 'customize' || introPhase === 'landing') && <IntroMute />}
    {(introPhase === 'wave' || introPhase === 'reveal') && <OpeningTitle onReveal={revealIntro} onComplete={customizeIntro} onVisit={cloudConfigured ? () => setVisitOpen(true) : undefined} />}
    {(introPhase === 'reveal' || introPhase === 'customize' || introPhase === 'landing') && <ContractorSetup entering={introPhase === 'reveal'} departing={introPhase === 'landing'} onPreview={setArrivalPreview} onComplete={beginArrival} onBack={() => setIntroPhase('wave')} />}
    {outfitOpen && <ContractorSetup editing onPreview={setArrivalPreview} onComplete={closeOutfit} onBack={cancelOutfit} />}
    {arrivalPhase && <ArrivalGuide phase={arrivalPhase} mode={mode} name={useContractor.getState().name || 'Contractor'} onOverview={overviewArrival} onComplete={completeIntro} />}
    <DiscoveryGuide store={useRunStore} planets={systemWorlds} layout={layout} sphereRef={sphereRef} enabled={!introOpen && !visiting && !bankrupt && !surfaceSite && !mapOpen && !outfitOpen && !leaving && !visitOpen} />
    {leaving && <LeaveDialog onLeave={leaving === 'home' ? leaveWorld : () => { setLeaving(null); setVisitOpen(true) }} onStay={() => setLeaving(null)} />}
    {visitOpen && <VisitDialog ownName={ownName} onClose={() => setVisitOpen(false)} />}
    {bankrupt && <GameOver />}
    <SystemVeil />
    </>
  )
}
