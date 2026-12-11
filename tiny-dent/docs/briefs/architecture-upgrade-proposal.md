# Tiny Dent — Simulation, Terrain and Rendering Architecture Upgrade

**Status:** Proposed, 2026-12-11. Documentation only; no implementation or performance improvement is claimed.
**Scope:** Tiny Dent game, not the course guidebook, homepage redesign, new hardware design or new gameplay. Preserve the existing Three.js web delivery.
**Audience:** Project owner and AI coding agents. Execute one gated phase at a time.

## 1. Why upgrade

The owner reports holes/broken faces while digging metal planets, including inside cavities, the Quiet Drifter becoming stuck at hole rims, and unintended entry into fragmented interior terrain. These are correctness issues before they are performance issues. Do not assume one root cause: topology, LOD transitions, material-specific brush behavior, coordinate conversion, terrain queries and movement may each contribute. No reproduction or profiling has yet been performed for this proposal.

The goal is an editable volumetric world that stays coherent while the player, robots and residents act on it. Retain the existing artistic direction, seed generation, caves, material behavior, surface memory, economy, history, migration, logistics, active-planet simulation policy, UI, audio and cinematic sequences. Do not replace the volumetric planet with a radial heightmap: donut, apple, nail, burrows and tunnels require multiple surface crossings.

## 2. Existing implementation and evidence

Reviewed repository README, game docs index, package manifest, selected sections of planet.ts, lodChunks.js, chunks.js, drifter.ts, runState.ts and root debug documentation. These are entry points, not a complete call graph.

| Existing component | Observed responsibility / implication |
| --- | --- |
| [package.json](../../package.json) | TypeScript 5.9, React 19, R3F 9, Three 0.185, Zustand 5, Vite 8; tsx + node:test; no external physics engine declared. Keep installed versions during correctness work. |
| [world/planet.ts](../../src/world/planet.ts) | PlanetWorld owns density, base and wear arrays, solid count, editing/healing, dirty chunks, LOD caches and playback. Density is already the source of truth; do not invent a second terrain grid. |
| [world/lodChunks.js](../../src/world/lodChunks.js) | Camera-dependent column LOD, seam snapping, sampled meshes; adjacent LOD transitions need explicit regression cases. |
| [world/voxels/chunks.js](../../src/world/voxels/chunks.js) | Chunk ownership and CHUNK_BORDER = 2, Marching Cubes meshing; preserve existing border convention until tested. |
| [state/runState.ts](../../src/state/runState.ts) | RunState, Zustand, robot/resident/inventory state; reuse rather than introduce a parallel global store. |
| [systems/drifter.ts](../../src/systems/drifter.ts) | Drifter mind/gesture and upright direction; imports render-model clip metadata, an example of a boundary to inspect. Actual movement/collision call sites still need discovery. |
| [Debug layers](../../../docs/debug-layers.md) | Existing debug overlay, PerfPanel, perfSuite, navigation overlays and debug handles. Extend these instead of creating a second debug system. |
| [Game docs index](../README.md) | Cinematic Mode, exact simulation/playback and existing hardware integration are important compatibility constraints. |

Important code observations:
- PlanetWorld.densityAt rounds to nearest sample using x/z centered and y in grid coordinates; the inspected implementation does not explicitly validate per-axis bounds. Audit out-of-range callers and flattened-index aliasing; do not declare this the reported bug without reproduction.
- The class constructs meshes in its constructor and maintains chunk versions, LOD caches, camera-dependent pending levels and remesh budgets. Its meshVersion is presentation-derived and must not become the semantic terrain revision.
- exportEdits/importEdits, captureSim/restoreSim and capturePlayback/presentPlayback have different fidelity and purposes. WorldPlaybackFrame currently includes chunks. Preserve their semantics and do not serialize transient GPU objects in new saves.
- LOD code explicitly treats x/z padding differently from y; verify that valid planet solids cannot hit unclosed top/bottom boundaries under supported edits. Do not blindly close intended openings.
- Existing surface wear/healing and material behavior are first-class simulation data, not disposable visual effects.

## 3. Architectural decisions

