// TERR-02, TERR-03, DET-01/04: mirrored in docs/tuning.md; OQ-10 remains provisional.
import type { ResidentKind } from '../content/residents'

export const tuning = {
  // Prototype balance; credits, kW, and credits per kW-minute.
  economy: { startingCapital: 0, bankruptcyLimit: -50, mineralPrice: 40, electricityRate: 0.55, manualTerrainRate: 0.02,
    power: { miner: 6, gardener: 3, rigger: 3, builder: 8 } },
  ecology: { baseline: 60, plantValue: 0.09, terrainLoss: 60, preparedSamples: 10000 },
  // D-066: one unit of construction material per density sample a robot removes. Ore found in clusters is sold on delivery
  // while autoSellOre is true (D-039); false keeps it in economy.mineralStock.
  materials: { unitPerSample: 1, autoSellOre: true },
  // D-067: credits, whole units and logistics ticks (one per simulation tick of the planet being played). A route costs
  // `routeBase` plus `routePerUnit` per world unit between the planets and takes `ticksPerUnit` ticks per unit. `lot` is
  // the size of the shipment button.
  logistics: { spaceportCost: 40, routeBase: 30, routePerUnit: 4, ticksPerUnit: 90, capacity: 60, feePerUnit: 0.1, lot: 20 },
  diaspora: { probeSites: 96, maxCap: 8, checkEvery: 120, travelLine: 0.45, fluffLine: 0.35, crystalLine: 0.55, betterBy: 0.05, cooldownTicks: 600, quietBelow: 0.2, sunnyAbove: 0.15 },
  // D-068: how a visitor judges a place. Comfort is a weighted sum in 0..1 (material fit, stable home, quiet, company of
  // its own species, plus a personal `bias`; the weights belong to each species, see content/species.ts); belonging integrates comfort − 0.5 by `rate` at every check. After a
  // `trialTicks` trial, belonging at or above `establishAt` settles it for good and at or below `homesickAt` makes it
  // homesick; coming back needs `recoverAt` and losing "established" needs belonging below `keepAbove` (the gap is the
  // hysteresis). A change of life waits `cooldownTicks`. A homesick visitor boards a free return train after
  // `returnAfterTicks`, if a route reaches home. A colony is `colonyMin` or more of one species with homes within `colonyRadius`.
  migration: {
    trialTicks: 900, rate: 0.05, bias: 0.05, startBelonging: 0.5,
    foreignFit: 0.2, companyRadius: 1.2, companyFull: 2,
    establishAt: 0.85, keepAbove: 0.5, homesickAt: 0.15, recoverAt: 0.4,
    cooldownTicks: 300, returnAfterTicks: 1800, homelessGrace: 300, seatFee: 2, fitPull: 1, colonyRadius: 1.2, colonyMin: 2,
  },
  // D-069: a patch of shipped material. `cost` units are spent when the Builder has verified the patch; `radius` is
  // world units; `max` per planet; `tolerance` is how far the ground may move before the patch is gone.
  patches: { cost: 24, radius: 0.55, max: 12, tolerance: 0.12 },
  // D-070: walkers on a sampled ground graph. A node every `spacing` world units (at most `maxNodes`), each joined to its
  // `neighbours` nearest; an edge steeper than `maxSlope` (rise over run) is a cliff and blocks. An edge costs its length
  // times (1 + `slopeCost` × slope + `hazardCost` × disturbance). A new errand starts every `spawnEvery` ticks, at most
  // `maxTrips` at once; a walker covers `walkSpeed` cost per tick. Each crossing adds 1 heat (up to `heatCap`); every
  // `decayEvery` ticks heat is multiplied by `decay` and dropped below `heatFloor`. At `pathAt` heat an edge shows as a
  // desire path; at `roadAt` it wears into a road with no Builder or material. A resident on the ground leaves heat as it
  // walks too. A resident only follows a road if it lies within `roadReach` of both ends of its walk and the way along it is
  // at most `roadDetour` times the straight one. A search expands at most `expand` nodes.
  traffic: {
    spacing: 0.32, maxNodes: 900, neighbours: 6, maxSlope: 1.1, slopeCost: 1.5, hazardCost: 2,
    spawnEvery: 90, maxTrips: 6, walkSpeed: 0.02, decayEvery: 30, decay: 0.9942, heatFloor: 0.05, heatCap: 60,
    pathAt: 3, roadAt: 8, expand: 2500, rerouteLog: 6, roadReach: 0.7, roadDetour: 1.8,
  },
  // D-075: a worn road multiplies the cost of its edge by `factor` for the planet's material (ice melts, so it helps less).
  roads: { factor: { rock: 0.5, metal: 0.45, plastic: 0.5, fur: 0.6, ice: 0.65 } },
  grid: { resolution: 64 },
  chunk: { size: 16 },
  lod: { maxLevels: 3, fullDetailDistance: 7, bandWidth: 2.5 },
  brush: { radius: { min: 0.18, default: 0.38, max: 0.9, step: 0.08 } },
  flatten: { innerFraction: 0.75 },
  remesh: { timeBudgetMs: 6 },
  detector: { radius: 0.95, fadeWidth: 0.24 },
  // Resource glow leaking through the terrain surface, faded by world-space distance to each target.
  glow: { radius: 0.62, albedoMix: 0.75, emissive: 0.35 },
  // D-027: agreed visual style. Values mirror the component board and docs/tuning.md.
  visual: {
    contour: { spacing: 0.045, majorEvery: 5, heightRange: 0.3 },
    workArea: { innerSpacingFactor: 0.5 },
    // The key light's position (App.tsx). D-087: penitentes lean toward it.
    sun: [4, 6, 5],
    atmosphere: {
      strength: 0.23,
      rim: 0.35,
      points: 4200,
      floorChance: 0.15,
      lift: 0.02,
      falloff: { base: 0.05, dense: 0.24 },
      haloOpacity: 0.6,
      drift: { inner: 0.03, outer: 0.012 },
    },
  },
  // PLN-02, D-041: each signal planet draws size, relief and abundance independently; the home planet keeps `home`.
  // Radius and relief are fractions of the voxel world size; abundance multiplies the cluster counts below.
  planets: {
    home: { radius: 0.34, relief: 0.16, minerals: 1, residents: 1, shape: 'sphere', surface: 'rock' },
    // D-056/D-058: a wide size range, and relief down to exactly smooth. Only spheres carry relief; the other solids are bare geometry.
    radius: [0.17, 0.38], relief: [0, 0.2], minerals: [0.4, 2], residents: [0.3, 2],
    smoothBelow: 0.04,
    // Share of signal planets per solid, in order of `shapes`.
    shapes: ['sphere', 'cube', 'tetra', 'donut', 'apple', 'nail'], shapeWeights: [0.25, 0.15, 0.15, 0.15, 0.15, 0.15],
    // Signal planets draw each of the five materials with equal probability.
    surfaces: ['rock', 'metal', 'plastic', 'fur', 'ice'], surfaceWeights: [0.2, 0.2, 0.2, 0.2, 0.2],
    // Every size below is a multiple of the sphere radius the config asks for, chosen so the solid fits the voxel world.
    cubeHalf: 0.72, cubeRound: 0.15, tetraReach: 1.05,
    donut: { major: 0.78, minor: 0.42 },
    // The bite and the stem dimple are spheres centered just outside the apple, so no ray from the center crosses solid twice.
    apple: { bite: 0.5, biteReach: 1.12, biteDirection: [0.2, 0.25, 0.95], scallop: 0.24, dimple: 0.34 },
    nail: { scale: 0.85, shaft: 0.2, head: 0.62, headTop: 1.1, headBottom: 0.88, tip: -1.4, shoulder: -0.5 },
  },
  gen: {
    cluster: { mineral: { count: 14 } },
  },
  // D-060/D-061: planet surfaces. Rule multipliers per material are in content/surfaces.ts; these are the shared thresholds.
  surface: {
    // An edit this deep (world units) counts as a full scar.
    scarDepth: 0.16,
    // Elastic ground: a chunk starts closing after `restSeconds` without edits, and moves toward its original density
    // with this time constant, in steps of `stepSeconds`. Differences under `snap` finish at once.
    settle: { restSeconds: 3, timeConstant: 14, stepSeconds: 0.25, snap: 0.01 },
    // Fur: bald and combed ground regrows fully in `seconds`, in steps of `stepSeconds`.
    regrow: { seconds: 120, stepSeconds: 2 },
    // A resident on ground balder than this has lost its cover.
    exposedAbove: 0.5,
    // Hair shells: how many, how long (world units), strands per world unit, sway and droop as shares of the length.
    // When frames average over `slowFrame` seconds across `window` seconds, the shell count halves, down to none (SUR-14).
    fur: { shells: 16, length: 0.13, density: 46, wind: 0.14, droop: 0.28, maxLevel: 1, slowFrame: 0.034, window: 2, minShells: 4 },
    // Gardener on fur: radius of one cut, spacing along a line and between lines (world units), and the scar a cut leaves.
    shear: { radius: 0.13, along: 0.15, gap: 0.42, scar: 0.55 },
    // Ice: one chip per `everySamples` rock removed, as a polyhedron of `faces` planes, `size` brush radii across,
    // centered `offset` brush radii from the cut. Cracks reach `crackReach` brush radii.
    chip: { everySamples: 40, faces: 7, size: 0.75, offset: 0.9, crackReach: 2.2 },
    // A chip within `reach` of a burrow's tunnel blocks it with this chance, with a plug `plug` tunnel radii across.
    crack: { reach: 0.7, chance: 0.35, plug: 1.5 },
    // A robot over one spot for `afterTicks` melts a pit of `radius` under it every `everyTicks`.
    melt: { stillWithin: 0.05, afterTicks: 240, everyTicks: 45, radius: 0.16 },
    // Digging sound. Edits are spaced by at least `gapLoud` seconds, or `gapQuiet` below level `loudAbove`; `fullAt` rock
    // samples in one edit is full volume, and a robot's small steps never fall below `floor`.
    sound: { volume: 0.5, gapLoud: 0.05, gapQuiet: 0.42, loudAbove: 0.6, fullAt: 60, floor: 0.25 },
    // Transmissive planets render the extra pass at this share of the canvas (SUR-14).
    transmissionScale: 0.6,
    // Ice is read through, so everything painted on them looks darker than on opaque ground: contour ink,
    // resource tint and the grey atmosphere rim are scaled down here (multipliers on the opaque values).
    clear: { ink: 0.45, glowAlbedoMix: 0.3, rim: 0.3 },
    // Plastic: colored points added per excavated sample, up to `points`. They never leave (D-060).
    micro: { points: 2600, perSample: 0.5, size: 3 },
  },
  // AUT-01–12: fixed 30 Hz simulation; distances are world units, durations are ticks.
  miner: {
    tickRate: 30, maxStepsPerFrame: 3,
    scanRange: 2.6, scanTicks: 12, collectTicks: 10,
    hoverHeight: 0.4, travelSpeed: 0.03, arriveDistance: 0.06,
    digStep: 0.018, digRadius: 0.2,
    blockedTicks: 45, maxMoveTicks: 900, maxDigTicks: 600,
    area: { min: 0.6, default: 1.6, max: 2.4, step: 0.1 },
  },
  // AUT-14–16, D-057, D-063: the Gardener sows the flattest ground; plants grow and fill it in. The Rigger (below) raises antennas.
  gardener: {
    scanTicks: 12, workTicks: 24, hoverHeight: 0.4, travelSpeed: 0.03, arriveDistance: 0.06, maxMoveTicks: 900,
    candidates: 30, blockedScans: 3,
    plantMaxSlope: 0.35, antennaMaxSlope: 0.6,
    area: { min: 0.6, default: 1.6, max: 2.4, step: 0.1 },
  },
  // D-057: the Rigger raises antennas on the highest suitable ground; antennas are far apart, so it works a wider area.
  rigger: {
    scanTicks: 12, workTicks: 36, hoverHeight: 0.4, travelSpeed: 0.03, arriveDistance: 0.06, maxMoveTicks: 900,
    candidates: 40, blockedScans: 3,
    plantMaxSlope: 0.35, antennaMaxSlope: 0.6,
    area: { min: 0.6, default: 2.0, max: 2.4, step: 0.1 },
  },
  // D-050: the Builder repairs local holes and trims isolated bumps. D-123: it levels first (ground more than
  // `minBumpHeight` off its neighbourhood, either way, raising dips with soil), then fills holes deeper than
  // `minHoleDepth` once nothing is left to level; with a
  // warehouse it carries up to `carry` units of soil: it fetches `fetch` from the warehouse, and keeps what it trims.
  builder: {
    scanTicks: 12, workTicks: 18, hoverHeight: 0.4, travelSpeed: 0.03, arriveDistance: 0.06, maxMoveTicks: 900,
    candidates: 40, levelSamples: 60, blockedScans: 3,
    pattern: ['flatten', 'fill'], carry: 112, fetch: 56,
    surfaceProbeRadius: 0.38, surfaceProbeSamples: 8, minHoleDepth: 0.09, minBumpHeight: 0.06,
    flattenRadius: 0.35, fillRadius: 0.18, fillCost: 28,
    structureMargin: 0.15, residentMargin: 0.22, minerClearance: 0.45,
    area: { min: 0.6, default: 1.2, max: 2.4, step: 0.1 },
  },
  // Broadcasting: each pulse lasts `pulseSeconds`; distant planets start to appear after `planetsAfter` broadcasts.
  // D-045/D-046: residents sink into valid surface homes. Lengths are world units; durations are 30 Hz ticks.
  residents: {
    // Only the five fine-tuned clay residents participate in new worlds.
    activeKinds: ['facet', 'sentinel', 'cairn', 'moss', 'crystal'] as readonly ResidentKind[],
    tickRate: 30,
    initialCount: [11, 13], size: [0.75, 1.25], minSoilDepth: 0.45, maxSlopeDeg: 25, headroom: 0.18, minHomeSpacing: 0.5,
    homeCandidates: 24, homeCandidateSamples: 128, peekLift: 0.015, hideDepth: 0.075,
    // Initial burrows: groups of pockets under the surface, each with a slanted tunnel to the open air.
    burrows: { groups: 2, perGroup: 3, occupiedPerGroup: 2, groupSpread: 0.55, pocketRadius: 0.21, tunnelRadius: 0.14, depth: 0.6, slant: 0.5, minGap: 0.6 },
    // HAB-01: a home has room for the body, rock on most sides, and an opening that leads outside.
    shelter: { clearance: 0.05, rayLength: 0.6, rayStep: 0.08, minEnclosure: 0.7, accessReach: 1.6, accessNodes: 3000 },
    // HAB-02: every terrain edit adds local disturbance that fades each tick.
    disturbance: { radius: 0.9, manual: 1.4, robot: 0.3, cap: 3, decay: 0.97, merge: 0.3, maxSources: 32 },
    retreatLevel: 0.5, quietLevel: 0.15, quietTicks: 75, sustainedTicks: 240, fleeTicks: 60,
    wanderEvery: 300, wanderArc: 0.45, burrowBonus: 0.85,
    checkEvery: 15, searchRetryTicks: 90, maxSearchRetries: 6,
    search: { radius: 3.0, candidateLimit: 64, candidateMerge: 0.18, occupiedRadius: 0.3 },
    // D-126: every `every` ticks a calm resident whose comfort is below `below` (it is not at ease) compares its home with
    // free places within `radius`; one that scores `betterBy` more (0..1) wins it over, and it moves there; not again for
    // `cooldown` ticks after any move. A resident at ease stays, so neighbours do not keep regrouping.
    relocate: { every: 300, radius: 2.0, betterBy: 0.08, below: 0.8, cooldown: 1800 },
    cooldownTicks: 600, advantage: 0.12, companionRadius: 0.9, companionBonus: 0.04, distanceCost: 0.05,
    speed: 0.012, surfaceLift: 0.09, pathStep: 0.07, bodyRadius: 0.1,
    // D-055/D-059: presentation only. A calm resident lurks with `crown` of its height above ground (`hideCrown` while
    // hiding), but always deep enough to keep its eye rims at least `eyeCover` under ground, and surfaces now and then until
    // its eyes clear the ground by `eyeClear`. Models are built in model units and drawn at `modelScale` world units
    // per model unit, times the resident's size. Times are seconds.
    // Disturbance above `quietLevel` stops the peeks and makes it tremble, up to `tremble.amount` of `bodyRadius`.
    look: {
      modelScale: 0.2, crown: 0.3, hideCrown: 0.2, eyeClear: 0.14, eyeCover: 0.05,
      every: [6, 12], out: 2.8, rise: 0.3, climb: 1.1,
      // D-083: a drawn creature further than `near` (world units along the ground) from where it should be walks there
      // over the ground at no more than `speed` units a second (a little faster than the Drifter hurries), never in a line.
      walk: { near: 0.08, speed: 0.45 },
      // A resident the player visits to listen to walks out to `talkGap` from the Drifter and faces it; its speech
      // bubble hangs `talkHead` above its feet. It will not stand more than `talkDrop` below the Drifter's feet.
      talkGap: 0.26, talkHead: 0.17, talkDrop: 0.04,
      // D-094: on landing, bodies are built a few per frame, at least one, until this many milliseconds of a frame are
      // spent; a Fluff takes about 120 ms, the other clay residents 20–30, so a fur planet's fill in over a second.
      buildMs: 8,
      plants: { radius: 1.2, fullAt: 4, periodScale: 0.55, outBonus: 1.8 },
      glance: 0.9, glanceRate: 2.1,
      tremble: { amount: 0.2, roll: 0.18, rate: 11 },
    },
    // A signal planet draws its material's species 60% of the time; the remainder is shared equally by the others.
    nativeSpeciesChance: 0.6,
    // D-059: each species bends the shared rules. Simulation fields multiply the shared value: `speed`, `wander` (the
    // stroll interval: lower is more restless), `retreat` (noise needed to hide: higher is braver), `quiet` (calm needed
    // to come back out), `flee` (noise endured before moving away), `social` (companionBonus; negative seeks solitude),
    // `burrow` (burrowBonus) and `population` (surface residents at the start). `look` fields replace the shared ones,
    // except `tremble`, `gait`, `plants` and `scale`, which multiply. `glanceStyle`: snap holds each side, sweep pans
    // slowly, dart jumps between random directions.
    temperament: {
      facet: {},
      moss: { speed: 0.7, wander: 2.5, retreat: 1.3, quiet: 1.4, flee: 1.6, social: 1.3,
        look: { every: [10, 18], out: 5, glance: 0.4, glanceRate: 0.7, glanceStyle: 'sweep', tremble: 0.6, gait: 0.7, plants: 2 } },
      slab: { speed: 0.8, wander: 3, retreat: 1.6, quiet: 2, flee: 1.8, social: 1.5, population: 0.8,
        look: { every: [12, 20], out: 4.5, glance: 0.5, glanceRate: 0.5, glanceStyle: 'sweep', tremble: 0.5, gait: 0.75, crown: 0.4 } },
      crystal: { speed: 1.1, wander: 2, retreat: 0.65, quiet: 1.8, flee: 0.7,
        look: { every: [9, 16], out: 1.8, glance: 0.7, glanceRate: 3, glanceStyle: 'dart', tremble: 1.4 } },
      // D-095: the Nut Sentinel does not hide from noise; it stands and glares, and after `flee` ticks of it goes on
      // strike where it stands (screws itself into the ground) until it is quiet again.
      sentinel: { speed: 0.9, wander: 1.5, retreat: 1.4, quiet: 0.6, flee: 1.3, social: 0.6, population: 0.7, stand: true,
        look: { every: [4, 7], out: 4.5, glance: 1.2, glanceRate: 0.9, glanceStyle: 'sweep', tremble: 0.7 } },
      hermit: { speed: 0.6, wander: 4, retreat: 0.7, quiet: 2.2, flee: 1.2, social: -1.5, burrow: 1.6, population: 0.6,
        look: { every: [14, 24], out: 2, glance: 0.6, glanceRate: 2.6, glanceStyle: 'dart', crown: 0.45 } },
      cairn: { speed: 0.85, wander: 0.8, retreat: 0.9, social: 3, population: 1.4,
        look: { every: [5, 10], out: 3, glance: 0.8, glanceRate: 1.6, tremble: 1.2, gait: 0.8 } },
      periscope: { speed: 0.75, wander: 2, quiet: 0.8, flee: 1.2, burrow: 1.4,
        look: { every: [3, 6], out: 3.5, glance: 1, glanceRate: 1.4, glanceStyle: 'sweep', crown: 0.5 } },
      shard: { speed: 1.5, wander: 0.35, retreat: 0.8, quiet: 0.6, flee: 0.6, social: 0.5,
        look: { every: [4, 8], out: 1.5, glance: 1, glanceRate: 3.6, glanceStyle: 'dart', tremble: 1.3, gait: 1.4 } },
    },
  },
  signal: { pulseSeconds: 3.2, planetsAfter: 3, maxPlanets: 5, planetFadeSeconds: 4 },
  // D-049: pulling the camera back to see every known world. All values are guesses until playtested.
  system: {
    maxPlanets: 10, // Includes the home planet and unvisited signal discoveries.
    pullSeconds: 1.4, diveSeconds: 1.3, arriveSeconds: 0.9, holdMs: 900,
    focusDistanceFactor: 6.5,
    distance: { min: 14, max: 64, margin: 1.1 },
    zoom: { min: 12, max: 64, step: 0.08 },
    marks: { plants: 60, antennas: 8, residents: 16, robots: 12 },
    ghostOpacity: 0.17, arcOpacity: 0.55, arcLift: 2.2,
    fade: { otherWorlds: [0.25, 0.85], atmosphere: [0, 0.45], marks: [0.35, 0.9] },
    // SYS-01: seeded ring layout, then a soft separation so later signal worlds keep surface clearance.
    layout: {
      baseSpacing: 7.4, perIndex: 0.55, radiusJitter: 1.8, angleJitter: 0.55, lift: 3.2,
      outwardSpread: 1.15, minGap: 1.35, separatePasses: 14,
    },
  },
  // D-043, revised: Autopilot picks work over the whole planet. A Miner goes to the nearest mineral, a Gardener to the
  // flattest sowable ground, a Rigger to the sowable ground farthest from the centre; each gets a work area of `radius`
  // around that spot (`globalSamples` directions are tried); two Miners never take minerals closer than `minerApart`. With nothing to do a robot rests `restTicks`, doubling each
  // fruitless time up to `maxRestFactor`. Builders share a queue: every round the planet is surveyed (`planSamples`
  // directions), the `planSectors` areas with the largest deviation are queued in that order, and when the queue is
  // empty the planet is surveyed again (at most every `replanEvery` ticks). A Builder leaves an area after
  // `builderJobsPerSector` jobs and never retires. Gardeners, Riggers and Builders wait while funds sit below
  // `holdBelow` and resume above `resumeAbove`. Signals go out every `broadcastEvery` ticks while antennas stand.
  autopilot: {
    maxPerKind: 4, defaults: { miner: 2, gardener: 1, rigger: 1, builder: 1 },
    miner: { radius: 1.0 }, gardener: { radius: 1.0 }, rigger: { radius: 1.0 }, builder: { radius: 1.4 }, minerApart: 0.3,
    globalSamples: 500, planSamples: 500, planSectors: 5, replanEvery: 120,
    restTicks: 900, maxRestFactor: 16, builderJobsPerSector: 15, holdBelow: -20, resumeAbove: -10, broadcastEvery: 600,
  },
  // D-063: `sowSpacing` is how far apart a Gardener sets plants; `plantSpacing` is how close a plant's own seeds may land.
  structures: {
    plantSpacing: 0.2, sowSpacing: 0.6, antennaSpacing: 0.9, mixedClearance: 0.3, anchorLift: 0.14,
    maxPlants: 400, maxAntennas: 8,
    stages: 3, growTicks: 375, spreadTicks: 450, spreadRadius: 0.7, spreadAttempts: 6,
    // D-087: world units per preview unit (the preview's planet has radius 1), times each plant's own `size`.
    plantScale: 1.6,
  },
  // D-082: the world clock runs at `ticksPerMinute` simulation ticks per in-game minute (30 Hz: two minutes a second,
  // a day in 12 real minutes) and starts at `startMinute` on day 1.
  clock: { ticksPerMinute: 15, startMinute: 6 * 60 },
  // D-114: the station and the warehouse, built by the Rigger at the spaceport spot (the station first), each in
  // `buildTicks`. A Miner unloads for `unloadTicks` after every site (D-118: 48, docs/boards/warehouse.html's 1.6 seconds; was 20).
  // The company's freight sells the warehouse's ore every `pickupEvery` world ticks (6 world hours). Proposed values.
  depot: { warehouseOffset: 0.45, buildTicks: 180, unloadTicks: 48, pickupEvery: 6 * 60 * 15,
    // The station (docs/boards/stations-trains.html) is drawn at `stationScale` world units per page unit (the page's 0.2 made
    // it 1.56 long; at 0.12 it is 0.94). It goes on the flattest open ground among `siteSamples` places (the whole
    // planet under Autopilot, the Rigger's area otherwise), the best `shortlist` judged at every one of `headings`
    // directions; ground leaning more than `maxTilt` (radians) from the radius, or within `clearOfHomes` of a
    // resident's home, is passed over. The warehouse stands `warehouseOffset` behind the robots' (cargo) side.
    // D-118: the warehouses of docs/boards/warehouse.html are drawn at `warehouseScale` world units per model unit: the page's
    // U = 0.12 times its K = 1.25, so the Star Poacher (0.15 tall) can squeeze through the small one's back flap.
    warehouseScale: 0.15,
    stationScale: 0.12, siteSamples: 160, shortlist: 8, headings: 12, maxTilt: 0.35, clearOfHomes: 0.25,
    // Nothing is planted or raised on the station's ground (its pier, cargo side and ramp) or within `warehouseClear`
    // of the warehouse, with `keepClear` to spare, from the moment the ground is chosen (2026-11-29, the author's request).
    // D-118: cleared for the large warehouse from the start (0.2, was 0.12), plus the ground both warehouses stand on
    // (systems/depotGround.ts), so an expansion never has to clear again.
    keepClear: 0.05, warehouseClear: 0.2,
    // D-118: when the Rigger starts on the warehouse it levels its pad: `levelPasses` passes of Flatten, `levelRadius`
    // world units across, every `levelStep` model units over the ground both sizes stand on.
    levelRadius: 0.16, levelStep: 0.8, levelPasses: 2,
    // D-118 (confirmed by the author, to be tuned by playing): the small warehouse holds `smallCapacity` ore, the large
    // one `largeCapacity` (1 : 2, as docs/boards/warehouse.html's CAP). Its bales show the materials in three steps of
    // `materialShown` units; that number only changes what is drawn.
    smallCapacity: 12, largeCapacity: 24, materialShown: 200,
    // D-118: a Rigger expands the full small warehouse into the large one in `expandTicks` (docs/boards/warehouse.html's
    // 6 seconds), for nothing but its time (confirmed by the author).
    expandTicks: 180 },
  // D-113: the Star Poacher. Every number here is a starting value (proposed in docs/briefs/poacher-brief.md), to be tuned by playing.
  poacher: {
    // Per world day, rolled while he has not appeared yet.
    appearChance: 1 / 6,
    // Show an exclamation mark on the orbit and system views where he is, so the player can land next to him.
    showBeacon: true,
    // Walking speed per tick, his dig step as a fraction of the Miner's, and the width of his hole.
    speed: 0.004, digFactor: 0.25, digRadius: 0.16, blockedTicks: 30,
    // He leaves after this many ore, or this long (12 world hours), or when no undug and reachable site is left.
    carryLimit: 3, maxStayTicks: 12 * 60 * 15, seekPause: 150,
    // In outer space: after sailing off, and after being carried off in a cart. He lands again on the planet with the most undug resources.
    sailTicks: 900, spaceTicks: 2700, retryTicks: 600,
    // The capture plays only while the Drifter stands on the planet within `witness` of him; otherwise it waits.
    witness: 1.2,
    // A Nut Sentinel sees him within `sight` on open ground, and recognises him after `recognizeTicks` of it.
    // The line of sight follows the ground at `eyeHeight`, ignoring the first and last `doorway` of it (its doorway, his
    // hole's rim). Measured 2026-11-29 on 12 Sentinel planets: 0.8 / 0.04 / none caught him on 5; 1.2 / 0.1 / 0.25 on 9.
    sight: 1.2, eyeHeight: 0.1, doorway: 0.25, recognizeTicks: 45,
    // The cart: speed per tick, the pause to load him, how far a captor walks him to a place it can reach, and patience.
    // `loadTicks` is the whole boarding scene (hatch down, his walk up the ramp, hatch shut; views/PoacherView.tsx).
    // `loadReach`: the rover stops with its middle this far from him, beside him rather than on him (it is 0.62 long).
    cart: { speed: 0.012, loadTicks: 150, loadReach: 0.42, meetRadius: 0.8, meetCandidates: 6, patienceTicks: 4500 },
    // The player calls a Nut Sentinel on him from within `callReach` (the witness distance, so the scene plays). The nearest
    // Sentinel that can walk there comes at `speed` (he walks at 0.004), finds a new way every `replanTicks`, and holds
    // him from `reach`; where none can, the cart brings one (2026-11-29). Starting values, to tune by playing.
    callReach: 1.2,
    deputy: { speed: 0.008, reach: 0.2, replanTicks: 90 },
    // D-114: with no undug site left he goes to the warehouse. He waits while a working robot is within `watch` of it (up to
    // `patience` ticks, then leaves), takes `stealTicks` to steal, and carries off ore first, then up to
    // `materialTake` units of the material it holds most of.
    // D-118: `stealTicks` is docs/boards/warehouse.html's 3.6-second steal (was 90).
    warehouse: { watch: 0.6, patience: 1800, stealTicks: 108, materialTake: 30 },
    // Scene framing on the surface (views/stageFraming.ts): after landing beside him by his marker until the player walks, and while a
    // Sentinel is coming or he is held, the camera frames the actors instead of following. The Drifter shrinks to
    // `drifterScale` and turns to watch; the framing is solved again every `resolveEvery` seconds and eases at `ease`;
    // `releaseSeconds` eases the look back afterwards. The cart joins the shot once it is within `cartNear` of him, a Sentinel within `helperNear` (one on its way also `lead` further along toward him).
    stage: { drifterScale: 0.72, ease: 3, resolveEvery: 0.5, releaseSeconds: 0.8, cartNear: 1, helperNear: 1.5, lead: 0.3,
      // In a conversation both speakers turn this much of the way toward the camera (as a weight against facing each other: 0.6 is about 30°).
      talkTurn: 0.6,
      // The containment rover's size for framing: half its length to either side, and its height (0.62 by 0.43).
      rover: { reach: 0.31, height: 0.43 } },
  },
  // D-082: the ground's own record. Digs closer than `mergeGap` beyond an open pit's edge join it, until the pit is
  // `maxRadius` across; a fill counts for every pit it overlaps. A record keeps the latest `maxFills` fills, and the
  // oldest pits are forgotten beyond `maxPits`. The same hand filling the same pit within `repeatMinutes` is one fill.
  history: { mergeGap: 0.06, maxRadius: 0.45, maxPits: 240, maxFills: 6, repeatMinutes: 30, pickSlack: 0.08 },
  // The planet board speaks one line at a time. Comfort below `unhappyComfort` counts as very unhappy.
  // `capitalMarks` are the fund totals worth saying aloud, once each, as they are passed.
  bulletin: {
    everyMs: 4500,
    maxShown: 40,
    unhappyComfort: 0.35,
    capitalMarks: [50, 100, 250, 500, 1000, 2000, 5000, 10000],
  },
  // D-064: the Quiet Drifter. `height` is world units from boot sole to helmet top. It stands above the residents
  // (the tallest reach about 0.31) so the person they follow reads larger than they are. The walker's eye stays at
  // `eyeHeight` (0.16); stride and gait live with the model in render/models/drifter.ts. `walkSpeed` is
  // the walk at full stride (about three steps a second); holding Shift hurries at `hurrySpeed`, the old surface
  // speed. The follow
  // camera sits `distance` behind and `rise` above the feet and aims `aim` above them. After `lookAfter` seconds
  // without input the Drifter looks around; after `sitAfter` it sits down and watches the sky.
  drifter: {
    // 2026-11-29: 0.38 to 0.32, a little smaller beside the stations and the residents (the author's request).
    height: 0.32, walkSpeed: 0.17, hurrySpeed: 0.32, turnRate: 9, fade: 0.32,
    camera: { distance: 0.5, rise: 0.17, aim: 0.12, clearance: 0.05, ease: 10 },
    // Back to orbit: over `seconds` the Drifter crouches for the first `crouch` share, then rises `height` world units,
    // faster and faster; the camera follows it up, and from `follow` of the way swings out to the orbit view above.
    departure: { seconds: 2.2, crouch: 0.12, height: 1.6, follow: 0.3 },
    lookAfter: 5, sitAfter: 16,
    // D-084: landing opens on the third-person camera behind the Drifter. Residents within `notice` come out: up to three follow in `follow` slots
    // (right, forward, in world units), the rest watch from `watchRadius`. A click picks the nearest body along the
    // ray, unless the Drifter's own chest is closer.
    visit: {
      notice: 0.55, audience: 8, watchRadius: 0.28,
      follow: [[0, -0.24], [-0.11, -0.36], [0.12, -0.36]],
      pickRange: 1.4, chest: 0.19, bodyRadius: 0.11,
      pickRadius: { resident: 0.09, plant: 0.08, antenna: 0.12, poacher: 0.1 },
    },
  },
  // Spec §3 initialization only; M0 implements no budget or canister rules.
  budget: { energyTotal: 1000, workCycles: 30 },
  canister: { capacity: 300 },
} as const
