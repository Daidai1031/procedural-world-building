# Tiny Dent — World Systems: Implementation and Review

Local implementation, 2026-11-18. Nothing has been published.

## Repository and runtime trace

No `AGENTS.md` exists in this checkout or its searched course parent. Root `CLAUDE.md`, `tiny-dent/docs/README.md` and `deployment/README.md` supplied the repository conventions. The supplied brief is [world-systems-and-homepage.md](world-systems-and-homepage.md).

| Entry / mechanism | Actual runtime path | Chapter use |
| --- | --- | --- |
| Home, game, course | `deployment/home/index.html`; `deployment/build.mjs`; `deployment/firebase.json` assemble `/`, `/game/`, `/guidebook/` | New static `/world-systems/index.html`, served as `/world-systems/`, follows the existing independent static design-page convention. Existing app rewrites and legacy lesson redirects are retained. |
| Game startup | `src/main.tsx` → `startSession()` → `App.tsx` → `registryFor(store).world(seed)` in `state/planets.ts` | The chapter never calls these. It creates its own `PlanetWorld`, then drops the world after extracting immutable mesh snapshots. No game store or save is changed. |
| Generation | `world/planet.ts`: `planetConfig`, density field, seeded burrows, `PlanetWorld`; `world/voxels/` meshes density | Reused directly. Optional explicit configuration parameters preserve default game callers. Burrow cache keys include configuration to prevent cross-configuration reuse. |
| Material / resources | `content/surfaces.ts`, `render/terrainMaterial.ts`, `world/resourceClusters.ts` → `state/runState.ts` | Reused profiles, material shader, cluster generator and stable deposit IDs. Radius 0.17–0.38, all six existing shapes and all five surfaces. Resources 0–2 × the 14-cluster baseline. Explicit zero now returns zero clusters; ordinary game configurations remain positive and unchanged. |
| Scan / Mine | `App.tsx` detector results; `views/MinerRunner.tsx` → fixed-step `systems/simulation.ts` → `systems/miner.ts`, nearest known in-area target, radial tunnel | Actual seeded deposits, bounded survey distance and density edits reused. The chapter's single-cap survey, up-to-five target itinerary and compressed event times are **Illustrative model** orchestration, not a recording of the autonomous Miner's full state machine. |
| Builder | `simulation.ts` → `builder.ts`: protect homes/structures/active tunnels, repair local depressions using median ring height, then trim prominent bumps; recovered native samples fund fill | Actual add / cut-only radial flatten edits reused. Chapter ranks candidate discs using a 25-probe tangent-plane RMS residual; this ranking is **Illustrative model**, not the game's existing local-depression survey. Lowest sampled ground is filled, at most eight bounded edits; only recovered samples can pay. Unaﬀordable edits roll back. High ground is cut. |
| Gardener | `simulation.ts` → `gardener.ts` → `placer.ts` → `structures.ts`: prepared ground first, then low slope; anchoring, slope, spacing and sowing checks | `surfaceNormal`, `slopeAt`, `isSowable` reused. Chapter adds an explicit residual cutoff, fixed candidate set, 12-plant budget and compressed growth schedule. These bounds are **Illustrative model**. All current surfaces are plantable; no material is falsely declared unplantable. |
| Movement / footprints | `systems/residents.ts` and `traffic.ts`, sampled surface graph, resident walks / roads; `footprints.ts` also provides the game's shallow footprint geometry | Chapter uses one species (three Facet Pebbles) and seeded local probe walks bounded by the game's traffic rise/run limit. This is **Illustrative model**, not game agent AI or the game's footprint deformation. Each actual landing event has resident, time, position, cell and sampled score; a blocked move adds no footprint. |
| Habitat / satisfaction | `habitat.ts` → material affinity; `migration.ts` → `siteTerms`, home comfort and belonging; `content/species.ts` → Facet weights; `satisfaction.ts` → explanations | Material affinity and five weights reused. Visit scores estimate stable ground from residual, quiet from time/pit distance/material noise, nearby plants and all three simultaneous resident positions. Visit heat is **Illustrative model**, separate from home comfort and belonging. Unvisited cells have no score. |

## Replay and inspection contract

`src/chapters/habitatReplay.ts` owns generation and events; `deployment/home-scene/world-systems.js` owns rendering and controls. The shared Vite build emits two entries and a shared Three.js module. The chapter uses the game's robot, vegetation and Facet renderers.