1. Keep Three.js + React Three Fiber + TypeScript + Zustand + Vite. No Unity/Godot migration, framework rewrite, full ECS, global state replacement or new renderer in this upgrade.
2. Introduce a renderer-independent authoritative terrain/simulation boundary around existing data. Extract incrementally behind compatibility facades.
3. Separate terrain queries and movement safety from visual LOD. Render triangles are never authoritative for whether space is solid or walkable.
4. Use a revisioned change pipeline: one accepted edit updates density and its related gameplay state once; derived consumers catch up in an explicit order.
5. Correctness before parallelism; use measurements before adding dependencies or workers. No WebGPU conversion in this proposal.
6. Keep input sources separate from game commands. Preserve keyboard/mouse and current console mappings; future controllers can use the same command API without changing terrain. No new controller design here.

### Target data flow

```mermaid
flowchart TD
  I[Keyboard / mouse / existing console] --> C[Input adapter and validated commands]
  C --> S[Simulation coordinator / tick]
  S --> W[Authoritative world and run state]
  W --> Q[Terrain queries and movement safety]
  Q --> S
  W --> D[Revisioned dirty-region changes]
  D --> N[Navigation / support invalidation]
  D --> M[Chunk meshing and LOD scheduler]
  M --> R[Three.js / R3F presentation]
  W --> U[Read-only UI / audio / history projections]
  W --> P[Save / restore / replay]
  N --> S
```

Arrows show dependency/data direction, not permission to mutate state. Presentation may request a command but may not write authoritative density, resources or resident state. Debug tools use explicit commands or read-only snapshots.

## 4. Proposed module boundaries

Names below are proposed; prefer existing directories and adapt to actual callers after Phase 0. Do not rename every file at once.

| Boundary | Owns | Must not own |
| --- | --- | --- |
| world/terrain/ | Existing density/base/wear, grid transforms, edits, solid counts, material healing, terrain revision | Three objects, camera, GPU, React |
| world/terrain/queries.ts | Safe grid sampling, occupancy, gradient, surface hit and clearance queries | Visual LOD, side effects |
| systems/movement/ | Drifter movement safety, support/contact, last-safe pose, local up, recovery | GPU meshes, game UI |
| systems/ + graph/ | Robot rules, resident satisfaction, route validity, support invalidation, economy | Presentation-specific state |
| state/ or simulation/ | Command dispatch, tick order, transaction boundary, run/planet lifecycle | Mesh generation or camera-dependent decisions |
| world/voxels/ | Pure mesh generation from read-only field snapshots; retain existing algorithms | Gameplay mutations |
| world/lodChunks.js + proposed render/terrain/ | LOD policy, cache, scheduling, mesh publication and disposal | Authoritative collision or resource accounting |
| state/ (Zustand adapters) | UI selectors and existing compatibility store; ownership documented per field | Duplicated authoritative density |
| debug/ | Diagnostics, fixtures, benchmark hooks | Production changes outside commands |

Initially PlanetWorld remains the public compatibility facade. Move ownership behind it only after tests demonstrate parity. Existing code that requires a mesh view may read a presentation handle; simulation consumers should depend on a narrower query interface. Move animation identifiers/metadata shared with simulation into a neutral module if necessary; do not rewrite animation assets.

### Proposed interface sketch (not installed API)

```ts
type Vec3 = readonly [number, number, number];
type TerrainRevision = number;
type WorldKey = string; // stable planet ID, not necessarily seed
type ChunkKey = string;
type Bounds = { min: Vec3; max: Vec3 };

interface TerrainRead {
  readonly revision: TerrainRevision;
  // All public queries use planet-local centered world units.
  densityAt(point: Vec3): number;
  isSolid(point: Vec3): boolean;
  gradientAt(point: Vec3): Vec3 | null;
  // Returns first valid crossing along a bounded segment, or null.
  traceSurface(from: Vec3, to: Vec3): SurfaceHit | null;
}
interface SurfaceHit {
  point: Vec3;
  normal: Vec3;
  revision: TerrainRevision;
}
interface TerrainChange {
  worldKey: WorldKey;
  epoch: number; // changes on restore/reset/switch as appropriate
  revision: TerrainRevision;
  bounds: Bounds;
  dirtyChunks: readonly ChunkKey[];
  kind: 'density' | 'wear' | 'both';
}
interface MeshJobKey {
  worldKey: WorldKey;
  epoch: number;
  chunk: ChunkKey;
  densityRevision: number;
  wearRevision: number;
  lod: number;
  seamSignature: string;
}
```

Use existing Vec3 and tuning types where appropriate. Separate exact lattice access for Marching Cubes from continuous gameplay sampling. Keep negative-inside convention; define zero policy consistently. Document units, grid spacing, sample counts and y-offset; validate each axis before indexing, use explicit empty exterior behavior consistent with meshing padding, reject non-finite inputs. Trilinear interpolation is appropriate for continuous queries, but density is not guaranteed to be a true signed distance after edits: do not use raw density as a safe sphere-tracing step. Use bounded grid-aware stepping and bracket/refine crossings or validated voxel traversal. Gradients near zero/degenerate regions need fallback; no assumption that every radial ray has exactly one surface.

## 5. Terrain edit and publication contract

- Inputs become semantic commands with source, planet ID, command ID and validated payload; preserve existing tool semantics, fees and Manual mode pause behavior.
- Accepted edit applies the existing material-specific operation to the authoritative field, with support/protection and accounting rules preserved. Reject or no-op invalid commands without charging twice. Record resource and history effects in the same logical transaction.
- Increment semantic revision once for an accepted changed batch. Distinguish geometry-affecting density from wear-only changes. Capture changed bounds expanded by mesher sample/gradient halo and seam dependencies, including neighboring chunks. Healing, imports, playback restores and footprints must also follow their appropriate invalidation path.
- Invalidate affected navigation/support and collision-query caches immediately. Queries read current committed density rather than waiting for render rebuilds. If a derived query representation is not ready, block only affected movement or defer landing until coherent; never fall back to stale ground without a documented safe policy.
- Schedule visible dirty chunks first; retain last complete mesh group until replacement group is ready. Publish seam-dependent chunks together; discard results from stale revisions/epochs. Camera-only LOD updates must not alter physics or gameplay revisions.
- Do not silently flatten or fill intentional caves to hide mesh errors. Prevent unsupported disconnected fragments only if explicitly approved as a design rule. Distinguish visual gaps, genuine excavated air, intentionally inhabited burrows and inaccessible interior voids.

## 6. Character movement and collision strategy

Start with existing movement call sites and direct density queries rather than immediately adding a physics engine. Audit Drifter, residents, landing, navigation and robot ground/support helpers. The surface-walking player need not gain underground exploration simply because terrain is volumetric.

Proposed policy for the Drifter:
- Use an explicit body radius/height, configurable step-up, maximum traversable slope and ground-probe distance in existing tuning; calibrate against current scale, not arbitrary units.
- Compute local up with the existing orientation semantics, verify non-spherical and concave worlds; use reliable ground normals and a fallback near singularities.
- Sweep movement in bounded substeps tied to grid spacing and body size; check volume clearance, support and obstacles across the movement segment, not just destination points. A point ray alone cannot guarantee capsule clearance. Use conservative sampled occupancy initially and validate against thin-wall/edge fixtures; escalate to exact/conservative collider casts if insufficient.
- Permit current jump/fall behavior only in supported traversable space. Define player-accessible ground separately from resident burrows and valid excavated cavities; do not globally prohibit all interior air.
- When digging removes support or a body overlaps solid, perform bounded depenetration and ground reacquisition; if no safe solution, restore a revalidated last-safe pose or safe landing point. Log reason and rate-limit recovery. Avoid teleporting through walls or into obsolete saved poses.
- Invalidate navigation edges when affected terrain changes; check routes before movement, preserve resident identity and migration behavior. Do not apply Drifter body constraints to resident burrow behavior.

Optional evaluation: a dedicated full-resolution collision mesh with BVH acceleration (three-mesh-bvh) or Rapier 3D if exact swept shape queries/complex dynamic bodies are needed. Use an isolated prototype and compare maintenance, rebuild latency, browser bundle and correctness. Never bind collision to camera LOD. Do not add both libraries by default. A triangle mesh collider can itself be invalid if meshing is broken; the authoritative field remains the source. Preserve radial/local gravity, avoid rebuilding entire planets per edit, and confirm actual package/API compatibility before adoption.

## 7. Meshing correctness and performance