- Stage starts: Seed 0, Scan 80, Mine 160, Grade 280, Plant 400, Inhabit 480, End State 600.
- Mining events begin at 172, 20 units apart. Fill is captured at 330; flatten at 370. Plants begin at 410; landings begin at 484.
- Terrain snapshots cache positions, normals and the current projection of every fixed site ID. Before/after roughness uses the same reference footprint and probe radius. Cached site coordinates prevent markers drifting to future ground when scrubbing backward.
- `replayAt` projects only the event prefix at the requested time. Current creature position is its latest landing. Footprints count actual landings; satisfaction averages actual visit scores per cell. These three layers are independent.
- Toggling a layer changes scene-group visibility. It does not regenerate terrain, rerun walks or change the cache. Manual selections survive stage and configuration changes; Stage defaults returns to automatic recommendations. Enabled layers without data say “No data at this stage.”
- Compare switches between time 0 and 600 without changing the camera, orbit target or layer choices. Stage changes also retain the camera. Reset view is explicit.
- Page exit disposes meshes, materials, robot and resident models, orbit controls, observer and renderer; browser back/forward cache suspension retains its scene.

## Reproducible examples

| Configuration | Observed result |
| --- | --- |
| Seed 1380, Size 0.34, Sphere, Rock, Resources 1.0 | 14 deposits, four detected and mined pits. `surface-50` is the highest eligible residual and the first planted site at time 410. Residual 0.287072 → 0.061848 wu; slope 35.996° → 5.086°. Mining recovers 812 samples; fill spends 165; flatten returns 117; balance 764. 12 plants, 90 landing samples, one species. |
| Same seed and Resources 0 | Zero deposits, zero pits, no funded grading; natural planting remains possible. No replacement mineral is inserted. |
| Seed 0, Size 0.17, Nail, Rock, Resources 2.0 | Five mining sites, zero suitable plant sites. No fallback vegetation is inserted. |
| Any configuration before time 484 | No visit heat or footprints. Enabled visit layers explain the missing data. |

## Local review

Run from the repository root:

```powershell
npm.cmd --prefix tiny-dent test
npm.cmd --prefix worldbuilding-guidebook test
npm.cmd --prefix deployment run build
npm.cmd --prefix deployment run preview
npm.cmd --prefix deployment run verify:hosting
```

Preview: `http://127.0.0.1:5002/` and `http://127.0.0.1:5002/world-systems/`.

The test suite includes repeated full-cache equality; reverse scrubbing after the end; detected-deposit / crater identity; highest eligible residual; fill sample accounting; persistent planting IDs; actual prefix visit means; isolated parameter changes; genuine zero-resource and no-plant outcomes; and unchanged normal game generation. In the Resources test, terrain geometry is compared independently of the survey-site metadata, since changing abundance legitimately changes that site list.

Homepage changes retain the existing crew/rig/resident displays, System Atlas, course-to-game mapping, lesson URLs and workflow. Guidebook is moved to Other Projects & Resources. Other development cards link to usable existing sections or source documents rather than empty article routes.

Browser QA uses the local Firebase emulator in Chrome, with desktop and a 440 × 956 phone viewport. It caught and fixed a canvas intrinsic-size feedback loop when switching between mobile and desktop; the canvas now sits absolutely inside its bounded host. No physical phone or low-end GPU performance claim is made.

Verification results:

- `tiny-dent test`: 310 passed, including the ten new replay tests.
- `worldbuilding-guidebook test`: 163 passed, one existing skipped test, zero failures.
- Shared production build: passed, including TypeScript and both app builds.
- `verify:hosting`: passed for home, both chapter URL forms, game, Guidebook, legacy lesson redirects, CSS/JS bytes and the newly shared `.mjs` dependency.
- Browser: article desktop and 440 × 956 phone layouts, first-load folding, timeline, final-stage counts, simultaneous roughness/visit layers and all ten independent toggles inspected. Each toggle retained the end-stage counts (14 deposits / 4 pits / 1 graded disc / 12 plants / 90 landings).
- Automated: identical full replay cache on repeated runs; no future visits/footprints/heat after rewind; parameter isolation; selected repair becomes a traced plant; true empty resource and planting outcomes.
- Follow-up desktop inspection: the homepage hero visibly places Play DENT below the introduction, alongside the live planet. Header Play DENT and Behind the Game links are present; the article and retained resources are exposed in the accessibility tree. Inspection caught corrupted arrow and punctuation characters in the newly authored homepage text; these were replaced with HTML character references, and the homepage description was corrected.
- **Still to verify manually:** the homepage's phone appearance and post-fix text rendering, the final camera-preserving comparison interaction, and touch selection of an individual candidate. Camera preservation is implemented without a camera mutation in the stage/comparison handlers, but this final interaction was not manually confirmed.

The Windows browser tool ended computer use because it could not determine the current browser URL confidently enough for its policy checks. After the user restored the window, a follow-up desktop inspection succeeded, but refreshing the page triggered the same tool stop again. No attempt was made to bypass that boundary. The incomplete manual items above are not reported as passed. An unrelated concurrent edit in `tiny-dent/src/App.tsx` was retained outside this change.

Build retains the existing Guidebook ONNX eval and large-bundle warnings. Publication is a separate step.