First isolate existing Marching Cubes:
1. Reproduce in a fixed metal seed and record command sequence, brush size, camera, LOD, exact position and before/after density. Use all-full-detail rendering vs mixed LOD as an A/B diagnostic, not a permanent fix.
2. Compare incremental remesh against a clean whole-volume remesh of the identical field. Compare topology/quantized geometry and field crossings rather than raw vertex order.
3. Validate finite positions/normals, nonzero triangle area, winding, expected orientation, chunk boundary ownership and matching seam edges. Weld with documented tolerance for diagnostic edge counts; inspect ambiguous Marching Cubes cases. Only expect a closed manifold where the domain/intent requires it.
4. Test edits on chunk faces, edges and corners and at mixed LOD seams; validate gradient halo, density sample bounds and cache invalidation. Include repeated metal chipping and cavities.
5. If existing seam snapping cannot satisfy correctness, compare a bounded transition-mesh technique (e.g. Transvoxel) or same-resolution transition bands. Do not replace Marching Cubes wholesale without a failing fixture and evidence.

Once stable, profile existing PerfPanel/perfSuite using fixed scenes and device/browser/quality presets. Track CPU simulation, density edit, meshing queue and publication separately; GPU/frame time, p50/p95/p99 frame duration, hitch count >50ms, draw calls, triangles, geometry/texture counts and heap trends. Warm up before measured runs. Compare repeated identical workloads and report variation.

Potential optimizations, in order:
- Limit dirty rebuilds, coalesce redundant jobs, avoid rebuilding meshes for UI-only or wear-only updates where possible; preserve wear attributes and healing.
- Prioritize local edits and seam groups; cap per-frame work and apply LOD hysteresis to avoid camera churn.
- Reuse typed arrays safely, manage BufferGeometry/material lifetimes and cache budgets; check mount/unmount and planet switching for leaks. Avoid mutating buffers currently rendered.
- Profile vegetation/resident draw calls before selective InstancedMesh; retain material, animation and identity semantics.
- If remeshing is still a measured CPU bottleneck, move pure mesh generation to a Vite module Web Worker. Keep simulation ownership on main thread initially. Send immutable chunk sample snapshots plus halo/revisions; transfer dedicated ArrayBuffers, never detach the live density array. Return typed mesh arrays and job keys; validate epoch/revision/seam dependencies before publish. Bound queue, cancel superseded work logically, provide synchronous fallback and handle worker errors.
- Only consider broader simulation workers or WebGPU after separate benchmark and design review. No SharedArrayBuffer assumption or cross-origin-isolation deployment change.

## 8. Fixed simulation time and compatibility

Audit current frame loops, clock and pause semantics before changing them. If logic is frame-coupled, introduce a fixed-step accumulator behind existing APIs (candidate 30 Hz, validate against current tuning and event ordering). Cap catch-up steps and define tab suspension behavior; render interpolated poses without feeding them back into state. No arbitrary change to in-game speed, costs, robot scheduling or offline planet policy.

Commands process in a stable order. Preserve seeded randomness and explicit simulation clocks; document unavoidable nondeterminism and compare outcomes within tolerances. Keep cinematic scrub/step/restore deterministic; cinematic may drive explicit ticks rather than real-time accumulator. Preserve exact captureSim state including healing/resting order and chip counters, save schema and quantized export wear. If schema must change, use versioned migration and old-save fixtures; never discard user saves. Derived caches are rebuildable and invalidated on restore/travel/reset. Test gameplay, cinematic, homepage/deployment build independently.

## 9. Implementation roadmap — gated work packages

All phases initially TODO. Phase numbers are ordering, not calendar estimates. Each phase ends in a small reviewable commit/PR and evidence. Do not proceed after a failed gate.

### Phase 0 — audit and reproduce (ARCH-00)
- [ ] Record baseline commit, run existing tests/build; log pre-existing failures, never delete tests.
- [ ] Locate actual edit callers, render loop, geometry ownership, collider/ground probes, nav graph, save/restore and console adapters. Produce file/function call graph in architecture-upgrade-progress.md.
- [ ] Reproduce metal issue, capture minimal seed/config/commands/pose/LOD fixture; if not reproducible, record attempts and instrument rather than invent root cause.
- [ ] Record baseline perf and existing visual/cinematic behavior.
- **Gate:** documented reproducible fixture or explicit unresolved reproduction blocker, baseline test/build logs and prioritized hypotheses.

### Phase 1 — correctness and movement stopgap (ARCH-01)
- [ ] Add terrain query bounds/coordinate/sign tests and fixes with minimal API changes; separate lattice vs continuous sampling.
- [ ] Add mesh topology and dirty-vs-full regression fixtures. Fix demonstrated seam/invalid triangle cause, not aesthetics.
- [ ] Add Drifter support/clearance/sweep and recovery regression tests; implement smallest compatible safety fix.
- [ ] Extend existing debug views: chunk ID/LOD, density sign/normal, body clearance, last-safe pose, recovery reason.
- **Gate:** metal fixture no unintended cracks or penetration; 100 repeated scripted edits/walk attempts without unintended interior entry or unrecoverable stuck state; intended caves still work; existing tests/build pass or baseline failures documented.

### Phase 2 — authoritative terrain extraction (ARCH-02)
- [ ] Introduce TerrainRead/TerrainChange boundary using existing arrays and algorithms.
- [ ] Extract grid access, mutation, healing and semantic revisions from presentation duties behind PlanetWorld facade.
- [ ] Convert simulation callers incrementally; enforce no React/Three/render dependency in new core modules, audit existing dependency exceptions.
- [ ] Keep save/playback adapters and tests; do not alter game rules or seed output.
- **Gate:** same seed + command trace gives equivalent density, inventory, costs, history and resident behavior; old saves load; cinematic restore parity; core tests run headless.

### Phase 3 — derived mesh and navigation pipeline (ARCH-03)
- [ ] Move LOD cache/scheduler/publication ownership out of terrain core; keep existing mesher.
- [ ] Add dirty bounds + halo, per-chunk revisions, epoch invalidation and atomic seam-group publication.
- [ ] Route movement/support/nav to authoritative queries, with selective invalidation and conservative waiting when necessary.
- [ ] Test stale results after edit, travel, restore and quality/LOD change.
- **Gate:** orbiting camera does not change simulation outcomes; full/incremental meshes agree at required seams; stale jobs never overwrite current terrain; existing cinematic and save checks pass.

### Phase 4 — simulation and command boundary (ARCH-04)
- [ ] Inventory all mutation paths; introduce command adapter for manual/robot/system edits where appropriate, ensuring exactly-once accounting.
- [ ] Preserve current timing first; only introduce fixed tick if audit demonstrates need, using replay tests and explicit pause/cinematic clocks.
- [ ] Keep current console input mapping and UI; future hardware uses same semantic adapter.
- **Gate:** keyboard and current console equivalent commands give equivalent results; Manual pauses robot work; active/inactive planets, travel and logistics unchanged; repeatable trace across render FPS.

### Phase 5 — measured optimization (ARCH-05)
- [ ] Re-run baseline benchmark; tune dirty queue and caches first.
- [ ] Evaluate worker only if profiling justifies it; add fallback, stale rejection and bounded memory tests.
- [ ] Evaluate instancing/BVH/Rapier only against demonstrated bottleneck or failing correctness requirement; write an ADR before adding dependency.
- **Gate:** no correctness regression, measurable improvement on declared benchmark, no sustained resource growth across repeated edit/travel loops. If benefit is not demonstrated, keep simpler implementation.

### Phase 6 — release and documentation (ARCH-06)
- [ ] Run regression matrix, full tests/build and deployment preview; test browser controls, existing console and cinematic export/scrub.
- [ ] Update spec, tuning, debug docs, roadmap and decisions with actual results and next available D-number; mark proposed/implemented/verified separately.
- [ ] Publish playable release only after owner review. Maintain baseline reference and rollback instructions.
- **Gate:** project owner approves visual and gameplay parity and benchmark evidence. No automatic production deploy.

## 10. Verification matrix and proposed targets

| Scenario | Required evidence |
| --- | --- |
| Metal, repeated dig/chip | Before/after field + mesh, no NaN/degenerate faces or unintended cracks, material accounting parity |
| Chunk face/edge/corner and LOD transitions | Incremental/full parity; seam diagnostics at all allowed adjacent levels |
| Sphere, cube, tetra, donut, apple, nail; each supported material | Valid exterior, intentional openings retained, stable local up and movement where expected |
| Drifter hole rim, thin wall, steep slope, jump, support removed | No unintended clipping/stuck state; safe recovery with logged reason |
| Residents, robots, plants, burrows | Valid support/navigation; satisfaction, history and resource/economy unchanged except bug fixes |
| Manual/Auto/Autopilot, orbit/surface, travel | Correct pause/order, no stale revisions across planet changes |
| Save/reload and cinematic scrub/export | Legacy fixture load, exact simulation restore and expected visual playback |
| Long session + low/high quality | Stable memory, cache/queue bounds, frame-time distribution and hitch log |

Initial performance goals (proposed, not measured): on an identified normal desktop device aim for median 60 FPS in typical scenes and p95 frame time <=33.3 ms in edit-heavy scenes, with no regression against baseline; on a declared low-end device aim for median >=30 FPS where feasible. Aim to cut >50 ms hitches during the metal fixture by at least 50% relative to baseline if baseline has enough hitches to compare. Record actual machine, GPU, browser, render scale, quality, seed, duration and repeat count; revise targets with evidence rather than silently claiming success. Prioritize zero correctness failures over FPS.

Use the existing test runner first. From repository root:
```sh
npm ci --prefix tiny-dent
npm --prefix tiny-dent test
npm --prefix tiny-dent run build
npm --prefix tiny-dent run dev
```
Windows PowerShell can use npm.cmd. package.json enumerates tests explicitly; add each new test to the script or deliberately migrate test discovery with parity evidence. For integrated release, follow root README/deployment README (install guidebook/deployment dependencies as required, combined build and preview). Existing debug URLs: /game/?seed=1380&debug=1 and &perf=1. Seed 1380 is a baseline, not assumed to be the failing metal seed. Add browser automation only if useful; Playwright is optional and not currently declared in the inspected manifest.

## 11. AI coding agent execution protocol

Start each task by reading this proposal, ../README.md, ../spec.md, ../decisions.md, ../roadmap.md and current code. Follow any repository agent instructions. Treat this as a proposed plan, not proof that the named files or interfaces have been implemented.

- Start from a clean baseline; never overwrite unrelated local work. Use a dedicated implementation branch or owner-approved equivalent; keep playable main intact. Documentation may live on main.
- Work on one phase or smaller task only. Before editing, report current call graph, exact files, hypothesis, tests and acceptance criteria. If source contradicts proposal, explain and adapt, preserving intent.
- Prefer characterization tests then minimal change then refactor. Do not bundle style changes, dependency upgrades, game redesign or new controller work.
- Run targeted tests, full test/build and relevant manual fixture where possible. Report actual outputs; distinguish tests not run, failures and verified behavior. No invented benchmark numbers.
- Record progress in architecture-upgrade-progress.md (phase/task, baseline and commit, changed files, tests, reproduction steps, before/after metrics, deviations, risks, next task). Leave incomplete checkboxes incomplete.
- Stop at phase gate. If a new library, save migration, gameplay rule change, algorithm replacement or deployment change becomes necessary, present alternatives and obtain owner review.
- Roll back a failed isolated commit or disable the new implementation behind an existing-compatible switch if justified; never reset shared history or delete saves. Temporary dual paths must have a removal condition.

### Copyable first prompt for the coding agent

> Read tiny-dent/docs/briefs/architecture-upgrade-proposal.md and relevant repository instructions. Execute ARCH-00 only. Inspect actual terrain edit, collision/navigation, render/LOD and save/cinematic call graphs. Reproduce the reported metal planet broken faces and Drifter hole-rim/interior-entry issues using a fixed seed and command trace. Run baseline tests/build and collect existing debug/perf evidence; if unable to reproduce, document attempts and add a proposed diagnostic plan. Write architecture-upgrade-progress.md with exact file/function references and a minimal Phase 1 plan. Do not rewrite the engine, change gameplay, install libraries, redesign hardware or deploy. Stop at the gate and report findings.

## 12. Reference material for implementation research

Use official documentation matching installed versions; these are research pointers, not evidence that integration is already tested.
- Three.js BufferGeometry and resource disposal: https://threejs.org/docs/ and https://threejs.org/manual/en/how-to-dispose-of-objects.html
- R3F performance: https://r3f.docs.pmnd.rs/advanced/scaling-performance
- Web Workers / transferable objects: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API and https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- Vite workers: https://vite.dev/guide/features.html#web-workers
- Optional collider research: https://github.com/gkjohnson/three-mesh-bvh and https://rapier.rs/docs/user_guides/javascript/
- Optional LOD transition research: https://transvoxel.org/

**Definition of success:** Tiny Dent remains recognizably the same game, with reliable editable terrain and surface traversal, reproducible tests, measurable performance and clear boundaries that allow future input hardware and world features without entangling rendering and simulation.
