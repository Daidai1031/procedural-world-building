# Terraforming Contractor #1380 — Decisions

| | |
| --- | --- |
| **Purpose** | The memory of the project. Every time the design or spec changes, the *reason* goes here, so we can tell later whether a change was a good idea. |
| **Last updated** | 2026-11-30 |

## How to use this file

1. **Something changes** (a playtest, a technical wall, a new idea). Add an entry below with the next `D-` number. Never edit an old entry's decision; if you reverse it, add a new entry and set the old one's status to `superseded by D-xxx`.
2. **Then** update `design.md` and/or `spec.md`, and put the `D-` number in their change log or in the commit message.
3. **Open questions** live in the second half. When one is answered, move it into a decision.

Statuses: `accepted` · `proposed` (needs your yes) · `superseded` · `rejected`.

### Entry template

```markdown
### D-000 Short title
- **Date:** YYYY-MM-DD
- **Status:** proposed | accepted | superseded by D-xxx | rejected
- **Context:** What forced the question? What did we see?
- **Decision:** What we will do.
- **Why:** The reasons, and what we gave up.
- **Affects:** design §x, spec IDs, code areas.
```

---

## Decisions

### D-001 Ship the game in the same repository, as a separate app
- **Date:** 2026-09-29
- **Status:** accepted
- **Context:** The course repo already holds `worldbuilding-guidebook/`. The game has a different structure (full-screen, first person, own state).
- **Decision:** The game lives in `terraforming-1380/`, a sibling folder. Docs live in `terraforming-1380/docs/`. Reusable code is copied, not linked.
- **Why:** Keeps the course story visible in one repo, avoids cross-app import and build problems, and lets the game's docs travel with its code.
- **Affects:** repo layout, TECH-05.

### D-002 Terrain is a density field meshed with Marching Cubes
- **Date:** 2026-09-29 (carried from GDD v0.5)
- **Status:** accepted
- **Context:** The pitch needs the planet to remember every edit and to be smooth like Astroneer, not blocky.
- **Decision:** 3D scalar density field, chunked, meshed with Marching Cubes, dirty-chunk remesh only.
- **Why:** Matches guidebook Lesson 03 (already built and measured). Gives real, editable geometry that the shape analysis can read.
- **Affects:** TERR-01–05, CLS-02.

### D-003 Language: TypeScript with `allowJs`
- **Date:** 2026-09-29
- **Status:** accepted
- **Context:** The GDD says TypeScript. The guidebook code is JavaScript. We want to reuse the voxel modules quickly.
- **Decision:** Start the game as a Vite `react-ts` project with `allowJs: true`. Copy guidebook JS as-is, convert to TS only when a file needs real changes.
- **Why:** Types help most in the state store and the rules (classification, metrics), where design churn is highest. Reuse stays cheap.
- **Affects:** TECH-03.
- **Validation (2026-09-30):** TypeScript checking and the Vite production build pass with the copied JavaScript modules and `allowJs: true`.

### D-004 One Terrain Tool with three modes
- **Date:** 2026-09-29 (carried from GDD v0.5)
- **Status:** accepted
- **Context:** An earlier idea had a separate "Depositor" tool that was hard to explain.
- **Decision:** A single tool: Dig / Add Terrain / Flatten.
- **Why:** Simpler to teach, easier to bind to inputs, fewer states.
- **Affects:** TOOL-01–04.

### D-005 Rock and soil share one material unit
- **Date:** 2026-09-29 (carried)
- **Status:** accepted
- **Decision:** Both go into the canister as the same unit and build the same. They differ only in look, feel, and dig speed.
- **Why:** Avoids recipes and a second economy; keeps the MVP focused.
- **Affects:** TOOL-02, TOOL-03, GEN-03.

### D-006 Development Readiness is separate from Capital
- **Date:** 2026-09-29 (carried)
- **Status:** accepted
- **Decision:** Capital = money already made. Development Readiness = potential for future development, from buildable area × accessibility × stability.
- **Why:** Creates the "dig it out for cash now" versus "keep it buildable" conflict, which is the core trade-off of the game.
- **Affects:** MET-05, MET-07, §5.1.

### D-007 Rename `habitability` to `developmentReadiness`
- **Date:** 2026-09-29
- **Status:** accepted
- **Context:** The Chinese GDD's body text used Development Readiness but the state variable list still said `habitability`.
- **Decision:** Use `developmentReadiness` everywhere in code and docs.
- **Why:** Consistency; "habitability" implied life-friendliness, which is Biosphere's job.
- **Affects:** spec §3.

### D-008 Exposure thresholds stay hidden from the player
- **Date:** 2026-09-29 (carried)
- **Status:** accepted
- **Decision:** The UI never displays Cosmic Exposure or its thresholds. Only positive company feedback is shown.
- **Why:** The choice to broadcast should feel meaningful, not like number optimization. The #1379 archive is the only warning.
- **Affects:** SIG-02, SIG-07, MET-10.

### D-009 MVP first person is limited to one connected surface patch
- **Date:** 2026-09-29 (carried)
- **Status:** superseded by D-022
- **Decision:** Walkable region = around Silent Shore plus its caves. Full-sphere walking with spherical gravity is a stretch goal.
- **Why:** Spherical gravity and character orientation are a large cost that does not serve the core pillars.
- **Affects:** NAV-05, NAV-06.

### D-010 Data-driven classifications and tuning
- **Date:** 2026-09-29
- **Status:** accepted
- **Context:** The design will keep changing while the game is built.
- **Decision:** Classifications, notices, and all balance numbers are data (`src/content`, `src/config`), hot-reloadable. Logic reads them; it does not contain them.
- **Why:** Lets us change the design without touching game logic, and makes playtest tuning fast.
- **Affects:** CLS-04, DBG-08, spec §7.

### D-011 Build in vertical slices
- **Date:** 2026-09-29
- **Status:** accepted
- **Decision:** Development follows the milestones in `roadmap.md`. Each milestone is playable end to end, however rough, and ends with a playtest note.
- **Why:** Lets the design be tested early and changed cheaply, instead of discovering problems at the end.

---

### D-012 M0 standalone preview and deployment boundary
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** M0 must validate the copied voxel engine while both apps remain independently built at different paths on one site. The noise source path in the original spec is stale.
- **Decision:** Use React Three Fiber, Three.js and Zustand. Keep Vite base at `/game/`; combining build outputs and Firebase routing are a separate task. Copy voxelMath, marchingCubes and chunks unchanged into `src/world/voxels/`, and noiseMath plus its functionOverrides dependency from `src/scene/demos/proceduralMaps/` into `src/world/proceduralMaps/`. Preserve their relative imports.
- **Decision:** Start with 64 samples per axis and 16-sample chunks plus two-sample borders (64 allocated chunks). Use a string seed hash and layered 3D noise. Keep negative-inside density as required by TERR-01; correct TERR-02's reversed sphere formula. Center the field at (0, 3, 0) inside the copied six-unit volume and recenter only the rendered view.
- **Decision:** RunState is the spec section 3 data shape, with full budgets/canister capacity from tuning, intact biosphere/stability and planetRemaining, zero earnings/discoveries/exposure, and an intact-sphere morphology placeholder. Modules default to Deep Scanner and Wide Drill. ResourceCluster reserves only id/category and remains an empty array; its generation schema is deferred to M3. No metric, tool, navigation or classification rules are implemented.
- **Later update:** D-018 supersedes the empty resource array for M1.5 with seeded point proxies; the full M3 schema is still open (OQ-14).
- **Why:** Confirms local engine reuse and TypeScript compatibility without prematurely building gameplay. Same seed tests compare actual mesh positions and normals; a whole-volume comparison verifies the chunk borders. These checks do not close the later performance or gameplay determinism requirements.
- **Affects:** TECH-02-05, TECH-07 (planet only), TERR-01-03 (preview only), DBG-01, DBG-02 (fps/seed/allocated chunks only), M0 roadmap.
- **Open items:** No connected browser was available for visual/FPS verification. The GDD archive was present at `docs/archive/gdd-v0.5.md` by final review and was left unchanged. Firebase integration remains deferred; OQ-10 remains unmeasured on target hardware.

---

### D-013 Shared Hosting assembly lives outside both apps
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** After M0, the user authorized same-site build assembly and Firebase /game/ routing. Existing CI published only the guidebook.
- **Decision:** Add an independent deployment/ directory with a Node build script, Hosting-only firebase.json and build/preview/deploy commands. Build each app separately, then copy guidebook/dist to deployment/public and game/dist to deployment/public/game. Configure /game and /game/** before the root SPA fallback. Both GitHub Hosting workflows use this assembly and entryPoint: deployment, retaining existing secrets.
- **Why:** Keeps source, dependencies and build configurations separate while publishing one complete site. No root firebase.json or guidebook source/config edits are needed. The shared deploy command publishes Hosting only, preserving existing Firestore and Authentication settings.
- **Affects:** TECH-05, deployment/, .github/workflows/, repository and game README. Completes D-012's deferred deployment configuration; does not introduce gameplay.
- **Validation:** Both builds passed. Firebase Hosting emulator served seven expected routes and four JS/CSS assets correctly. Live deployment and CI execution have not been performed. Chrome visual inspection was denied by Computer Use; visual confirmation remains pending.
- **Operational note:** Use the shared command; the legacy guidebook-only deploy would remove the game's files from Hosting. OQ-13/14 remain unchanged; no new game-design questions.

---

### D-014 Terrain edits follow the negative-inside sign rule
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** TERR-01 and the copied voxel engine define density below zero as solid, but TOOL-02/03 described the opposite edit directions (OQ-13).
- **Decision:** Dig raises signed density toward or above zero; Add Terrain lowers it toward or below zero. Flatten may remove and add in the same operation, using the same sign rule in each affected region. Determine removed or added mass from the change in solid volume, not from the raw sum of density deltas.
- **Why:** The mesh, future collision queries, and mass accounting need one consistent meaning for the zero threshold. A density value can change without crossing zero, so its numeric change alone is not removed mass.
- **Affects:** TERR-01, TERR-09, TOOL-02–04, spec §4.3, M1.

### D-015 Persistent terrain mode with optional one-click modifiers
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** Browsers or operating systems may intercept Alt+Click and Ctrl+Click; all three terrain actions need a dependable mouse-and-keyboard path (OQ-06).
- **Decision:** When the Terrain Tool is active, `F` cycles the stored `terrainMode` Dig → Add Terrain → Flatten → Dig on keydown (ignore key repeat). Plain left click uses that mode. Alt+left click temporarily uses Add Terrain; Ctrl+left click temporarily uses Flatten; neither changes the stored mode. If Alt and Ctrl are both held, make no terrain edit. Show the stored mode and the mode used for an action in the terrain UI. Only handle these inputs in the game viewport, not in editable text or other UI controls.
- **Why:** Every mode is reachable with `F` plus plain left click even when a modifier combination is unavailable. Temporary overrides keep familiar shortcuts without changing the player's selection unexpectedly.
- **Affects:** TOOL-01–04, spec §6, future `src/config/controls.ts`, M1. Test the optional shortcuts in supported browsers during M1; the `F` path is the guaranteed fallback.

### D-016 M1 orbit and brush scale
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** The user asked for a stationary planet, right-mouse rotation, and left-click terrain actions. The M0 preview rotated automatically. Tuning's 2.0-unit default brush radius was almost the full radius of the six-unit guidebook planet.
- **Decision:** Keep the terrain mesh still; right-drag orbits the camera around the planet. Left click on the mesh applies the selected Terrain Tool mode, with D-015's temporary modifier overrides. Mouse wheel and a UI slider adjust brush radius. Set M1 radius min/default/max to 0.18/0.38/0.9 world units, with 0.08 per wheel step. Keep the UI showing the selected mode and Planet Remaining.
- **Decision:** M1 edits a single sample grid and remeshes only touched chunks over frames. Rock/soil canister consumption and the budget remain for M2/M3 as scheduled, so M1 Add Terrain is unrestricted while testing the core terrain interaction. The initial solid-sample count is the mass baseline; `planetRemaining` is the current count divided by it, capped at 1 for the public 0–1 metric.
- **Why:** This lets the terrain toy be evaluated now without spending the whole planet in one click or introducing the later economy before it is designed. The user can inspect one side indefinitely without motion changing the target under the pointer.
- **Affects:** VIEW-01, TERR-04, TERR-09, TOOL-01–05, MET-02, VIS-02, spec §6, tuning §2, M1. Browser feel and target-device performance remain to be checked with a human playtest.

### D-017 Flatten stamps a horizontal plane
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** The user observed that the M1 Flatten brush still felt spherical. It aimed toward a horizontal level but restricted edits to a 3D ball and showed a sphere preview.
- **Decision:** Use the clicked surface height as a horizontal target plane. In an XZ circular footprint of the selected brush radius, move nearby density samples toward the plane's signed field (`y - targetY`). Limit changes to a local vertical band of the same radius; keep the inner 75% flat and feather the horizontal and vertical edges. Mark chunks intersecting this cylinder, including their sample borders. Preview Flatten as a translucent horizontal disc and ring; Dig and Add Terrain retain spherical brushes.
- **Why:** A planar footprint produces a level platform instead of a rounded depression or mound, while the limited vertical band avoids changing an entire column through the planet. Edge feathering keeps the platform from ending in a hard wall.
- **Affects:** TOOL-04, TERR-04, VIS-02, tuning §2, M1. Browser playtest still needs to judge whether the platform width and edge transition feel right.

---

### D-018 Add a local Detector separate from the Scanner
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** The player needs to inspect a selected patch of the planet and see resources hidden below the surface. The planned Scanner deliberately gives only coarse direction, distance band, and strength.
- **Decision:** Add a Detector tool. A left click in orbit anchors one local spherical scan to the clicked surface. Only that bounded region shows a terrain wireframe and the actual Mineral, Life, and Memory target positions. The reveal uses world-space distance from the scan point with a smooth falloff, following the guidebook's Distance and Fresnel lesson; it does not use camera-dependent Fresnel. Buried targets are invisible in ordinary view and become normally visible only when terrain exposes them. `D` equips Detector; `T` returns to Terrain Tool. The M1.5 targets are seeded point proxies, including three surface teaching targets, while M3 owns irregular deposits, discovery, mining, and action cost.
- **Why:** A small, deliberate inspection is readable without turning the whole planet into a resource map. It also keeps the Scanner's later coarse prospecting role intact. Seeded target data makes the overlay truthful to the same world the player can dig.
- **Affects:** DET-01–04, GEN-01/04/07, TECH-07, RunState, design §7, spec §4.4, tuning §3, roadmap M1.5/M3.

---

### D-019 Flatten has planet-relative and world-level planes
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** The horizontal Flatten of D-017 only makes platforms parallel to one global plane, which is awkward on the sides and underside of a spherical planet.
- **Decision:** Keep one Flatten terrain mode with two selectable plane orientations. Default **Planet Surface**: the target plane passes through the clicked point and is perpendicular to the line from the planet center to that point. **Horizontal** preserves D-017's global-Y plane through the clicked point. Both use the same circular footprint measured within their plane, a local band along the plane normal, and the existing flat center and feathered edge. The hover disc follows the selected plane. Ctrl-click uses the selected orientation without changing the stored Terrain Tool mode.
- **Why:** Planet Surface makes a local terrace wherever the player clicks; Horizontal remains useful for shared world-level platforms. The two buttons make the difference visible and preserve the previous behavior when chosen.
- **Affects:** TOOL-04, RunState loadout, terrain preview, M1, spec §4.3/§6, README. D-017 remains the origin of the planar stamp; this decision changes its default orientation.

---

### D-020 Resources start embedded and glow through the terrain
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** M1.5 placed three teaching targets floating above the surface, all in one gray tint, and buried targets showed nothing until scanned.
- **Decision:** Every target starts embedded in the solid sphere (teaching targets shallow, others deeper). Mineral, Life, and Memory use yellow, green, and pink (`config/resourceColors.ts`). The terrain shader tints the surface around each target with a world-space distance falloff, `1 - smoothstep(0, glow.radius, distance(worldPosition, resourcePoint))` squared, so shallow targets glow visibly and deep ones do not. DET-03, GEN-04, and VIS-03 in the spec are rewritten to match, and relaxes the design "almost no colored glow" rule for resources only.
- **Why:** Resources read as part of the planet, and the glow gives a diegetic hint without a resource map. Detector still owns the full marker reveal.
- **Affects:** DET-03, GEN-04, VIS-03, `tuning.glow`, terrain material.

---

### D-021 Add camera-distance chunk LOD to the editable planet
- **Date:** 2026-09-30
- **Status:** accepted
- **Context:** The game already remeshes nearby chunks after an edit, but renders every visible chunk at full sample density. TERR-06 was deferred as stretch work; the user requested it now.
- **Decision:** Keep the 64³ density grid as the sole editable world state. Render each vertical chunk column at full, half, or quarter sample spacing according to camera distance. Prepare new meshes across frames and switch levels together. Snap fine boundary vertices and normals onto the neighboring coarse surface, using the guidebook LOD method adapted to this grid. Invalidate a chunk's cached levels after an edit and rebuild the current view from the changed density.
- **Why:** Distant terrain uses fewer triangles without reducing edit resolution. Column-level selection avoids vertical level transitions; snapping closes the remaining mixed-level seams.
- **Affects:** TERR-06, `tuning.lod`, planet meshing, debug overlay, tests. Browser appearance and target-device frame time still need checking.

---

### D-022 Prioritize procedural robot terraforming and keep mechanics simple
- **Date:** 2026-10-14
- **Status:** accepted
- **Context:** Teacher feedback asked what happens if the game plays itself. The user chose to lead robots and then explicitly prioritized procedural/automated processes over complex management.
- **Decision:** Player selects robots, defines work areas/goals, starts work and adjusts it. The next prototype is one autonomous Miner: bounded scan, nearest discovered mineral, hovering to an entry, progressive excavation, collect and reselect using current terrain. Show state and stop reasons. Then test multiple Miners and one second procedural behavior.
- **Decision:** Retain Miner/Builder/Gardener as the three-role direction, but implement incrementally. Robots hover in empty space; mining opens paths into solid terrain. Player and robots can both scan locally.
- **Decision:** Preserve manual terrain tools, seeded voxel engine, local Detector, LOD, low-saturation art, corporate satire, life/memory, audit and signal narrative. Broadcasting remains a deliberate player choice.
- **Decision:** Later funds buy robots and expand limited deployment slots; electricity incurs ongoing costs and near-insolvency forces departure. These agreed directions are deferred, without invented prices or thresholds. Fixed cycles/non-replenishable energy are superseded.
- **Decision:** Defer first person, trapped/escape mechanics, backpack, loadouts, hauling, complex metrics and questionnaire. Strategy UI and the second behavior remain open.
- **Decision:** Use the user-selected subtitle: “We’re here to put a dent in the universe.”
- **Why:** Rule-driven actors should visibly change a world without repeated manual digging. Additional game systems must not gate that proof.
- **Affects:** design, spec AUT-01–14, roadmap R1–R3, tuning, content and READMEs.
- **Implementation status:** documentation only; no robot, economy or subtitle UI code is implemented by this change.

---

### D-023 Define the R1 Miner: sphere work area, hover shell, radial tunnels
- **Date:** 2026-10-14
- **Status:** accepted
- **Context:** D-022 chose one autonomous Miner as the next prototype. Before building it the user settled the remaining details.
- **Decision:** One Miner spawns above a seeded random surface point (`seed:miner:0`); its work area starts under it. The count is fixed at 1 in R1 but robots are stored as a list, so later purchases and R2 need no rewrite.
- **Decision:** The work area is a **sphere** centered on a clicked surface point, with a radius slider. Clicking the planet in the Miner tab places the Miner (hovering there, not flying) and its area at that point, and discards the current task (the robot waits for Start); the spawn point is only the first default; the slider only resizes it. Targets must lie inside the sphere, so its radius also limits depth.
- **Decision:** The Miner discovers Minerals within the scan range of its own position, or inside a Detector scan. A robot far from its area first flies to hover above the area center, then scans. Only Minerals are mined; Life and Memory are never collected by the robot.
- **Decision:** Travel follows a hover shell, a fixed height above the outermost solid sample along each direction. It climbs radially out of any tunnel, then glides along the shell. The entry for a target is the surface point on the radial line through it; the tunnel is carved along that line, one bounded dig step per tick, advancing only into empty density. A tick budget per phase stops `blocked` work.
- **Decision:** The resource markers stay seeded points for now; veins or clusters (seed for configuration, noise for density) come later and need only a new target shape, not new robot logic. A short low-saturation debris effect and a path line from the robot to the target are visual feedback only; the cave comes from voxel edits.
- **Why:** The user wanted the automatic process to be readable, with feedback that never replaces real terrain change.
- **Affects:** AUT-01–12, `src/systems/miner.ts`, `src/config/tuning.ts` (`miner`), run state (`robots`, `simTick`), Miner tab UI, MinerView/MinerRunner, `collectExposedResources` category filter.
- **Implementation status:** simulation, controls and visuals are implemented and covered by `tests/miner.test.ts`. Speed values, FPS and feel are unplaytested.

---

### D-024 Split the UI into Auto and Manual modes; give it a playful type pairing
- **Date:** 2026-10-14
- **Status:** accepted
- **Context:** After the first Miner playthrough the user asked for a redesigned interface, with automatic and manual play separated and a more playful font.
- **Decision:** A two-way switch at the top centre chooses **Auto** (the Miner panel: place, size, Start/Pause, phase track, target, stop notice) or **Manual** (Terrain and Detector tools). Keys `A` and `M` switch modes; `D`, `T`, `F` work only in Manual. The robot, its path, debris and work area are drawn only in Auto, and the simulation freezes while Manual is active (no hidden digging); it resumes when the player returns to Auto. Switching back to Manual restores the last manual tool.
- **Decision:** Planet remaining and the warehouse move to a **Site report** card on the right, visible in both modes. The debug overlay moves to the bottom right. Key hints at the bottom are per mode.
- **Decision:** Type: **Fraunces** (soft, wonky display serif) for the title, subtitle and big numbers; **Bricolage Grotesque** for all interface text; both self-hosted through `@fontsource-variable` packages. The colour palette is unchanged (warm paper, graphite, three resource accents); playfulness comes from the type, rounded cards, pills and short press/slide motion, not from new colours.
- **Why:** The two modes answer different questions ("what do I tell the crew" and "what do I do myself"), so they should not share a panel. Type is the cheapest way to add character without breaking the restrained art direction (design §14).
- **Affects:** `src/App.tsx`, `src/ui/` (ModeSwitch, AutoPanel, ManualPanel, SitePanel), `src/style.css`, `src/main.tsx`, `package.json`; design §13 UI description. Not playtested for readability on small screens.

---

### D-025 Add a Gardener that plants and raises antennas by terrain shape
- **Date:** 2026-10-14
- **Status:** accepted
- **Context:** R3 (AUT-14) left the second behavior open. The user asked for a robot that places antennas and plants, and chose: one robot doing both in turn; placement that follows the terrain; plants that grow and spread; the Miner destroys what it digs through.
- **Decision:** One **Gardener** with its own spherical work area, placed by clicking the planet (Auto mode has a Miner / Gardener switch; the click places the selected robot). Jobs follow the pattern plant, plant, antenna. If the pattern's job has no room (antennas need 0.9 spacing) it tries the other job; three empty surveys in a row, or both caps reached, stop it with `no-sites`.
- **Decision:** Each survey samples 30 seeded ground points in the area. A point qualifies when it is solid ground with air above, gentle enough (plants ≤ 0.35 rad from the planet-centred sphere, antennas ≤ 0.6 rad) and far enough from other structures. Plants take the flattest qualifying point; antennas take the highest. The robot hovers to the point on the same hover shell as the Miner, works for 24 ticks, then the structure appears.
- **Decision:** Plants grow through three stages (300 ticks each). A mature plant seeds a neighbour within 0.3–0.7 every 450 ticks, on ground that passes the same plant rule, up to 60 plants. Antennas do nothing yet beyond standing there; their later role (signal) stays with the narrative work.
- **Decision:** Any terrain edit (the Miner's dig steps and the player's tools) removes every structure whose ground is no longer solid or whose top is buried. There is no repair loop: the Gardener only builds where the rules allow and plants only spread onto suitable ground, so a tunnel mouth stays bare until its rim qualifies.
- **Decision:** Structures are part of the planet and stay visible in Manual mode; the robots and their areas show only in Auto. The simulation still freezes in Manual. All systems run in one fixed step: Miners, Gardener, plant growth (`stepSimulation`).
- **Why:** Placement read from slope and height makes the rule visible on the planet; growth and destruction make mining and gardening interact without new economy rules.
- **Affects:** AUT-14–16, `src/systems/` (gardener, structures, geometry, simulation), run state (`gardeners`, `structures`, `structureCounter`, `loadout.autoRobot`, tool id `auto`), Auto panel, GardenerView, StructuresView, Site report counts, `tests/gardener.test.ts`.
- **Implementation status:** implemented and tested; sizes, rates and readability unplaytested.

---

### D-026 Add a Builder that cuts and fills toward one level, using the Miner's soil
- **Date:** 2026-10-14
- **Status:** accepted
- **Context:** D-022 kept Miner, Builder and Gardener as the three roles; D-025 built the Gardener. The user asked for the Builder (terrain shaping: fill and flatten) and chose: alternate flattening and filling; fill with soil the Miner digs out; leave plants and antennas alone; keep away from a tunnel a Miner is digging.
- **Decision:** One **Builder** with its own spherical work area, placed from Auto mode like the others (Miner / Gardener / Builder switch). When work starts it measures the area's **level**: the mean ground height of 60 seeded samples. It then alternates **flatten** (the highest surveyed ground more than 0.06 above the level: a radial Flatten at the level that only cuts, radius 0.35) and **fill** (the lowest ground more than 0.06 below: an Add at the ground, radius 0.18). If one job has nothing to do it does the other. Three empty surveys stop it with `level`, or `no-soil` when only fills remain and the stock is short.
- **Decision:** **Soil stock:** rock removed by Miners is added to a shared stock (density samples). A fill needs at least 28 samples in stock and spends what it actually adds. Rock the Builder cuts also returns to the stock, since it is the same material; the player's own digging does not. Planet Remaining therefore still falls when the Builder cuts more than it fills.
- **Decision:** The Builder skips ground within its brush radius plus 0.15 of any plant or antenna, and ground within 0.45 plus its radius of a working Miner or of the radial line to that Miner's target. Finished tunnels can be filled. This needed one engine change: `PlanetWorld.edit` takes an optional `cutOnly` flag so Flatten removes rock above the plane without filling below it.
- **Why:** Levelling toward one height is a single visible rule that produces a platform, which in turn is flat ground the Gardener prefers. Paying for fills with mined soil ties the Builder to the Miner without a new economy.
- **Affects:** `src/systems/builder.ts`, `planet.ts` (`cutOnly`), Miner soil, run state (`builders`, `soil`), tuning `builder`, Auto panel, BuilderView, Site report, `tests/builder.test.ts`.
- **Implementation status:** implemented and tested; rates and readability unplaytested.

---

### D-027 Adopt the component board: voxel robots, contour terrain, point atmosphere
- **Date:** 2026-10-14
- **Status:** accepted
- **Context:** Before (and alongside) the robot logic, the user compared visual options for every on-planet component over five rounds on a component board (`docs/component-board.html`, each option a 3D model at true game scale) and chose one per component.
- **Decision:** **Robots** share one hollow voxel orb (0.02 cells, radius 3.7 cells, ~Ø0.15) with a 2 × 2 status light; each role has its own silhouette and band color. Miner **E** (voxel orb, tilted ring of 26 cubes, stepped drill, graphite band). Gardener **G3** (seed pannier behind, two voxel arms that move while working, moss band). Builder **B1** (two ochre brackets carrying a voxel roller that turns while moving or working). Silhouette, not color, tells them apart at ~28 px in orbit.
- **Decision:** **Status light** (AUT-10): scan = pulsing scan-white, move = steady amber, work = fast amber blink, collect = mineral gold, plant = soft green, stopped = slow rust blink; idle and paused = dim steady scan-white.
- **Decision:** **Plants** are vegetation A + D together: a lichen patch of flat low-saturation discs with an L-system branch growing out of it; each growth stage shows more branch levels and a wider patch; three branch shapes are picked per plant id. **Antennas** are A: a 0.45 three-leg lattice mast with a dish and a blinking amber lamp.
- **Decision:** **Minerals** are drawn as small crystal clusters (resource B), sized to the existing target radius. This is visual only; D-023 keeps targets as seeded points, and real multi-crystal deposits remain a later generation change.
- **Decision:** **Terrain** is surface C: value from low gray to limestone by height, darker on steep slopes, and graphite contour lines every 0.045 world units (every fifth stronger), all in world space so edits bend the lines. The existing resource glow (VIS-03) is kept. The **work area** is style D: inside the selected robot's sphere the contours double in density and darken, its intersection with the ground is a single contour-weight line, and no wireframe sphere is drawn.
- **Decision:** **Atmosphere** is C4 in cool gray at 23%: ~4200 points whose height starts at the initial terrain below them, density masked by low-frequency noise with a 15% floor, two shells drifting at different speeds, an irregular faint halo, and the planet's limb tinted toward the atmosphere color. It is seeded from the initial surface and does not follow edits.
- **Decision:** Rendering language is **solid** (no outlines). Lighting becomes one soft key light plus a warm hemisphere fill. Debris is small voxel cubes. Path lines take the robot's band color. All colors live in `src/config/palette.ts`; a test fails if a model uses a color outside it.
- **Why:** The user wanted the components settled before automation and chose a restrained archive look in which robots read by shape, the planet reads by contour and value, and dust reads as points (design §14 point / line / surface).
- **Affects:** design §14 (component styles), spec VIS-01/11–14, tuning (visual), `src/config/palette.ts`, `src/render/` (terrainMaterial, atmosphere, models), Miner/Gardener/Builder/Structures/Detector/Atmosphere views, App lighting, `tests/visual.test.ts`. No simulation rule changed.
- **Implementation status:** implemented and covered by `tests/visual.test.ts`; frame rate with 60 plants and the atmosphere, and contour readability on the user's laptop, are unplaytested.

---

## Open questions

Answer these as early as they block work. Suggested defaults are marked, so nothing waits on you.

| ID | Question | Blocks | Suggested default | Owner / date |
| --- | --- | --- | --- | --- |
| OQ-01 | Superseded by D-022: later operating costs use funds, not finite cycles/energy. | Deferred economy | Billing and departure thresholds still open; no economy in R1. | 2026-10-14 |
| OQ-02 | Deferred by D-022: Emergency Extraction: cost and number of uses? | NAV-03 | One use per run; costs a large fraction of Capital and some Historical Significance. | |
| OQ-03 | Does "Thank you for keeping quiet" need high Planetary Memory, or always appear in the Silent ending? | END | Only with high Planetary Memory, so it feels earned. | |
| OQ-04 | How much of the Erased ending is first person versus orbit? | END-06, VIEW-06 | Start at wherever the player is, then pull out to orbit. | |
| OQ-05 | English only or bilingual UI? | content | English only for MVP; Chinese as a later pass. | |
| OQ-07 | Deferred by D-022: How to detect "no walkable path to surface" cheaply after any edit? | NAV-04 | Coarse grid flood fill on a debounce; fall back to a "stuck for N seconds" timer. | |
| OQ-08 | Do we need Web Workers for meshing? | TECH-06 | Start with time-sliced remeshing on the main thread; add a worker only if profiling demands it. | |
| OQ-09 | Deferred by D-022: Collision: mesh collider or sample the density field for the player capsule? | NAV-01, TERR-05 | Sample the density field with a capsule of points; avoids a second mesh. Revisit after a prototype. | |
| OQ-10 | Density grid resolution and chunk size that meet the frame budget? | TECH-06, TERR-02 | Try 64³ with 16³ chunks first; measure. | |
| OQ-11 | Is the Observed ending a separate scene or a variation of Heard? | END-03 | Variation of Heard with stronger interference for MVP. | |
| OQ-12 | Should the run allow saving (Firebase) or be session-only? | scope | Session-only for MVP. Revisit after M6. | |
| OQ-14 | Which geometric and discovery fields should ResourceCluster carry beyond its M1.5 id/category/position/radius proxy? | M3, GEN-01 | Define irregular geometry, depletion, discovery and collection state with the full generator. | |
| OQ-15 | Detector billing is deferred by D-022. | Later economy | Keep scans free in R1; revisit with operating costs. | 2026-10-14 |

---

### Current questions after D-022
- ~~How should the work area's depth extent and robot scan range be shown clearly?~~ R1 shows a wireframe sphere (D-023); whether that reads clearly still needs a playtest.
- What simple surface-entry search works reliably on the current planet?
- ~~Is Builder or Gardener the first second behavior?~~ Gardener, with antennas (D-025).
- Are later strategy controls a questionnaire, presets or a panel? Deferred; R1 has one goal.
- What electricity billing and departure threshold work without bloating the game? Deferred.

## Rejected ideas (so we do not re-argue them)

| Idea | Why not |
| --- | --- |
| Layered interior (minerals, then life, then memory) | Too predictable; random clusters give exploration and surprise (design §10.2). |
| Showing Cosmic Exposure as a meter | Turns the ending into number optimization (D-008). |
| A separate "Depositor" tool | Hard to explain; replaced by Add Terrain (D-004). |
| Full-sphere first-person in the MVP | Too costly for the core loop (D-009). |

## D-028 — Site logistics and operating feedback

User approved the warehouse / operating account / planet condition split. Warehouse holds sellable minerals and construction soil. Life and Memory are discoveries, not commodities. Mineral sales explicitly transfer inventory into capital; simulation ticks bill only running robots. Manual mode freezes operation and billing. Insufficient capital pauses the crew, allowing sales and manual resume; purchases, deployment expansion and forced departure remain deferred.

Prototype tuning: 250 starting credits, 40 per mineral, power draw Miner 6 / Gardener 3 / Builder 8 kW, electricity 0.25 credits per kW-minute. Values are provisional and centralized in tuning.ts. Initial ecology is 60; living plants add 0.6 each, disturbed life discoveries subtract 2 each, lost terrain fraction subtracts up to 60. Stability currently estimates retained mass, not local structural connectivity. Prepared ground estimates cumulative Builder-edited samples (10,000 samples = 100), weighted by remaining mass. All three are labelled estimates in the UI. Discovery collection does not constitute a protection-choice system; that remains future work.

## D-029 — Surface exploration and orbital atlas

The user requested underside lighting, landing sites, returnable first-person exploration, and a 2D world map. Added ambient and lower-hemisphere fill while retaining the directional key. Eight regional landing candidates are sampled from the edited density field, refreshed every two seconds and checked again before landing. Missing or steep ground is unavailable.

Surface mode uses radial up, tangent-plane WASD/arrow movement and drag-to-look; on-screen held buttons support touch. Steps across steep height changes are blocked. Returning restores the previous camera pose and lens. Ground loss beneath the walker returns to orbit. This is outer-surface exploration, not cave traversal, jumping or full character physics. Terrain editing and robot placement are disabled during exploration; the existing Auto/Manual simulation policy stays in effect.

The atlas uses an equirectangular projection of sampled surface height and refreshes once per second while open. Optional layers show remaining subsurface resource projections, excavated/filled terrain against the seed baseline, plants, antennas, robots and landing sites. The walker is marked on the atlas. Full resource distribution is intentionally visible in this requested survey view; it is not restricted to Detector discoveries.

## D-030 — Builder/Gardener handoff and interface boundaries

Builder terrain edits retain up to 64 recent prepared sites. Gardener surveys test suitable prepared sites inside their own area before covering the rest of the area with a seeded disc pattern. A Gardener waiting with no-sites automatically surveys again when Builder, Miner or manual terrain edits intersect its work area. Explicitly paused robots remain paused, and distant edits do not wake them. Waiting does not incur robot electricity charges. The UI distinguishes waiting for ground from reaching global plant/antenna capacity.

The operating interface uses one grid with a shared top and bottom boundary for the left control rail and right report rail. Each rail scrolls inside its own bounds on desktop. The application title stays on one line. A centered opening presents Contract #1380, Terraforming Contractor and its tagline, then fades into the workspace; it can be skipped and respects reduced-motion preferences.

## D-031 — Debt warning and bankruptcy

The user asked for funds to stay near zero so spending needs thought. Starting capital is now 0. Electricity is billed even when it drives funds negative; the crew is no longer paused for insufficient funds. At or below ₡0 the operating account shows a near-bankruptcy warning. At −₡50 (`tuning.economy.bankruptcyLimit`) the run ends: billing, sales and simulation stop and a game-over screen offers a new contract (page reload). This supersedes the "insufficient capital pauses the crew" rule and the 250-credit start in D-028.

## D-032 — Broadcast animation, distant planets and travel

The user asked for a broadcast animation, and for new planets to appear in the background after enough signals, which can be clicked to travel to. Planet condition now has a Broadcast signal button; it needs at least one antenna and is free. Each broadcast increments `signal.broadcastCount`, sets `hasBroadcast`, and adds one exposure point per antenna to `exposureScore` (mirrored into hidden `cosmicExposure`). The animation sends three staggered amber rings outward along each antenna's normal plus one faint shell around the planet over 3.2 s; the button is locked while it plays.

From the third broadcast on, one more distant planet fades in per broadcast (up to five), at fixed canvas corners clear of the home planet, so they stay on screen while orbiting. They are hidden during surface exploration. Clicking one asks for confirmation; travelling replaces the run state with a fresh planet seeded from the current seed (`<seed>/signal-N`), keeping only available funds, and remounts the app without the opening title. The URL seed is not updated. Values live in `tuning.signal`. Exposure consequences and endings (design §9) are still not implemented.

## D-033 — Communicator replaces in-panel warnings

Robot stop messages, the Builder's soil shortage and the low-funds warning no longer appear as rounded notice boxes inside cards. They arrive on a square-cornered communicator at the bottom-right, in the same row as the key hints. It opens by itself when a new message appears, lists the messages, and each message can be dismissed. Each one carries one button to the most relevant place: Auto mode with the robot to place or check, or selling the stored minerals when funds are low and minerals are waiting. Messages are derived from run state in `systems/comms.ts`, so they disappear when the cause is resolved. Generic `.notice` boxes are now square-cornered.


Electricity was later raised from 0.25 to 0.4, then to 0.55 credits per kW-minute (a Miner now costs 3.30 per minute); the per-mineral price of 40 is unchanged.


## D-034 — Free terraforming with consistent procedural consequences

- **Date:** 2026-10-20
- **Status:** accepted
- **Context:** The 20 October crit discussion and subsequent user decision call for a clearer project definition and causal chain. Existing docs still describe a one-Miner next step even though D-025–033 record later features.
- **Decision:** Define the project as a procedural sandbox where players freely reshape different planets. Use the chain: planet starting conditions → player choices and robot work → environmental change → resident responses → different planetary outcomes.
- **Why:** Preserve playful freedom while making consequences legible. Resource extraction, ecological flourishing and unusual shapes are valid intentions; migration is feedback, not an automatic failure.
- **Implementation boundary:** This is a documentation decision. Residents, persistent planet records and a live 3D system overview are not implemented by it. Keep existing implemented behavior identified separately from future intent.
- **Affects:** root and game READMEs; design §1–3/5–6; subsequent spec and roadmap updates.
- **Relationship:** Extends D-022's emphasis on procedural automation; supersedes its one-Miner-only description of the current design scope, not its implementation history.

## D-035 — Residents make habitat consequences visible

- **Date:** 2026-10-20
- **Status:** accepted
- **Context:** The user liked rock Pikmin as a reference and accepted the first planet's quiet cave-dweller concept.
- **Decision:** Begin with one rock-like species preferring snug cavities, low disturbance and nearby companions. Brief disruption prompts retreat; sustained disruption or invalid shelter may prompt reachable relocation; quiet can allow return or occupation of suitable new cavities.
- **Why:** Automatic resident behavior makes environmental change visible. Departure is feedback, not an automatic failure.
- **Open:** final body design, generation counts, cave detector, routes and numerical thresholds. Wall-following/social gestures can follow the core response. A door pebble is optional animation, not a hauling requirement.
- **Affects:** procedural-system §4–5; spec HAB/RES; content and tuning. All resident implementation remains todo.

## D-036 — Preserve discovered worlds and compare their actual shapes

- **Date:** 2026-10-20
- **Status:** accepted
- **Decision:** Expand D-032 toward a persistent multi-planet sandbox: varied starting conditions, per-planet state retained across travel, return visits, and a 3D system overview with current edited silhouettes and hover information.
- **Why:** Planet differences and accumulated player choices should remain observable across worlds.
- **Current gap:** D-032 travel replaces the run, carrying funds only; distant screen-positioned entries do not preserve old terrain or represent actual editable world sizes.
- **Open:** inactive-world simulation, browser-reload saves, shared/local accounts and update budget. Orbital physics is not required.
- **Affects:** design §10; procedural-system §2/6; spec PLN/SYS; roadmap. No state persistence or system view is implemented by this entry.

## D-037 — Keep accounting internal and explain essential consequences

- **Date:** 2026-10-20
- **Status:** accepted
- **Decision:** Weaken detailed financial presentation; calculations may remain internal. Show compact operating context and actionable warnings when money affects available actions.
- **Why:** Keep attention on procedural processes and world changes while retaining understandable rules.
- **Boundary:** D-031 debt/bankruptcy and existing charges remain implemented behavior. Changing the hard ending, thresholds, sale policy or ownership of funds is not approved by this interface decision.
- **Affects:** design §7–8; spec OPS; content; tuning. Interface simplification remains todo.

## D-038 — Separate signal infrastructure from gardening

- **Date:** 2026-10-20
- **Status:** accepted for the owner question by D-057 (a separate Rigger raises antennas); the broader signal-controls question stays open
- **Context:** The crit discussion calls for clearer roles; the Gardener alternated plants and antennas (D-025).
- **Proposal:** Keep cultivation and planet discovery causally distinct; choose a separate placement/construction path for antennas.
- **Why:** A player should understand why planting differs from discovering a planet.
- **Boundary:** No implementation owner or interaction is chosen. Do not remove current antenna placement or mark this accepted.
- **Affects if accepted:** AUT-15, Gardener rules, signal controls, content and roadmap.

## D-039 — Sell minerals automatically on delivery

- **Date:** 2026-10-21
- **Status:** accepted; implemented, not yet browser-verified
- **Decision:** Every mineral is sold at the standard price the moment it is collected (robot or manual). The Sell button is removed. The warehouse bay now counts minerals sold. While bankrupt, sales stay blocked and minerals remain in stock as before.
- **Why:** Selling by hand was bookkeeping that distracted from the terrain and robots (D-037). The user chose per-delivery settlement over timed batches.
- **Supersedes:** the manual sale step of D-031/D-021 and the "sell" communicator action of D-033. Prices, charges and bankruptcy (D-037 boundary) are unchanged.
- **Affects:** `tools/collector.ts`, `systems/economy.ts`, `systems/comms.ts`, SitePanel, Comms, run state `economy.mineralsSold`, content "Compact operating messages", OPS-01.

## D-040 — Persistent planets: shared funds, frozen inactive worlds

- **Date:** 2026-10-21
- **Status:** accepted; implemented and browser-checked (edit A → visit B → return to A)
- **Context:** The user moved S3–S5 ahead of S1/S2 (persistent planets, overview and varied planets first, residents after). PLN-05 required this choice before S3.
- **Decision:** The operating account (funds and bankruptcy) is shared across planets. Every other part of the run state is kept per planet: terrain density, collected IDs, stock, soil, robots, structures and the planet's own signal state. Only the active planet simulates and bills; a planet you leave is frozen and its robots resume when you return. The player's tool selection travels with them. Planets live for the browser session only (PLN-06 unchanged).
- **Navigation:** the 3D System overview (S4) is the way to move between known planets. It draws each visited planet from its current chunk meshes, refreshing when a mesh version changes; planets answered by a signal but never visited are drawn as outlines at their real radius. The screen-space distant planets in the main view stay as the discovery moment.
- **Why:** Freezing keeps the cost and the explanation simple ("the crew pauses until you return") and avoids implying that every planet simulates.
- **Affects:** `state/planets.ts` (registry), `systems/signal.ts` `travelTo`, `systems/system.ts`, `ui/SystemOverview.tsx`, `main.tsx`, `App.tsx`; PLN-01/03/04/05, SYS-01–04.

## D-041 — Signal planets vary size, relief and abundance independently

- **Date:** 2026-10-21
- **Status:** accepted; implemented
- **Decision:** `planetConfig(seed)` gives each planet a radius, a relief amplitude, a mineral abundance and a life abundance. The home seed keeps the original values (radius 0.34, relief 0.16, x1). A planet whose seed comes from a signal reads each property from a different byte of its hash within the ranges in `tuning.planets`, so a large planet is not automatically rich. Terrain, resources, robot spawn, atmosphere, contour shading and the signal shell all read the same config. The overview describes the traits in words (for example "Small, rugged, mineral-poor, teeming with life").
- **Not yet:** different noise character per planet, memory abundance, and a playtest of whether small planets are too cramped for three robots.
- **Affects:** `world/planet.ts`, `world/resourceClusters.ts`, `render/terrainMaterial.ts`, `render/atmosphere.ts`, `views/SignalView.tsx`, `views/PlanetView.tsx`, `config/tuning.ts`; PLN-02.

## D-042 — First resident rules: seeded burrows, local disturbance, open-space routes

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated checks pass; browser-checked with scripted disturbance, not yet playtested by a person
- **Context:** D-035 left the cave detector, routes, counts and thresholds open. The user asked for S1 and S2 after S3–S5.
- **Burrows:** the initial terrain has no caves, so the seed carves groups of three burrows into the planet field: a pocket 0.6 below the ground and a slanted tunnel to the surface. Two of every three start occupied, leaving a spare home per group. The number of groups follows the planet's life abundance (D-041). The carving is part of `createPlanetField`, so every system sees the same terrain.
- **Shelter test (HAB-01/03):** recomputed from current density: the body fits (density ≥ 0.05), at least 70% of 26 rays meet rock within 0.6, and a bounded flood fill through empty samples reaches a point with open sky above it. The flood-fill path is the resident's real way in and out. Open pits fail as "exposed"; plugged burrows fail as "sealed".
- **Disturbance (HAB-02):** every manual edit and every Miner/Builder edit adds a fading source (manual 1.4, robot 0.3 per edit, capped at 3, ×0.97 per tick, radius 0.9). Removal edits are also kept as candidate cavities (last 64).
- **Behaviour:** above 0.5 a resident hides deep in its pocket; after 2.5 s below 0.15 it peeks again (RES-03). After 8 s of disturbance, or when its home fails the shelter test, it searches burrows and dug candidates within 3.0 that are free, quiet and valid, scored by enclosure, companions, disturbance and distance, with a 0.12 advantage threshold and a 20 s cooldown (RES-04/06). It walks out along its own tunnel, over the ground and in through the new tunnel; any point more than half a sample into rock rejects the route. With nowhere to go it waits on the ground, visible, and retries (RES-07). Calm residents occasionally look for a clearly better cavity, which lets them move into a new tunnel after work stops (RES-05).
- **Not crew:** residents run in Manual mode as well, never bill electricity, and freeze with their planet when you leave (D-040).
- **Body:** a provisional pale lumpy rock with two dark eyes that faces out of the entrance or along its walk. The final body design (D-027 board) is still open.
- **Affects:** `systems/residents.ts`, `views/ResidentsView.tsx`, `world/planet.ts` (`burrowSites`, field carving), run state `residents`/`habitat`, terrain tool, Miner, Builder, overview description, debug overlay; HAB-01–04, RES-01–08.

## D-043 — Autopilot: a third mode that runs the whole planet

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated checks and a headless 30-minute simulation pass; browser-checked start and cancel, not yet playtested by a person
- **Decision:** the mode switch gains **Autopilot** beside Auto and Manual. From either mode the player opens the Autopilot panel, sets how many Miners, Gardeners and Builders to deploy (0–4 each, at least one in total) and whether signals are sent automatically, then hands over. Cancelling (button, comms "Take over", or choosing Auto/Manual) returns to the human-in-the-loop Auto mode with one paused robot of each kind; the crew sizes are remembered.
- **Whole planet:** each robot sweeps a ring of overlapping sectors (6 for Miners and Gardeners at radius 2.4, 12 for Builders at 1.4) using the existing work-area logic. A stopped robot moves to the next sector; after a lap with no work it rests 900 ticks, doubling per fruitless lap up to 16×. A Miner on a planet with no mineral left, and a Gardener at both caps, simply stay stopped.
- **Builders:** they take sectors from one shared queue, level to one planet-wide height measured at hand-over, leave a sector after 15 jobs, and retire when the queue is empty. Reason: filling overshoots and flattening cuts it back, so a robot that repeats forever never converges (measured: 900–3700 jobs in 30 simulated minutes, paying electricity throughout). Autopilot therefore makes one pass; restart it for another.
- **Funds:** Gardeners and Builders wait while funds are at or below ₡−20 and resume at ₡−10 or above; Miners keep earning. This is a safeguard so a hand-over cannot bankrupt an unattended run.
- **Signals:** while antennas stand, a signal goes out every 20 s until all distant planets are visible (broadcast count `planetsAfter + maxPlanets − 1`), then stops. The manual button still works. This narrows design §9 ("a broadcast is an explicit player choice") to a choice the player makes once, at hand-over.
- **Per planet:** `autopilot` lives in the run state, so a planet left running is frozen with the rest (D-040) and arriving at another planet starts in Auto.
- **Not yet:** a person's playtest; a pass counter or per-robot sector overlay; letting Builders pass again after the terrain changes.
- **Affects:** `systems/autopilot.ts`, `systems/simulation.ts`, `systems/comms.ts`, `ui/AutopilotPanel.tsx`, `ui/ModeSwitch.tsx`, `App.tsx`, per-robot views and the world map, `spawn*` indices; AUTO-01–11.

## D-049 — The system view becomes a camera pull-back

- **Date:** 2026-10-21
- **Status:** implemented 2026-10-21 (all four phases; frame-time and LOD-rebuild measurements still open, see `tuning.md`). Implementation brief: [`system-view-brief.md`](system-view-brief.md); visual reference: [`system-view-concepts.html`](system-view-concepts.html).
- **Context:** The System overview (D-040, S4) is a modal `<dialog>` with its own Canvas and a side list. The owner found it rigid and wanted something natural, flowing and immersive. Three interactive concepts were compared (A pull back, B signal chart, C drift).
- **Decision:** Build **Concept A** as the structure, with B's arcs and C's readouts. The overview stops being a dialog: *System overview ↗* (and `O`) pulls the main camera back until every known world is visible in the same scene. The active planet is not scaled or moved; other worlds sit at `planetPosition(seed) − planetPosition(active)`.
- **Decision:** **Signal arcs:** a dashed arc from each planet to the planets its signals found; a bright pulse runs along the active planet's outgoing arcs on every broadcast.
- **Decision:** **Readouts on the planet replace the list:** a ghost shell at the original radius (how much rock is gone), green plant dots, antenna ticks with amber tips, warm resident glows and amber robot lights. Counts are capped. Text appears only as a name tag, and a one-line caption on hover or focus.
- **Decision:** **Press and hold** (900 ms) replaces *Travel →* and the confirmation dialog. The confirmation text moves into the focus caption. The camera dives into the planet under a paper-colored veil, `travelTo` runs unchanged, and the camera returns to orbit around the new planet.
- **Decision:** The crew **keeps working while pulled back**; the active planet's robots read as small amber lights. A planet known only from a signal **always stays a wireframe** at its true radius until it is visited.
- **Why:** The pull-back keeps the player inside one world, the arcs make the signal story visible, and drawing state on the planet removes the duplicate list. Persistence (D-040), frozen inactive worlds and shared funds are unchanged.
- **Supersedes:** the "overview is a dialog" and "Travel confirmation" parts of D-032 / D-040 only.
- **Open:** hold duration, whether the wheel should also pull back in Auto and Autopilot, touch input, and handling of many worlds (see the brief, §9).
- **Affects:** `ui/SystemOverview.tsx` (deleted), new `systems/systemView.ts`, `views/System*.tsx`, `ui/System*.tsx`, `ui/HoldToTravel.tsx`, `views/OrbitCamera.tsx`, `views/AtmosphereView.tsx`, `views/DistantPlanetsView.tsx`, `App.tsx`, `style.css`, `config/palette.ts`, `config/tuning.ts`; SYS-01, SYS-05–14.

## D-044 — Mineral-only extraction

- **Date:** 2026-10-21
- **Status:** accepted; implemented
- **Decision:** Mineral is the only resource. Plants and residents remain world systems, not resource categories.

## D-045 — Residents shelter by sinking into solid ground

- **Date:** 2026-10-21
- **Status:** accepted; implemented
- **Decision:** Replace D-042 cave homes with seeded surface homes. A valid home has at least 0.45 soil depth, at most 25° slope, 0.18 headroom and 0.5 spacing. A hiding resident sinks into the soil; a peeking resident remains half exposed.
- **Behaviour:** Brief local noise causes hiding and quiet restores peeking at the same home. Sustained noise selects the nearest free, quiet, valid home and follows an above-surface route. If none exists, the resident enters visible `searching`, retries six times at bounded intervals, and waits for a terrain change to reset the retry budget.
- **Simulation:** `stepResidents` runs from the shared fixed-step `stepSimulation` in Auto/Autopilot; a matching fixed-step runner keeps residents active in Manual without advancing the crew.
- **Supersedes:** D-042's cave shelter test, burrow occupancy, scored relocation and unbounded waiting behavior. Its local disturbance field remains.

## D-046 — Terrain edits safely displace sunk residents

- **Date:** 2026-10-21
- **Status:** accepted; implemented
- **Decision:** `notifyGroundChanged` reconciles affected residents against current edited density. Removing support ejects a sunk resident onto the resulting outer surface and starts `searching`. Added terrain carries a hidden resident and its home outward so it cannot remain buried under the old surface.
- **Affects:** manual terrain tools, Miner digging and Builder edits.

## D-047 — One authored native species per planet

- **Date:** 2026-10-21
- **Status:** accepted; implemented procedurally by D-059
- **Proposal:** Define one authored native species for each planet, beginning with Ares-9 and the Facet Pebble.

## D-048 — Preserve mineral positions across the resource migration

- **Date:** 2026-10-21
- **Status:** accepted; implemented and regression-tested
- **Decision:** Keep the mineral random-stream namespace exactly `${seed}:resource:mineral` and preserve its call order.

## D-050 — Builder repairs local holes before trimming bumps

- **Date:** 2026-10-21
- **Status:** accepted; implemented
- **Decision:** Compare Builder candidates with a local terrain ring, fill genuine depressions first, and only then trim isolated protrusions to their local surroundings. Natural broad slopes are not flattened to one global plane.

## D-051 — Residents prefer neighbouring homes

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated check added
- **Decision:** Keep validity, quiet and occupancy as hard relocation constraints. Rank eligible homes with a small social bonus for every occupied home within 0.9 units and a travel-distance cost, so a resident may choose a slightly farther separate home beside companions but never overlap them or accept unsafe ground.
- **Affects:** `systems/residents.ts`, resident tuning and RES-04/06.

## D-052 — Ares-9 starts with roughly twelve residents

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated check updated
- **Decision:** Raise the deterministic starting population from 3–5 to 11–13, centered around twelve. Existing home validity, spacing and bounded candidate limits remain unchanged.
- **Affects:** `config/tuning.ts`, RES-01 and resident readability/performance playtesting.

## D-053 — Residents on one planet vary visibly in size

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated check added
- **Decision:** Give every resident a deterministic body scale between 0.75× and 1.25×. Identity and seed determine the scale, so revisiting or replaying a planet preserves each individual's size.
- **Affects:** `config/tuning.ts`, `systems/residents.ts`, rendering through the existing body scale and RES-01.

## D-054 — Residents occupy burrows one at a time and leave work

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated checks added
- **Decision:** Each open seeded burrow starts with one resident inside it. Everyone else starts scattered on valid surface ground. A resident prefers a free burrow, but an occupied burrow is never shared. Calm surface residents stroll, and burrow residents slide between the pocket and the tunnel. About two seconds of local disturbance makes them leave that place; if no free burrow is quiet, they wait or walk on open ground.
- **Affects:** `systems/residents.ts`, resident state and RES-01/04.

## D-055 — Residents live mostly underground, peek out and tremble near work

- **Date:** 2026-10-21
- **Status:** accepted; implemented in rendering only; checked by screenshots, not yet in a person's playtest
- **Decision:** A calm resident is drawn lurking with only its crown above the ground. Every 6–12 seconds, on its own rhythm, it rises until its eyes clear the surface, glances left and right for about three seconds, and sinks back. A burrow resident climbs to its tunnel mouth for the same look. Disturbance above the quiet level stops the peeks and makes the body tremble, harder as it nears the retreat level. Hiding sits a little deeper but leaves the crown visible, so the trembling can be seen while work goes on nearby. The simulation states and their counts do not change; `peeking` still means calm.
- **Why:** the author wanted residents to read as burrowing animals that stay hidden most of the time, and wanted their fear of construction to be visible.
- **Affects:** `views/ResidentsView.tsx`, `config/tuning.ts` (`residents.look`), RES-03/08.

## D-056 — Signal planets differ in solid shape, size and smoothness

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated check extended, checked by screenshots
- **Decision:** A planet found by a signal is a sphere (40%), a cube (30%) or a tetrahedron (30%), chosen from its seed. Radius now ranges from 0.17 to 0.38 of the world, so the smallest planet is about a quarter the width of the largest. Only spheres have relief; a quarter of them are exactly smooth, and the cube and tetrahedron are bare geometry with no noise. The home planet stays the noisy sphere it was. Signal outlines in the system view match the solid.
- **Why:** the author wanted planets to look unlike one another at a glance — tiny, triangular, cubic, with no folds.
- **Affects:** `world/planet.ts` (`planetConfig`, `shapeDistance`), `config/tuning.ts` (`planets`), `views/SystemWorlds.tsx`, PLN-02.

## D-057 — A separate Rigger raises antennas

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated checks added
- **Decision:** Antennas leave the Gardener. The Gardener now only plants, on the flattest suitable ground. A new fourth robot, the Rigger, only raises antennas, on the highest suitable ground; it keeps the Gardener's survey, fly and work cycle, and has its own work area (default 2.0, since antennas stand far apart), controls, model (a mast with a turning dish), Autopilot count and power draw (3 kW, like the Gardener). Each stops with `no-sites` when its structure cap is reached or nothing fits, and a Builder edit wakes a waiting one. Both are built from one shared module, `systems/placer.ts`.
- **Why:** the author wanted antennas, which discover planets, to be a different job from planting, so a player can tell cultivation from signalling (D-038).
- **Affects:** `systems/placer.ts`, `gardener.ts`, `rigger.ts`, `autopilot.ts`, `comms.ts`, `workSites.ts`, `economy.ts`, the Auto and Autopilot panels, `render/models/robots.ts`, `config/tuning.ts` (`rigger`), AUT-15.

## D-058 — Donut, bitten apple and nail planets

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated check extended, checked by screenshots
- **Decision:** Signal planets can also be a donut (a torus lying flat, with a hole through the middle), an apple with a large bite and two tooth marks taken out of one side and a dimple on top, or a nail (a long shaft with a flat head and a pointed tip). Chances are now sphere 25% and the other five 15% each. Like the cube and tetrahedron they have no relief.
- **Why:** the author felt planets still looked too alike and asked for stranger silhouettes.
- **Known limits:** the game treats "up" as away from the planet's center and reads ground along rays from it, so ground a ray cannot see first is not walkable: the inside of the donut's hole, the underside of the nail's head and the nail's thin upper shaft. Burrows and mineral deposits skip directions with no rock (the hole, the shaft), so donuts and especially nails have fewer burrows and residents (a nail starts with one to four).
- **Affects:** `world/planet.ts` (`shapeDistance`, burrow guard), `world/resourceClusters.ts` (re-roll over air), `config/tuning.ts` (`planets`), `views/SystemWorlds.tsx`, PLN-02.

## D-059 — Every planet has its own native species and character

- **Date:** 2026-10-21
- **Status:** accepted; implemented; automated checks added, checked by screenshots, not yet in a person's playtest
- **Decision:** The nine bodies the author tuned in `docs/ares9-residents.html` are now the game's residents, built from a seed per individual and coloured from `palette.resident`. The home planet keeps the Facet Pebble. A signal planet gets the species whose authored native planet (`content/residents.ts`, `planetNatives`) is closest to it in size, relief and mineral abundance on 1–3 scales, plus up to 1.5 steps of seeded randomness. Cubes count as rolling and tetrahedra and nails as steep, since solids have no noise relief. Planets found by the same signal never share a species with one another or with the planet that found them. The species appears in the planet's trait line in the system view.
- **Character:** each species bends the shared rules through `tuning.residents.temperament`: walking speed, how often it strolls, how much noise makes it hide, how long it waits before coming back out, how long it endures noise before leaving, how much it seeks or avoids company, how much it prefers burrows and how many start on the surface. It also sets how often and how long it peeks, how it looks around (snap, sweep or dart), how hard it trembles and its stepping rate. In short: Moss Cap is a slow homebody that basks and loves plants; Tall Slab is stoic and slow to return; Crystal Crown is skittish; Cyclops Sentinel is a brave lookout; Hermit Shell is a shy loner that shuts a door stone; Cairn lives in crowds and slumps into a pile; Periscope keeps its body buried and raises only its eye stalk; Shard is restless and darts about. The Facet Pebble is the baseline.
- **Presentation:** a calm resident lurks with 30% of its height above ground (more for the Slab, Hermit and Periscope), always deep enough to keep its eye rims buried except the Periscope's stalk eye. A peek raises it until its eyes clear the ground; hiding shuts its eyes, performs its species' hiding gesture and shows less crown. Peek cycles always keep a second below ground. Moving residents walk on their legs; searching ones stand and look around.
- **Why:** the author wanted different planets to have different creatures, with the designs they had tuned, and each with its own personality and habits.
- **Affects:** `render/models/residents.ts` (new), `views/ResidentsView.tsx`, `systems/residents.ts` (`planetSpecies`, `temperament`), `systems/system.ts` (`planetTraits`), `content/residents.ts`, `config/tuning.ts` (`residents.look`, `speciesJitter`, `solidRelief`, `temperament`), RES-01/08/09.

## D-060 — A planet's material is its physical personality

- **Date:** 2026-10-30
- **Status:** accepted; implemented; automated checks added, checked by screenshots, not yet in a person's playtest. Sound has not been listened to. Frame rate on a low-end laptop is unmeasured.
- **Decision:** Each signal planet draws one material from a new seeded stream, `${seed}:surface`: rock, metal, plastic, fur, jelly or ice. Ares-9 stays rock. One draw changes digging, robot efficiency, resident reactions, the company's line about the planet and the look of its terrain. Six rule parameters describe a material: hardness, elasticity, brittleness, noise, conductivity and price. Species choice gains a surface affinity, so Crystal Crown's home world is ice and Moss Cap favours fur. "Glass planet" in early notes is the ice planet, so there are six materials, not seven.
- **Readings chosen:** hardness shrinks the brush so one click removes 1/hardness of the volume, and raises the manual rate by the same factor, so a click costs the same; `price` multiplies the sale price of minerals mined on that planet; conductivity multiplies exposure and how many signals one broadcast counts as.
- **Fur:** the Gardener shears a pattern chosen in its panel (stripes, rings, spiral) instead of planting, and Autopilot uses a seeded pattern. The Builder's Flatten becomes combing.
- **Why:** the author wanted planets that differ in how they play, not only in how they look, and the seeded `planetConfig` already varied everything else.
- **Details:** [surface-brief.md](surface-brief.md).
- **Affects:** `content/surfaces.ts` (new), `world/planet.ts`, `render/terrainMaterial.ts`, `render/atmosphere.ts`, `systems/economy.ts`, `systems/signal.ts`, `systems/residents.ts`, `systems/placer.ts`, `systems/builder.ts`, `systems/miner.ts`, `tools/terrainTool.ts`, SUR-01–14.

## D-061 — Surface memory is a monotonic field, not a density difference

- **Date:** 2026-10-30
- **Status:** accepted; implemented; automated checks added, checked by screenshots
- **Decision:** Terrain meshes carry a `vec3` vertex attribute `aEdit`: scar, bald and comb. Scar is the largest distance a sample has ever been from its original density, kept in a per-sample grid, so it only ever rises. Bald and comb fade as fur regrows. A vertex takes the larger of its two neighbouring samples.
- **Why:** the first sketch used current density minus initial density directly. That difference returns to zero when jelly rebounds or a pit is filled, which would erase the mark, and the author's requirement is the opposite: shape comes back, color scars stay, so memory moves from geometry to surface. This extends pillar 2.1. Measuring only the change of one edit was tried and rejected: repeated digging left unmarked walls and hard stepped rims. Interpolating instead of taking the larger value draws bands along every wall, because after a dig only the sample on the air side has changed.
- **Affects:** `world/planet.ts`, `world/voxels/marchingCubes.js`, `world/voxels/chunks.js`, `world/lodChunks.js`, `render/worldMesh.ts`, `views/PlanetView.tsx`, SUR-04/05.

## D-062 — The game is called Tiny Dent

- **Date:** 2026-10-30
- **Status:** accepted; implemented in the interface, documents and every path. The folder moved to `tiny-dent/` on 2026-11-01.
- **Decision:** The game is renamed *Tiny Dent*. The folder `terraforming-1380/` becomes `tiny-dent/`. "Contract #1380" leaves the interface, and the numbered-contractor identity leaves the active design: the player is simply the operator, and the #1379 predecessor story is retired with it. The hosted path stays `/game/`, the subtitle stays, and the default debug seed `1380` stays because it is only a seed. Dated records keep the old name: the archive, past decisions, review notes, HTML boards dated before this entry, exercise notes and the midterm submission.
- **Why:** the author chose the name; it also fits the subtitle "We're here to put a dent in the universe."
- **Supersedes:** the player-role line of design §1, and design §4.2 and §4.4 as active story. D-022's subtitle is unchanged.
- **Affects:** every path under the old folder, `deployment/`, CI workflows, `.gitignore`, `index.html`, `src/App.tsx`, `src/ui/OpeningTitle.tsx`, `src/ui/GameOver.tsx`, home page, READMEs.

## D-063 — Robots sow; plants fill the ground themselves

- **Date:** 2026-11-01
- **Status:** accepted; implemented; automated checks added, checked by screenshots, not yet in a person's playtest. Frame rate on a low-end laptop is unmeasured.
- **Decision:** The Gardener sets plants at least 0.6 apart (`structures.sowSpacing`) and a plant's own seeds may land as close as 0.2 (`plantSpacing`, was 0.25). The planet cap rises from 60 to 400. Seed reach now starts at `plantSpacing`, so seeds can fill gaps. A Gardener out of room among its own plants reports the area as sown and can be moved on; it no longer waits for ground.
- **Measured before the change:** on seeds 1380 and mars the 60-plant cap was full within 2 minutes, half of it set by the robot, so spreading had barely begun when it stopped. Autopilot left 61 plants on a surface of about 52 square units.
- **Measured after:** the same runs sow 11–12 plants and reach 400 at about 5 minutes, so 97% of the plants seeded themselves. See PT-007.
- **Plants no longer block other work:** plants spreading across the whole planet would have shut out every robot that keeps clear of them. A new antenna now clears plants within `mixedClearance`, and plants still keep that distance from a standing antenna. The Builder protects antennas only; plants on ground it cuts or fills are removed as for any terrain edit and grow back. Without this the Builder took 0 jobs on an overgrown planet and reported the area as level.
- **Biosphere:** `ecology.plantValue` falls from 0.6 to 0.09 so a full planet scores what it did before. A planet of radius about 1.05 holds about 280 plants and reaches about 85.
- **Rendering:** a mature plant goes from about 9 000 triangles to 1 578 (fewer faces on stems, tips and lichen, 30 lichen discs instead of 40), so 400 plants cost about 630 000 triangles against 540 000 for the old 60. `StructuresView` rewrites instance matrices only when a plant is added, removed or changes stage, instead of every tick.
- **Bug found on the way:** every plant part sank 0.01 into the ground, but lichen was only 0.003–0.009 thick, so most of it never showed and planets looked sparser than they were. Lichen now sits 0.01 above its anchor and is thicker.
- **Why:** the author wanted more plants on a planet, grown by the plants themselves after a robot starts them.
- **Supersedes:** in D-026, "any plant or antenna" in the Builder's protected ground becomes antennas only. The rest of D-026 stands.
- **Affects:** `config/tuning.ts`, `systems/structures.ts`, `systems/placer.ts`, `systems/builder.ts`, `systems/comms.ts`, `render/models/surfaceModels.ts`, `views/StructuresView.tsx`, `ui/PlacerPanel.tsx`, `ui/AutopilotPanel.tsx`, AUT-15/16/17.

## D-064 — The Quiet Drifter walks the surface

- **Date:** 2026-11-04
- **Status:** accepted; implemented; automated checks added (`tests/drifter.test.ts`), checked by screenshots in the board and in the game, not yet in a person's playtest
- **Decision:** The player's traveller is the Quiet Drifter from the turnaround sheet `docs/reference/drifter-turnaround.png`: an ivory suit and domed helmet, an opaque charcoal face inset with two small eyes, ochre cuffs, warm gray boots, a single-cylinder backpack and a five-petal rose brooch. It is built procedurally in `render/models/drifter.ts`, 4.0 heads tall, from rigid parts parented at the sheet's pivots (ball shoulders, hips and neck; hinge elbows, wrists, knees and ankles; a sprung backpack). Its colors are new `palette.drifter` tokens taken from the sheet.
- **Clips:** idle, walk, look around, wave, kneel, sit and watch, drift. A "touch the rose" gesture was tried and removed on 2026-11-04: the author did not like it. Each is a pure function of time that loops on its own length, so the same code drives the game, the board and the baked GLB. A small mixer cross-fades between clips, drives the walk's phase from distance travelled and its stride from speed, blinks on its own clock and lets the backpack lag behind the body. Kneel and sit were solved numerically so soles, knee and seat meet the ground; the tests hold them there.
- **In the game:** surface exploration now opens in third person. The camera follows from behind, the Drifter turns to face where it walks, idles, looks around after `lookAfter` seconds still and sits to watch the sky after `sitAfter`. Keys 1–3 wave, kneel and sit; a gesture holds until the next step and a wave ends by itself. V, or the HUD button, switches to the original first-person view, whose eye height is unchanged: the Drifter is scaled so its eyes sit at `eyeHeight`.
- **Walk (revised 2026-11-04):** the first walk floated: a fixed bob unrelated to the feet, the pelvis turning the wrong way and the boots sliding, at about 3.4 steps a second. The author found it unnatural. The walk now goes heel to toe (toe up at heel strike, flat while standing, heel up to push off, knee bent most early in the swing). The hips ride exactly as high as the longer leg reaches, so the planted boot stays on the ground and the body dips at each footfall by itself. The pelvis turns with the leading leg and drops on the swinging side; the chest and arms turn against it; the head stays level. The walk's phase advances by the ground covered divided by the stride the pose actually makes (`walkStride`), so boots no longer slide. Surface walking slows from 0.32 to 0.17 world units per second (`tuning.drifter.walkSpeed`, about three steps a second); Shift hurries at the old 0.32 (`hurrySpeed`). The speeds apply in both views.
- **Rendering:** the surface camera sits inside the atmosphere's transparent halo, which veiled the Drifter. Its meshes are drawn after the halo (render order 5); they are still depth-tested against the terrain.
- **Why:** the author asked for the game's protagonist as a 3D model with animation, from their turnaround sheet. Third person shows it; first person stays for those who prefer it.
- **Known limits:** the head turns inside the collar, so clips keep its nod within ±0.2 rad and bend the spine instead. Feet are not placed on uneven ground; on a slope one boot can float or sink a little. The model has no level of detail; it is only drawn on the surface.
- **Supersedes:** D-029's first-person surface view as the default. D-062's "the player is simply the operator" stands for orbit; on the ground the operator is the Drifter.
- **Affects:** `render/models/drifter.ts` (new), `systems/drifter.ts` (new), `views/SurfaceCamera.tsx`, `App.tsx`, `config/palette.ts`, `config/tuning.ts` (`drifter`), `docs/drifter/` (board and GLB), `scripts/build-drifter-board.mjs`, `scripts/export-drifter-glb.ts`.

## D-065 — Tiny Dent grows into a multi-planet ecosystem

- **Date:** 2026-11-04
- **Status:** accepted as the plan. Each phase below carries its own status in D-066–D-071; none is "done" because it is written down here.
- **Context:** Planets already keep their own terrain, robots, plants and residents (D-040), have a material each (D-060) and a native species each (D-059). They do not yet exchange anything. The brief [Tiny_Dent_Gameplay_Update_Spec.md](Tiny_Dent_Gameplay_Update_Spec.md) asks for one loop: excavate a native material → ship it → move creatures → let them judge a habitat → make colonies → let repeated movement draw roads.
- **Decision:** Build it as six vertical slices, in this order, each leaving tests and build green:
  1. **Material economy** (D-066): per-planet inventories filled by excavation.
  2. **Interplanetary trains** (D-067): a graph of explicit rail routes carrying cargo and passengers.
  3. **Passports and migration** (D-068): unique creatures with a home, preferences, history and their own settle/return choices; several species on one planet.
  4. **Habitat construction** (D-069): the Builder lays local material patches from shipped stock.
  5. **Emergent roads** (D-070): traffic heat → desire paths → Builder roads; roads change travel cost and react to terrain edits.
  6. **Ecology expansion** (D-071): more materials and species; the Water planet as its own scoped slice.
- **Principles carried by every phase:** the player shapes environments and logistics but never commands a creature to be happy; no universal best outcome; stable seeds and creature IDs; exactly-once transfers of cargo and passengers; no material created or destroyed by an accounting bug; inactive planets stay frozen (D-040); local invalidation and bounded searches instead of whole-graph rebuilds; simulation logic stays free of Three.js and React.
- **Species roles (naming decision):** the brief names a *Rubber Duck* for Plastic and a *Drillhead* for Metal. Neither exists in the game, and the brief itself says to map and extend existing residents rather than delete their identity. For the playable slice the roles are filled by the species whose authored home material already matches: **Cairn** (gregarious, crowd-living; plastic favours it, `natives.cairn`) for the Plastic role and **Cyclops Sentinel** (brave lookout; metal favours it, `natives.sentinel`) for the Metal role. Their names, bodies and temperaments do not change. A new Duck or Drillhead body is Phase 6 work and would need its own decision.
- **Why:** The two existing species already carry the traits the brief asks for (social plastic dweller, mechanical-tolerant metal dweller), so no new 3D bodies are needed to prove the loop. Slices are ordered so each one is testable before the next depends on it.
- **Out of scope until decided:** browser-reload saves (PLN-06), orbital physics, a global social graph, a multi-material voxel field.
- **Affects:** design §6.1 and §7.8, procedural-system §6a, spec §3.3 and §4.22–4.27, roadmap E1–E6, tuning.

## D-066 — Each planet owns a physical inventory of its native material

- **Date:** 2026-11-04
- **Status:** accepted; implemented 2026-11-04; automated checks in `tests/inventory.test.ts` (MAT-T1–T4), existing Builder, Miner and signal tests updated from `soil` to `inventory` and pass. The panels were type-checked, not yet looked at in a browser.
- **Decision:**
  - A **material** is data (`content/materials.ts`): id, name, colour. Each surface profile names the one material its excavation yields: Rock → soil, Metal → scrap metal, Plastic → plastic chips, Fur → fibre, Jelly → gel, Ice → ice.
  - Every planet has `inventory: Record<MaterialId, number>` in its run state, so it is saved and restored with the planet. Quantities are whole numbers.
  - **Unit and yield:** one unit is one density sample removed by a robot (`tuning.materials.unitPerSample = 1`). Today's `soil` count was already in samples, so rock planets keep their balance exactly.
  - **Conservation:** a Miner's dig deposits what it removed. The Builder's fill withdraws what it adds; its flatten returns what it cuts. `withdraw` is all or nothing. The Builder's edit happens before its stock is settled, so `settle` clamps at zero and reports the shortfall; before a job the Builder still checks `fillCost` as in D-026, so rock planets play as before. Nothing else changes stock. The player's manual dig and add tools stay paid in credits and neither produce nor spend stock; this is the one deliberate gap and is noted so Phase 4 does not rely on it.
  - **Ore stays separate.** Minerals found in resource clusters are *saleable ore* (`economy.mineralStock`), not construction material. They are still sold on delivery. The sale is behind `tuning.materials.autoSellOre` (true = shipped behaviour) so ore can later be held for trade.
  - The old `soil` field is removed from the run state and replaced by `inventory`; tests that set `soil` now set the native material. A planet's overview line adds its stock.
- **Why:** shipping (D-067) needs a stock that belongs to one planet and can be counted exactly. Reusing the sample unit avoids retuning the Builder, and keeping ore apart from construction material is what the brief asks.
- **Supersedes:** the `soil` field of D-026 (the rule it carried stands, now per material).
- **Affects:** `content/materials.ts` (new), `content/surfaces.ts`, `systems/inventory.ts` (new), `state/runState.ts`, `systems/miner.ts`, `systems/builder.ts`, `systems/comms.ts`, `systems/system.ts`, `ui/SitePanel.tsx`, `ui/BuilderPanel.tsx`, `config/tuning.ts`, MAT-01–08.

## D-067 — Space trains run on explicit routes, on a run-level clock

- **Date:** 2026-11-04
- **Status:** accepted; cargo built 2026-11-04 (E2); automated checks in `tests/logistics.test.ts`; the system-overview panel and rail line were checked by screenshot, not a long playtest. Passengers were added in D-068.
- **Decision:** Planets are graph nodes. Discovery arcs (`systemArcs`) say who found whom and are *not* routes. A **route** is a separate buildable edge: id, two planet seeds, cost, capacity, travel ticks, status (`planned | open | closed`). Each end needs a **Spaceport**. Logistics state lives at registry level, not in a planet's run state, because a train belongs to no planet: `routes`, `shipments`, a global `logisticsTick`. The clock advances with the active planet's simulation; frozen planets are not stepped (D-040). A **shipment** is a manifest of cargo lines and creature IDs. Departure withdraws the cargo from the origin inventory and the passengers from its population in one step; arrival deposits at the destination once. Cancel, a closed route or an invalid target refunds to the origin. Credits stay shared. Travel time is a count of logistics ticks, so the result is deterministic.
- **As built:**
  - `graph/graphCore.ts` is a small Dijkstra with a tie rule (smaller edge id), so a shipment may cross several routes. Its time is the sum of the legs and its capacity the smallest leg.
  - A **spaceport** is `spaceport: boolean` in a planet's run state, built once for `logistics.spaceportCost`. A route joins the active planet to another *visited* planet with a spaceport, and costs `routeBase + routePerUnit × distance`. Status is `open | closed`; the brief's `planned` was dropped because building is immediate.
  - Shipping starts from the active planet only. Cargo and fee leave together or not at all; a refusal changes nothing and says why. The fee is `feePerUnit` per unit and is refunded with the cargo on cancel or close.
  - The logistics clock is advanced by `stepSimulation`, so it runs only while a planet is being played and stops when there are no routes. Switching planets does not run it. A delivery to a frozen planet patches its saved state (`PlanetRegistry.patchSnapshot`).
  - A shipment leaves `transit` once, as `delivered` or `returned`. Closing a route returns every shipment on it at once (no return trip is simulated). If a destination cannot be found the cargo goes home.
  - Rail spending comes out of shared credits and is not itemised in the account yet.
  - The overview draws open routes as solid amber lines and each train as a small marker; the panel on the right builds spaceports and routes, ships a lot of `logistics.lot` units, cancels, and toggles *Rail routes* and *Cargo flow*.
- **Why:** keeps transport out of the frozen-world rule and makes "exactly once" a property of a single hand-over function that can be tested.
- **Affects:** `graph/` (new), `systems/logistics.ts` (new), `state/planets.ts`, `views/SystemArcs.tsx`, LOG-01–10.

## D-068 — Creatures are individuals with passports

- **Date:** 2026-11-04
- **Status:** accepted; implemented 2026-11-04 (E3); automated checks in `tests/migration.test.ts`; the train panel was checked by screenshot (a visitor arriving as "Looking around"); a long playtest of settling and homesickness has not been done and every number is a first guess.
- **Decision:** A resident gains a globally unique `creatureId`, `speciesId`, `originPlanetId`, seeded preference offsets, a `passport` (an append-only list of travel and settlement events), `comfort`, `belonging` and a life state `native | traveling | exploring | settling | established | homesick | returning`. The passport is a view of this history, not a second source of truth. A creature in a train exists only in the shipment manifest. Habitat is scored from local material, terrain stability, disturbance and same-species neighbours; hard needs are constraints, not scores. A trial period, a cooldown and a margin before changing mind (hysteresis) stop oscillation. A creature that finds nothing suitable asks for a material or books a return; the player supplies or lets it go. Existing sunk-home behaviour (D-045–D-054) is kept for the in-place part of life.
- **As built:**
  - `Resident` has `creatureId` (`<planet seed>#resident-N`, never changes), `species`, `origin`, `life`, `comfort`, `belonging`, a seeded `bias` (±0.05), `arrivedTick`, `lifeTick`, `request` and `passport` (`born | departed | arrived | settling | established | homesick | returned`, each with the planet and that planet's habitat tick). `id` stays the local key; a visitor takes its `creatureId` as `id` on arrival so keys never clash.
  - **Species belongs to the creature.** `temperamentOf(species)` replaces the per-planet temperament inside the resident step, and `ResidentsView` chooses a body per resident, so one planet can show several species.
  - **Passengers** ride in the shipment as whole `Resident` records (a creature in a train is on no planet). `ship(store, to, cargo, passengerIds, { free })` removes them from the planet at departure; arrival or return lands them at a seeded ground point where they search for a home. A seat costs `migration.seatFee`; a homesick creature's own trip home is free.
  - **Comfort** = `0.7·fit + 0.1·stable + 0.1·quiet + 0.1·company + bias` (0..1). Fit is 1 on the species' home surface and `foreignFit` (0.2) elsewhere; a species' home surface is the one whose profile favours it most (Cairn → plastic, Sentinel → metal, Moss Cap → fur, Periscope → jelly, Crystal Crown → ice; Facet, Slab, Hermit, Shard → rock). No home scores 0. `surfaceUnder` is the single place Phase 4 will let a patch override the surface.
  - **Belonging** integrates `rate·(comfort − 0.5)` every 15 habitat ticks. After a 900-tick trial: ≥ 0.85 → established, ≤ 0.15 → homesick. Leaving "established" needs belonging below 0.5, leaving "homesick" needs 0.4, and a change waits 300 ticks. A homeless visitor has a 300-tick grace, then its comfort is 0.
  - **Homesick** creatures on foreign ground set `request` to the material of their home surface (shown in the card and the panel). After 1800 ticks homesick they become `returning` and board a free train home each check until one exists; if belonging recovers they stay.
  - **Natives** only keep their comfort up to date and never leave on their own. A native that goes abroad and comes back is `native` again.
  - **Colonies** are derived, not stored: same-species residents whose homes are within 1.2 of each other, linked in chains, two or more.
  - Timing uses `habitat.tick`, which advances in Manual and Auto alike. `ResidentRunner` now also calls `stepMigration` and `stepLogistics`, because Manual mode never ran `stepSimulation`: before this, trains would have stood still unless Autopilot or Auto was on.
  - **Visitor routing fix.** `routeTo` rejected every surface home whose sunk pose is solid, so a visitor could never reach one. A visitor's walk now checks the surface point instead (`visitor` flag, natives unchanged).
- **Pre-existing, not changed:** in a calm run of 4 000 ticks on seeds `1380` and `mars`, no native ever walks (0 moving ticks). The same rule probably blocks native strolls to surface homes. Left as it is because enabling it would change how every planet looks and was not asked for.
- **Revised 2026-11-04 (D-073 work):** once visitors could route over open ground, a content visitor wandered off its patch at random. A visitor whose comfort is at or above `keepAbove` now stays put, and one that is not goes to the best-scoring place it knows rather than a random one. Natives are unchanged.
- **Not yet:** a patch lets a visitor settle on foreign ground (E4); creature card extras on the surface only show for visitors, natives' cards are unchanged.
- **Why:** identity has to survive transfers and planet switches without ever duplicating a creature.
- **Affects:** `state/runState.ts` (`Resident`), `systems/migration.ts` (new; colonies live here), `systems/creatures.ts` (new), `systems/logistics.ts`, `systems/residents.ts`, `views/ResidentsView.tsx`, `systems/fieldVisit.ts`, `ui/LogisticsPanel.tsx`, `config/tuning.ts` (`migration`), MIG-01–10.

## D-069 — Builders lay local material patches from shipped stock

- **Date:** 2026-11-04
- **Status:** accepted; implemented 2026-11-04 (E4) except the Habitat Suitability layer; automated checks in `tests/patches.test.ts`; the terrain-shader blend was checked by screenshot on hand-placed patches (rock and metal planets), not yet watched being laid by a Builder in a real session.
- **Decision:** A **patch** is a persistent record `{ id, centre, radius, material }` per planet, not a second voxel field. The base surface and its physics do not change; a patch changes only how nearby habitat is scored and how the ground looks. A Builder job reserves stock, travels, and consumes it only when the patch is verified built (or by an explicitly tested partial-progress rule). Imported soil alone never makes an island in open water. Patches are checked again after terrain edits.
- **As built:**
  - `RunState.patches: Patch[]` (`{ id, centre, radius 0.55, material }`), per planet, saved with it. `surfaceUnder` (now in `systems/habitat.ts`) returns the newest patch's surface over a point, else the planet's own; a point under a patch (a burrow) counts as on it. A material stands for the surface that yields it (plastic chips → plastic, scrap → metal, soil → rock …).
  - **Demand-driven job.** The Builder gains a third job, `patch`, taken before fill and flatten: a visitor whose `request` names a material, whose home is inside the Builder's area, with no patch of that material already over it, and with at least `patches.cost` (24) units in stock. The player aims it by placing the Builder; there is no separate "lay a patch here" click. Up to 12 patches a planet.
  - **Payment.** There is no earlier reservation. The stock is taken, all or nothing, only at the end of the job after the ground is checked again; a job whose stock was spent meanwhile, or whose ground moved more than 0.12, costs nothing and lays nothing. A patch edits no terrain and makes no noise (so the creature is not scared off it). If stock is short the Builder stops with `no-material` and comms says so; a shipment arriving wakes it, and so does a visitor starting to ask.
  - **Effect.** Comfort for that species uses the patch's surface (Cairn on bare metal 0.34 → about 0.9 on plastic; a Sentinel prefers bare metal). A visitor choosing a home now leans toward ground that suits its species (`migration.fitPull` 1), so it moves onto a patch instead of away from it; natives are unaffected.
  - **Terrain edits.** After any edit within a patch's reach the patch is removed if its ground has moved by more than 0.12; its material is not refunded.
  - **Drawing (revised 2026-11-04).** The first version laid a thin coloured skin over the ground. It read as flat stickers that hid the contour lines, so the author asked for it to melt into the terrain material. A patch is now painted by the terrain shader itself (`render/terrainMaterial.ts`, `setTerrainPatches`): up to 12 patches reach the shader as uniforms (centre, radius, the tone of the surface its material stands for, and that surface's roughness and metalness). Inside a patch the base colour, roughness and metalness blend toward the patch's surface with a soft, grain-roughened edge, and the contour lines and grain stay on top. Plastic on metal therefore turns glossy and non-metallic. Only the active planet's terrain reads the patch uniforms; other worlds in the system view (`opaque`) have no patch code and stay plain. A patch cannot change the material class (no clear coat on a rock planet) or the fur shells' look.
  - **Not built:** the *Habitat Suitability* overlay (PAT-07); soil-on-water rules wait for the Water slice (PAT-05); patches are not drawn on other worlds in the system overview.
- **Why:** it lets imported plastic make a warm place on metal without a multi-material voxel renderer.
- **Affects:** `systems/builder.ts`, `systems/patches.ts` (new), `systems/habitat.ts` (new), `systems/residents.ts`, `systems/migration.ts`, `systems/logistics.ts`, `systems/workSites.ts`, `views/PatchesView.tsx` (new, feeds the shader), `render/terrainMaterial.ts`, `content/surfaces.ts` (`surfaceOfMaterial`), `config/tuning.ts` (`patches`), PAT-01–08.

## D-070 — Movement makes roads

- **Date:** 2026-11-04
- **Status:** accepted; implemented 2026-11-04 (E5); automated checks in `tests/roads.test.ts`, including the whole target loop; the layers and the edge card were checked by screenshot on a live run (walkers, heat, six hand-paved edges). A Builder paving a road in a live session, and a cut across a road in the browser, were not watched. All numbers are first guesses.
- **Decision:** A sampled navigation graph per planet (nodes on the surface, edges with distance, slope, hazard and cost) is separate from the drawn path. Pathfinding (A* with a bounded budget) returns routes; every trip adds **heat** to the edges it uses; heat decays slowly. Above a first threshold an edge shows as a faint **desire path**; above a second the Builder may upgrade it to a **road**, consuming stock, and a road lowers the cost of its edge. A terrain edit invalidates only the edges it touches and triggers bounded rerouting; a road across a cut is marked blocked. Hovering and underground agents and swimmers have their own traversability and are not forced onto roads.
- **As built:**
  - **Graph** (`graph/surfaceGraph.ts`, pure): nodes on a fixed spiral of directions, one every 0.32 world units, 60 to 900 by planet size, each joined to its 6 nearest. A node's height is the outermost solid sample on its direction (so it inherits the voxel quantization, about 0.05); an edge has length, rise over run and `passable` (both ends have ground and the slope is at most 1.1; steeper is a cliff). The graph is derived from terrain and is never stored; it is built once per world, the first time something needs it, and only refreshed locally afterwards.
  - **Search:** A* with a binary heap, ties to the smaller node index, a 2 500-node budget, and a straight-line estimate scaled by the cheapest road factor so it stays admissible (tested against an exhaustive search). Edge price = length × (1 + 1.5 × slope + 2 × disturbance), times the road factor on a road; blocked is infinite.
  - **Demand.** Walkers go between *services*: the spaceport (a seeded node), colonies (derived, D-068), mines (a Miner's work area while it works) and construction sites (patches). With a spaceport everything goes to and from it; without one, colonies visit mines and sites. A new errand starts every 90 ticks, at most 6 at once, rotating through the pairs and alternating direction. Hovering robots, underground residents and (later) swimmers never leave heat (`leavesHeat`).
  - **Heat.** Each crossing adds 1 (cap 60) to the edge; every 30 ticks heat is multiplied by 0.9942 (a half-life of about two minutes of play) and dropped below 0.05. Edges at heat 3 show as **desire paths**; at 8 a Builder may pave one. Trips, heat, crossings and roads are saved with the planet (`RunState.nav`).
  - **Roads.** The Builder's fourth job, `road`, after patches and before fill and flatten: the most walked passable edge in its area that is not a road, if the stock holds 12 units of the planet's native material. Material is taken all or nothing at the end, after checking the edge is still passable and still at least half-way to the road threshold; a short stock stops the Builder with `no-material`. A road multiplies its edge's price by a factor per planet material (rock 0.5, metal 0.45, plastic 0.5, fur 0.6, jelly 0.7, ice 0.65: ice melts and jelly shifts, so they help less; this is the only material-specific road rule built). A Builder wakes when an edge in its area first reaches the road threshold. A road edits no terrain.
  - **Terrain edits.** `notifyGroundChanged` re-reads only nodes within the edit's reach plus 1.5 spacings and re-measures their edges. A walker whose way ahead is now blocked turns around and searches again from where it stands (or is dropped if there is no way), and the turn is written to a six-entry log. A road across a cut stays on the books, is drawn as blocked and costs infinity, and works again when the ground is rebuilt.
  - **Manual mode.** Traffic runs from `ResidentRunner` as well as `stepSimulation`, like trains and visitors.
  - **Drawing and layers.** `views/RoadsView.tsx` draws flat strips on the ground (paths faint, roads dark, blocked rust, the chosen edge amber), heat as coloured lines and nodes as points, each a toggleable layer, rebuilt at most twice a second and only when the set changes. A closed-by-default *Roads & paths* panel (`ui/TrafficPanel.tsx`) has the five layer switches and lists the busiest edges; choosing one opens a card with its crossings, heat against both thresholds, price against plain price, whether it is blocked and how many walkers turned back.
  - **Not built:** picking an edge by clicking it in the scene (the card is opened from the list); walkers are not drawn as figures; residents' real strolls and relocations do not add heat (natives never walk in this build, see D-068); planets other than the active one show no roads in the system overview; swimmers and burrowers have no graph of their own yet.
- **Why:** roads become the visible record of what the colony actually does, which is what the project is about.
- **Affects:** `graph/surfaceGraph.ts`, `systems/traffic.ts` (new), `systems/builder.ts`, `systems/workSites.ts`, `systems/simulation.ts`, `views/ResidentsView.tsx`, `views/RoadsView.tsx` (new), `ui/TrafficPanel.tsx` (new), `state/navLayers.ts` (new), `state/runState.ts`, `config/tuning.ts` (`traffic`, `roads`), `config/palette.ts`, RDS-01–10.

## D-071 — Ecology grows by data; Water is its own slice

- **Date:** 2026-11-04
- **Status:** accepted; the land half (species as data) implemented 2026-11-04; the Water half was split out as D-073 and removed by D-115.
- **Decision:** Fur, Jelly, Ice and Rock get species roles and material rules as *profiles*, not new code paths. Water is separate: it needs a continuous volume, swimmers with 3D navigation, a depth requirement and a stable platform for anything built on land. It is not a painted solid sphere and it is not started before the five land slices have been played.
- **As built (land half):** `content/species.ts` is a table with one row per species: its home surface, its fit on other surfaces (`kin`), five comfort weights that sum to 1 (material fit, stable home, quiet, company, plants), a solitary flag and a line for the card. `systems/migration.ts` reads only this table (no species is named in it), `homeSurface` and `wantedMaterial` derive from it, and a test adds a species at run time to show no code changes. The nine species keep their D-059 characters and their D-060 home surfaces; what is new is how each judges *other* ground: Moss Cap likes plants (the plants weight) and takes soil (rock 0.5), Crystal Crown weighs quiet 0.25 and loses about six times more comfort to noise than a Sentinel (quiet 0.05), a Hermit Shell scores higher alone (solitary), Slab weighs a stable home, a Cairn keeps the shared defaults. Every surface has a native species (fur → Moss Cap, jelly → Periscope, ice → Crystal Crown, rock → Facet, Slab, Hermit, Shard) and a visitor on foreign ground asks for its home surface's material (fibre, gel, ice, soil). A visitor's card gains a "Likes:" line. The earlier global weights in `tuning.migration` were removed.
- **Not built:** per-material rules beyond species (for example plastic ground refusing plants), which need a decision on how a patch interacts with planting.
- **Affects:** `content/species.ts` (new), `systems/habitat.ts`, `systems/migration.ts`, `config/tuning.ts`, ECO-01/02.

## D-072 — Duck and Drillhead get new bodies, later

- **Date:** 2026-11-04
- **Status:** accepted; not started
- **Context:** D-065 filled the brief's Rubber Duck and Drillhead roles with Cairn and Cyclops Sentinel so the loop could be built without new models.
- **Decision:** The author wants new bodies for both. They come after the migration slice (Phase 3) works with the existing species, as a replacement of the body only: the role, habitat rules and temperaments stay as data in `content/residents.ts` and `config/tuning.ts`. Whether a Duck and a Drillhead *replace* Cairn and Sentinel on plastic and metal planets or exist beside them is open and needs an answer before the models are built.
- **Why:** the loop should be proved before spending time on bodies, and bodies are an art decision for the author.
- **Supersedes:** the last paragraph of D-065's "Species roles", in the part that says a new body is Phase 6 work. D-065 otherwise stands.
- **Affects:** `render/models/residents.ts`, `content/residents.ts`, `tests/visual.test.ts`.
## D-073 — The Water planet is a condition with a real volume

- **Date:** 2026-11-04
- **Status:** superseded by D-115 (removed 2026-11-30). Was implemented 2026-11-04 after the brief was written; the brief is kept in [archive/water-brief.md](archive/water-brief.md).
- **Context:** D-071 required the Water slice to be scoped on its own, with real volumetric swimming, an aquatic habitat and an imported-platform rule, and not to be "a painted solid sphere". The engine's terrain is a single solid density field with a base material per planet; there is no volume field for water.
- **Decision:**
  - Water is **not a seventh surface**. A Water planet keeps one of the six materials as its seabed, so every land system keeps working unchanged, and adds a **water radius**: a sphere that covers the whole core. "In water" is the real test *inside the water radius and not inside solid*; depth is the distance below that sphere. Digging the seabed deepens the water and building it shallows it.
  - Which planets: a sphere-shaped signal planet whose own draw (`${seed}:water`, below 0.4) says so; never the home planet. This makes about one in ten signal planets an ocean, **which changes the character of existing seeds** and is accepted. The core radius of those planets is capped at 0.30 so the water fits inside the voxel world; no other seeded value moves.
  - **One aquatic species,** Glassfin, as a row of species data (D-071) with a depth need, plus a procedural body. It moves in 3 D around a territory point and reacts to noise with the existing disturbance model.
  - **Hard needs are vetoes at the boat:** a Glassfin cannot be shipped to dry land, and a land species cannot be shipped to a Water planet that has no anchored platform. Underwater ground is never a land creature's home.
  - **Soil alone cannot make an island.** Terrain added on a Water planet is a *mound*; an unanchored mound is returned to the original seabed after 2 400 ticks (a new `PlanetWorld.washAway` restores only samples above the original shape). A Builder anchors a mound with a **platform** (30 structural material, scrap or plastic, and 12 soil, taken together after a re-check). Plants, antennas and the ground graph's nodes exist only on dry, anchored ground.
  - **Left out:** waves, currents, buoyancy, ships, fishing, oxygen and death, lakes on land planets, freezing, a second aquatic species, water in the system overview.
- **As built, and where it differs from the brief:**
  - **Draw and size.** 11.6% of signal planets in a 1 000-planet scan are oceans. `PlanetConfig` gained `water` (0 or the water radius) and `visibleRadius(seed)` returns the larger of the core and the water, which the system view's layout, labels, hold-to-travel and camera now use. The home planet and the pinned seeds are unchanged (`1380/signal-1` is an ocean but its core was already under the cap).
  - **Which seeds changed.** Any scan of planets by surface now meets oceans; tests that scan for a planet exclude them (`water === 0`). A sphere signal planet that was an ordinary world before this change may now be an ocean.
  - **Water.** `systems/water.ts`: `isWater`, `depthAt`, `columnAt`. `WaterView` draws a translucent sphere (a flat translucent ball in the system overview); it takes no clicks. No wave, current or refraction.
  - **Swimmers.** Glassfin is a row in `content/species.ts` with `aquatic: { minDepth 0.35, best [0.5, 1.4] }`, a body in `render/models/residents.ts`, and a temperament row. `stepSwimmer` drifts around a territory point in a slow loop that also moves in depth, dives under noise, and takes a new territory (away from noise and other swimmers) when the noise lasts or the water over it is under 0.35. It never enters solid or the surface band (checked every 25 ticks over 1 500 ticks). Natives of a Water planet are all Glassfin; `planetSpecies` returns it before any land logic and `planetNatives` does not list it. `siteScore` fits a swimmer by depth (`waterFit`), and a swimmer never asks for a material.
  - **Vetoes.** `ship` refuses a swimmer to a dry planet and a land creature to an ocean with no anchored platform, with the reason; nothing changes. `isValidHome` rejects any home under the water for land creatures.
  - **Mounds and platforms.** Every terrain addition on an ocean (the Add tool or a Builder fill) records a mound (`RunState.mounds`). `PlanetWorld.washAway` restores every sample that building made more solid than it began, and never touches dug ground. Unanchored mounds go after 2 400 ticks, creating and refunding nothing. A platform is a patch with `anchor: true`, made by the Builder's new `platform` job: 30 plastic or scrap and 12 soil, both or neither, checked again at the end. Plants and antennas pass `standsDry` only on ground above the water inside an anchored platform. Ground-graph nodes are valid only above the water, and swimmer colonies send no walkers.
  - **Decision not in the brief:** the Builder trims and fills nothing on an ocean (`survey` returns nothing), because levelling the seabed would only create mounds that wash away, and an unanchored mound is protected from it.
  - **Not built:** the overview shows no swimmers or mounds; swimmers are not drawn on the surface view; a land creature on an ocean has not been watched settling on a platform island in play (the tests cover the refusal and the arrival).
- **Why:** it proves the rules the brief names with the smallest change to what already works: one number per planet, one species row, one transport check, one erosion rule and one Builder job. A true volume field is not needed to make swimming, depth and platforms real, and a water voxel renderer would be a separate project.
- **Supersedes:** nothing. It is the Water half of D-071.
- **Affects:** `world/planet.ts` (`waterRadius`, `washAway`), `systems/water.ts` (new), `content/species.ts`, `content/residents.ts`, `systems/residents.ts`, `systems/logistics.ts`, `systems/builder.ts`, `systems/placer.ts`, `graph/surfaceGraph.ts`, `render/models/residents.ts`, `views/`, WAT-01–15.

## D-074 — Layered space behind the planet, and finer distant worlds

- **Date:** 2026-11-04
- **Status:** accepted; implemented 2026-11-04, then recoloured the same day from dark blue-violet space to the paper palette at the author's request; checked by screenshots in orbit, system and surface views, with reduced motion and at 800 px wide, 60 fps on the author's laptop GPU; not yet played for long.
- **Context:** the page behind the 3D canvas was warm paper with grey dust motes. The author wanted the planet to sit in a space that feels like space, with finer other planets, and a rich, deep sky behind the Drifter on the surface, with near and far nebulae and meteors.
- **Decision:**
  - **The backdrop is layered space in the paper palette.** Same layers, but every colour is a low-chroma warm grey, pale rose, blue-grey or sage, composited normally, so depth comes from shade and not hue; stars are warm-grey specks, meteors are graphite or rust streaks. The surface view uses a deeper shade of the same paper so the pale Drifter stands out. `ui/Starfield.tsx` paints it in 2D, back to front: base gradient, far nebula, far stars, mid nebula, mid stars, dust lanes, near wisps, near stars with glints, then meteors. The nebulae are periodic noise painted once (`ui/spaceLayers.ts`) and repeated as seamless patterns. Each layer shifts by its own share of the camera turn, so near layers cross the screen while far ones barely move.
  - **Where it shows.** Fixed behind the whole page, as the old dust field was, so rails, panels and labels are unchanged.
  - **The camera drives it.** `views/SkySync.tsx` writes the camera heading to `state/skyFrame.ts` every frame; orbiting, pulling back and walking all slide the sky.
  - **Meteors.** One every 2–6 s in orbit, about twice as often on the surface, at several depths; about one in eight is a slower, warmer fireball. Reduced motion draws one still frame and no meteors.
  - **Distant signal planets** (`render/distantPlanet.ts`) are drawn as the world they are: their own surface material's colours, the same contour lines as the home planet, smooth relief, a thin shell of air, a ring on about a third and a small moon on about half, all chosen by the planet's seed. A hovered planet's air brightens.
- **Deviates from the design:** `design.md` lists "realistic cinematic starfields" under *Avoid*, and VIS-01 describes a warm white studio. The backdrop stays in the paper palette and is stylised, painted and soft rather than photographic, so the deviation is only the layered depth, nebulae and meteors.
- **Why:** the flat dust gave no depth; parallax layers give it. A first dark version was rejected for its blue-violet colour.
- **Not done:** no decorative planets, moons or galaxies in the sky (a first version had some and the author removed them; the only other worlds shown are the ones the player has discovered); no sun or lens flare; the home planet's dust halo is unchanged (it is grey and still shows on dark); the system view's world outlines and arcs were not re-tuned for the dark ground.
- **Supersedes:** nothing in the decision log; it replaces the dust-and-haze `Starfield` that the system view brief listed as unchanged.
- **Affects:** `ui/Starfield.tsx`, `ui/spaceLayers.ts` (new), `state/skyFrame.ts` (new), `views/SkySync.tsx` (new), `render/distantPlanet.ts` (new), `views/DistantPlanetsView.tsx`, `App.tsx`, `style.css`.

## D-075 — Roads wear in by themselves, and residents follow them

- **Date:** 2026-11-04
- **Status:** accepted; implemented 2026-11-04, tests green (`tests/roads.test.ts`); not yet watched in a long session.
- **Context:** D-070 made a road something a Builder paid for with the planet's material, and the heat came only from simulated service errands. The author wanted a road to appear because many walked there, and creatures near a road to prefer it.
- **Decision:**
  - **Wear makes the road.** When an edge's heat crosses `roadAt` it becomes a road at once, with no Builder, no material and no cost. Heat still comes from the service errands, and now also from every resident on the ground that is walking to a new home: each time it moves to the next graph node it adds one crossing to that edge. Swimmers, hovering robots and burrowers leave none, as before (RDS-07).
  - **Residents prefer roads.** A resident's walk (`walkRoad` in `residents.ts`) asks `roadRoute` in `traffic.ts` for a way along the graph, priced with the road discount. It follows that way only if it uses at least one road, its start and end are within `roadReach` of the graph, and the way is at most `roadDetour` times the straight one. Otherwise it walks the straight line as before.
  - **The Builder no longer paves.** The `road` job, its stock check and `roadCandidates` are removed; `tuning.roads.cost` is gone. Roads still cut travel cost by `tuning.roads.factor` for the planet's material and are still blocked by a cut.
- **Why:** it reads as cause and effect on screen: walking makes the road, and the road changes where creatures walk. A paid job hid that loop behind a stock check.
- **Not done:** roads never fade when heat does; a resident chooses a road only when it starts a walk, not part-way; the home-to-home wander is rare, so most heat on a quiet planet still comes from errands; no look has been drawn for the road other than the existing ribbon.
- **Supersedes:** the Builder road job in D-070 (RDS-04/05).
- **Affects:** `systems/traffic.ts`, `systems/residents.ts`, `systems/builder.ts`, `config/tuning.ts`, `ui/TrafficPanel.tsx`, `tests/roads.test.ts`.

## D-076 — An optional physical command console

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** The console sketch brings the feel of operating planetary machinery to Tiny Dent.
- **Decision:** The console shares the game's existing actions and state with the web controls. The first hardware prototype focuses on mode selection and the four robot controls.
- **Why:** The game can keep one set of rules across both input methods.
- **Affects:** [interaction-spec.md](interaction-spec.md), [physical-console.md](physical-console.md), roadmap P8.

## D-077 — Four knobs switch between work-area sizes and crew counts

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** The panel has four knobs, one each for Miner, Builder, Gardener and Rigger.
- **Decision:** In Manual, each knob changes its role's work-area size. In Autopilot, each knob changes its role's target crew count. The display shows the active mode and what a turn will change.
- **Why:** The same four controls stay useful across both modes and make the mode switch visible in the readouts.
- **Affects:** [interaction-spec.md](interaction-spec.md), [physical-console.md](physical-console.md).

## D-078 — The console sketch defines the first hardware layout

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** The author sketched a single panel with the TFT at left, a vertical LED stack and mode switch to its right, four knobs along the bottom and a joystick at lower right.
- **Decision:** Use that layout with the existing ESP32-S2 Reverse TFT. Prototype an opaque gloss-black enclosure with silver metal controls. Joystick gestures, LED meanings, extra buttons and mechanical dimensions remain open.
- **Why:** The layout gives mode and status a fixed place and groups the four role controls.
- **Affects:** [physical-console.md](physical-console.md).

## D-079 — Prototype a precision-instrument System Overview

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** The live 3D overview already supports seeing worlds and traveling between them.
- **Decision:** Begin the web redesign in System Overview. Try fine orbital lines, restrained target marks and small, readable instrument-style readouts around the existing navigation.
- **Why:** One view can show whether the new visual language makes planet selection and exploration clearer.
- **Affects:** [interface-redesign.md](interface-redesign.md), roadmap P8.

## D-080 — Evaluate a dark System Overview before choosing its place

- **Date:** 2026-11-15
- **Status:** proposed
- **Context:** D-074 establishes the low-saturation paper palette. The author wants to see how a black background feels alongside the linework.
- **Decision:** If the dark pass fits the paper palette, explore it as a night state with a timed transition. If the pairing fails but the dark pass works on its own, explore it as a distinct visual direction and review its scope. If the pass looks weak overall, drop it and retain the paper palette.
- **Why:** The comparison lets the linework and the background earn their place independently.
- **Affects:** [interface-redesign.md](interface-redesign.md), roadmap P8.

## D-081 — Creature fit is part of the visual review

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** Residents communicate how a planet responds to the player's work. Linework and a darker background may change how easily they read.
- **Decision:** Include existing creatures in the visual review. Check silhouettes, contrast, identification, hover and status where those cues appear. Use the results to prioritize the creature redesign in P4.
- **Why:** The overview and the creature designs should read as part of the same world.
- **Affects:** [interface-redesign.md](interface-redesign.md), roadmap P4 and P8.

## D-082 — A world clock, and a record of who did what on the ground

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** On a surface visit the player can see plants, pits and residents but not their history. The game had no shared sense of time: each planet counts its own ticks, and the active crew stops in Manual mode.
- **Decision:** One world clock belongs to the planet registry and advances with the background runner, so it runs whatever the active crew is doing. It reads `Day N · HH:MM`, at 15 ticks a minute from 06:00 on day 1. It is shown at the top of the orbit view and in the surface HUD. Plants and antennas note who placed them (a robot, or the plant whose seed they grew from) and when, and plants note when they reached each later stage. Every dig is merged into a nearby pit up to `history.maxRadius` and keeps its diggers, its first and last cut times and its cut count. Every fill that overlaps a pit adds who filled it and when; the Builder, the operator and elastic ground healing over all count. On a surface visit, clicking the ground where nothing stands opens the pit's card; resident cards add the resident's number and satisfaction (its comfort).
- **Why:** The ground becomes a readable history of the crew's work, which suits a walk among what they left behind.
- **Affects:** `src/systems/history.ts`, `src/systems/fieldVisit.ts`, `src/ui/WorldClock.tsx`, `tuning.clock`, `tuning.history`.

## D-083 — Creatures only get anywhere on foot

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** Routes already ran over the ground, but two moves did not: a resident that lost its burrow and found nowhere to go was placed on the surface above it, and the drawn body eased in a straight line toward any goal, so gathering round the Drifter or going home afterwards cut through rock or air.
- **Decision:** A drawn creature farther than `residents.look.walk.near` from its goal walks there over the ground at up to `walk.speed`, with its feet put back on the drawn ground every frame. One called out of its burrow climbs to the mouth first, and one going home walks to its burrow mouth before going down. In the simulation, a resident that loses its burrow climbs out along its tunnel, one step a tick, and searches from the mouth; one out in the open stays where it stands. A route is also refused when the straight step between two of its points passes through rock. Creatures stepping off a train still appear at their arrival spot.
- **Why:** A creature that tunnels or flies breaks the sense that this is a real place with real ground.
- **Affects:** `src/systems/residents.ts`, `src/views/ResidentsView.tsx`, `tuning.residents.look.walk`.

## D-084 — The surface visit is third person only

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** Landing opened in first person and V switched to the follow camera behind the Drifter.
- **Decision:** Remove the first-person view, its button and the V key. Landing opens on the third-person follow camera, with the Drifter shown at once.
- **Why:** The Drifter and the residents gathering round him are the point of a visit, and the first-person view hid him.
- **Affects:** `src/views/SurfaceCamera.tsx`, `src/App.tsx`, `tuning.drifter.visit`.

## D-085 — The Builder is called the Leveler

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** The robot that fills holes and trims bumps was called the Builder, which suggests putting up structures rather than levelling ground.
- **Decision:** Everything the player reads calls it the Leveler: its panel, crew lists, comms, map labels, help, status text and field records. One table, `src/content/crew.ts`, holds the shown names. Code identifiers (`builder`, `BuilderState`, ids such as `builder-0`) and older documents keep the old name.
- **Why:** The name should say what the robot does. Renaming the code too would touch dozens of files for no change the player sees.
- **Affects:** `src/content/crew.ts` and the UI that names robots.

## D-086 — Meteors curve, start slow and speed away

- **Date:** 2026-11-15
- **Status:** accepted
- **Context:** Meteors in the sky behind the planet crossed in a straight line at a constant 440–1160 px/s and were gone in about a second, which read as too fast.
- **Decision:** A meteor follows a circular arc that bends downward by 0.35–0.8 rad over its run. Its progress is `(age / life) ^ 2.4` over a 1.8–3 s life, so it starts slowly and leaves at speed. The tail is the ground covered in the last 0.16 s, capped at the meteor's length, and is drawn in tapering segments along the curve. It fades in over the first 15% of its life and out over the last 12%. All of these are in `METEOR` in `src/ui/Starfield.tsx`.
- **Why:** A slow start and a curved fall give the eye time to catch the meteor before it is gone.
- **Affects:** `src/ui/Starfield.tsx`.

## D-087 — Each material grows its own plants, and jelly is gone

- **Date:** 2026-11-15
- **Status:** accepted; built 2026-11-15, not playtested
- **Context:** Every planet grew the same lichen patch with an L-system branch (D-027 vegetation A + D), whatever its material. [vegetation/preview.html](vegetation/preview.html) proposes three plants per material, each tied to a rule the material already has. Jelly had stopped spawning (its seeded slot was already drawn as rock) but its code, colours, sound, species home and tests remained.
- **Decision:**
  - **Five materials.** Jelly is removed: its surface profile, `palette.surface.jelly`, the terrain recipe and its ripple shader, the dig sound, the `gel` material, its road factor and `surface.ripple`. Its slot in `planets.surfaces` stays and is drawn as rock, so no other seed changes material; rock is now 28% of signal planets, not 10%. The Periscope, whose home was jelly, now lives on rock (kin fur 0.35, plastic 0.3) and asks for soil. The elastic machinery (`elasticity`, `surface.settle`, `PlanetWorld.settle` for elastic ground) is kept but no material uses it.
  - **Plants per material**, ids as in the preview: rock tree, shrub, flower (replacing lichen + branch); metal tincap, coil, spark; plastic brick, straw, cap; fur edelweiss, puff, felt; ice fern, penitente (with a snow apron draped over the drawn ground), prism. A plant's kind is drawn from the planet seed and its id (`plantKind`), so the three mix at random and never change. Names are in `content/vegetation.ts`; the field card's kicker names the plant.
  - **Growth.** Stages map to growth 0.3, 0.62 and 1. Tree, shrub, flower, spark and fern use the preview's `makeBranches`/`drawBranches`, one more fork per stage, with one geometry built per stage. The others switch shape at the preview's thresholds.
  - **Drawing.** `render/models/vegetation.ts` builds templates in the preview's units (planet radius 1), merged per palette colour and finish, every colour in `palette.vegetation.<material>`. `StructuresView` builds only the current planet's three plants (three seeded variants × three stages), writes the colours into a vertex attribute and draws one `InstancedMesh` per finish. The world size is `tuning.structures.plantScale` (1.6) × the preview's per-plant `size`. Plants sit on the interpolated ground, not on the nearest density sample, and are refitted a few per frame after the ground changes. Penitentes turn about their normal to lean toward the key light (`tuning.visual.sun`).
  - **Motion** is only a gentle sway in the vertex shader on the terrain's clock (still under reduced motion). Rigid plants (tincap, brick, felt, penitente, prism) do not sway.
  - **Cost.** The fewest faces that still read: open rods, low spheres, studs only where nothing sits on them, fern's last level forking twice instead of six times. Mature plants draw 216–2134 triangles; each material averages at most 2100, about what lichen + branch drew. On a see-through planet the plant materials are queued as transparent at full opacity, because three.js otherwise draws every opaque object again into a 4× multisampled target for the refraction pass; in a software renderer (SwiftShader) that pass made 400 ferns cost 2111 ms a frame against 115 ms with no plants. With the change, 400 plants of any ice kind measured 74–79 ms there, the same as a bare ice planet. The price: plants on the far side no longer show through the ice. The snow apron fades to clear at its rim and is 0.8 of the preview's size, because stands on a planet are closer together.
  - The Gardener's rules are unchanged: plastic stays barren and the Gardener shears fur, so in play the plastic and fur plants appear only where plants are placed some other way (none yet). D-088 changed this: the Gardener now plants on both.
- **Not built yet (follow-up work):**
  - Poke reactions (lids popping, seeds blowing away, prisms shattering and regrowing) and wind beyond the sway.
  - Rock: trees giving shy species cover, shrubs as a hedge round burrows, residents preferring flowers.
  - Metal: tincaps harvested as scrap; coil grass halving disturbance around it and growing from Miner cuts; spark trees strengthening broadcasts near antennas and raising exposure.
  - Plastic: the Leveler (Builder) assembling brick trees layer by layer from plastic, zero ecology but counted as green cover; straw reeds accumulating by themselves and yielding plastic when dug; cap blooms stacked by Cairns.
  - Fur: replanting sheared patches with edelweiss; puffs blown away by disturbance and resettling in quiet places; felt balls forming from shearing waste as a second source of fibre.
  - Ice: frost ferns growing fastest beside cracks; penitentes as obstacles the Leveler must route round; prisms breaking when robots pass or dig nearby, and Crystal Crowns moving when they do.
  - A frame-rate check on a low-end laptop (SUR-14). Measured so far, 1280×800, 400 mature plants of one kind or of all three: on the RTX 4060 laptop with the frame cap off, every material's bare frame was 1.7–4.3 ms and plants added at most 0.6 ms (penitentes and prisms included). In SwiftShader, whose frame times are coarse multiples of 16.7 ms, rock, metal, plastic and ice stayed at a bare planet's 74–85 ms, but fur went from 120–160 ms to 310–390 ms. Sheen is not the main cause (without it, 285–360 ms). Fur is the material to watch on a weak machine.
- **Why:** The material should show in what grows on it, and each plant is a hook for a rule the material already has. Jelly had already left generation; keeping its code meant maintaining a sixth look nobody could reach.
- **Affects:** `src/content/vegetation.ts`, `src/render/models/vegetation.ts`, `src/views/StructuresView.tsx`, `src/systems/structures.ts` (`plantKind`), `palette.vegetation`, `tuning.structures.plantScale`, `tuning.visual.sun`; jelly removal across `content/`, `render/terrainMaterial.ts`, `render/distantPlanet.ts`, `audio/surfaceAudio.ts` and the tests. Supersedes the vegetation half of D-027 and the jelly parts of D-060, D-061 and D-071.

## D-088 — The Gardener plants on plastic and fur

- **Date:** 2026-11-15
- **Status:** accepted; built 2026-11-15; automated checks added, checked by screenshots, not playtested
- **Context:** D-060 made plastic barren and turned the fur Gardener into a shearer, and D-087 left those rules alone, so the six plastic and fur plants never appeared in play. The clay residents planned next (`docs/creatures-clay.html`) count on them: the Cap Cairn wants cap blooms nearby and is upset when they are knocked down, and the Fluff wants edelweiss or felt bushes nearby, while still minding being sheared bare.
- **Decision:**
  - **Plastic is plantable.** Every material now has `plantable: true`. The field, the `barren` stop reason and its comms line (now "Nothing takes root in this ground.") stay, so a material can be made barren again by data alone.
  - **On fur the Gardener plants or shears.** Each planet stores `gardenerJob` (`plant` or `shear`), read only on fur. A new planet starts on `plant`. The Gardener panel on fur shows a Plant / Shear switch; the pattern choice (stripes, rings, spiral) appears only under Shear. Autopilot uses the same Gardener and so follows the switch: it plants on fur unless the player sets Shear.
  - **Switching jobs** drops the Gardener's current site and the pattern's progress: a running Gardener surveys again for the new job, a stopped one waits for Start, a paused one resumes by surveying.
  - Plants and shearing do not interact: a shear cut does not remove a plant, and a plant may be sown on shaved ground.
- **Measured in the game** (25 s of Auto, default 1.6 area, nothing else running): on plastic `s3/signal-4` the Gardener had sown 6 plants and was still working; on fur `s1/signal-1` it sowed 9 and stopped with "This area is sown"; on the same fur planet set to Shear it made 48 cuts and sowed nothing.
- **Why:** the author chose to drop D-060's plastic and fur Gardener differences so the material plants appear in play.
- **Gives up:** plastic's "grows nothing" and fur's "Gardener shears instead of planting" (surface brief rows for plastic and fur). The company line "Wool futures: shear the planet every quarter." stays; shearing is now a choice.
- **Affects:** `content/surfaces.ts` (`plantable`, `GardenerJob`), `state/runState.ts` (`gardenerJob`), `systems/placer.ts` (`isShearing`), `systems/gardener.ts` (`setGardenerJob`), `systems/comms.ts`, `ui/PlacerPanel.tsx`, `tests/surfaces.test.ts`; SUR-07, SUR-08. Supersedes the plastic and fur Gardener rules of D-060 and the last point of D-087's decision.

## D-089 — The clay residents' field guide, as data

- **Date:** 2026-11-15
- **Status:** accepted; step 1 of 6 built 2026-11-15; automated checks added
- **Context:** `docs/creatures-clay.html` is the author's final design for five material residents: pebble, nut, stack, fluff and crown, in clay, each with a persona, a story, what raises and lowers its satisfaction, its emotion actions, three variants, a palette and comfort weights. It is the only reference; the game is to copy it, not redesign it. The port is in six steps (text, clay material and shared body, the five models, actions and moods, character and satisfaction, the planet handbook), each its own commit.
- **Decision:**
  - **Species mapping**, as the guide's footer says: pebble → `facet`, nut → `sentinel`, stack → `cairn`, fluff → `moss`, crown → `crystal`. The `ResidentKind` keys stay, so saved runs, `planetNatives`, `speciesHabitat` and the tests are untouched. The names change to the guide's: Facet Pebble, Nut Sentinel, Cap Cairn, Fluff, Crystal Crown. Slab, Hermit Shell, Periscope, Shard and Glassfin are not part of this and keep their D-059 bodies.
  - **`content/residentGuide.ts`** holds, keyed by `ResidentKind`: name, home material and swatch, keywords, how it moves, what it does when a robot comes, what it wants most, persona, story, four things that raise and four that lower satisfaction, the emotion actions (id, label, what it looks like), the comfort weights with their note, the three variants with the note over them and the colour note, the palette with colour names (index 0 the default look), and `startle` and `signature`. The guide's Chinese is translated sentence for sentence, nothing shortened; a test rejects any Chinese character. The guide's "Builder" is the Leveler (D-085) and its plant names are the game's (Canopy Tree, Coil Grass, Cap Bloom, Edelweiss, Felt Bush, Penitentes, Prism Bloom). The Chinese names (石豆 and so on) are not carried over.
  - Two lines refer to the guide page itself and were reworded for the game: the Cap Cairn's colour note ("Random colour and size reshuffles them" → "each individual is shuffled anew"), and the guide's size line, kept as `sizeNote` for the handbook.
  - The comfort weights are data here only; D-090+ applies them in `content/species.ts` (step 5).
- **Why:** the handbook (step 6) and the actions (step 4) read this text and these ids; copying it first, verbatim, fixes the vocabulary before any model is built.
- **Affects:** `content/residentGuide.ts` (new), `content/residents.ts` (names), `tests/residentGuide.test.ts` (new), `tests/bulletin.test.ts` (the Moss Cap lines now say Fluff), `package.json` (test list).

## D-090 — Clay material and the shared resident body

- **Date:** 2026-11-15
- **Status:** accepted; step 2 of 6 built 2026-11-15; automated checks added, checked against the HTML by screenshot
- **Context:** Step 2 of the clay residents (D-089). The game's resident bodies use one vertex-coloured, flat-shaded material per kind; `docs/creatures-clay.html` paints every colour as its own smooth clay material with thumbprints and dents in the shader, and builds every resident from the same pebble, eyes and legs.
- **Decision:**
  - **`render/models/clayResidents.ts`** ports, from the HTML's clay style only, `DETAIL.clay` (icosahedron detail 4, 32 segments, roughness of the shape 0.05), `seg()`, `finish()` (merged vertices, smooth normals, lumps along the normal), `pebble()`, `makeEye()` (white ball, optional iris, ink pupil, the shared catch-light) and `makeLegs()` (capsule and flattened foot under a hip one leg length up), plus `mulberry`, `hash3`, `vnoise`, `ease`, `lerp` and `shade`. Sizes, offsets and the shader are the HTML's. Units are the HTML's, which are already the game's model units: origin on the ground under the body, eyes toward +Z.
  - **Clay material:** `MeshStandardMaterial` with the HTML's roughness and metalness per finish (body and glossy 0.62/0, metal 0.42/0.18, ice 0.3/0) and its `onBeforeCompile` bump (thumbprint rings around seeded cells plus slow lumps, applied to the normal with screen-space derivatives). three.js here is 0.185, the HTML's 0.170; the three chunks the patch replaces are still present, and a test fails if they ever go.
  - **Shared and cached in `ResidentKit`:** `kit.clay(color, finish)` makes each colour and finish once, like the HTML's `matCache`, and the kit disposes them.
  - **Studio light:** the HTML lights its clay with a scene environment (a dark-to-paper gradient sphere, intensity 0.5). The game has no scene environment, so `clayEnvironment(renderer)` builds the same prefiltered map once per renderer and each clay material carries it at 0.5. Only clay materials get it; terrain, robots and the other species are unchanged. `ResidentsView` and the opening title pass it to their kits; without a renderer (tests) clay has no reflections.
  - **Colours:** the three fixed colours the shared body uses (eye white, eye ink, catch-light) are in `palette.resident.clay`. The species colours stay in `content/residentGuide.ts` (D-089); the rest of the fixed colours arrive with the models in step 3.
- **Checked:** a throwaway page drew the HTML's pebble tab (three variants on their tiles, the HTML's lights and camera) using only the ported helpers and materials; beside a screenshot of the HTML itself, bodies, eyes, legs, colours and clay texture match. The visible difference is the pupils, which glance about in the HTML's idle (step 4). The HTML's sprout and tile were pasted into that page and are not in the game yet.
- **Not in the game yet:** nothing uses the clay body until step 3 swaps the five species' models. Lighting will still differ in play: the game has its own lights, no shadow map, and tone-mapping exposure 1 against the HTML's 1.05.
- **Affects:** `render/models/clayResidents.ts` (new), `render/models/residents.ts` (`createResidentKit(environment)`, `kit.clay`), `views/ResidentsView.tsx`, `ui/OpeningTitle.tsx`, `config/palette.ts` (`resident.clay`), `tests/clayResidents.test.ts` (new), `package.json` (test list).

## D-091 — Unhappy residents travel by themselves, and a passenger train arrives with a whistle

- **Date:** 2026-11-15
- **Status:** accepted; partly implemented 2026-11-16. DIA-01–05 and the passenger arrival presentation (AUD-06, DIA-08–10) are built, with a shared locomotive/carriage model. The panel now sets caps instead of choosing passengers. Letters, cuttings and quarters remain planned, so existing material requests and Builder patches are retained. Visual/audio playtest pending.
- **Context:** Shipping is still a company form: the player chooses cargo and passengers, a homesick visitor asks for a patch of its whole home material, and the Leveler paints that patch. The five clay residents (D-089) do not want the same thing. A Facet Pebble wants a hole under a Canopy Tree and two to four neighbours. A Nut Sentinel wants one unbroken beat and a clump of Coil Grass, and no other Sentinel on it. A Cap Cairn wants a crowd, plastic chips and Cap Blooms. A Fluff wants a thin blanket and Edelweiss or a Felt Bush, and barely travels. A Crystal Crown wants shade, a Prism Bloom and no robot nearby. Jelly is gone and each material has its own plants (D-087). The author asked for a chain that follows those characters and a little of how people actually move: come as visitors, then home material follows, then home plants, then a quarter may appear. The transfers start themselves. Each planet sets how many foreigners it admits and how many of its own residents it sends away. Who leaves is whoever is unhappy now. Cap Cairns like making new friends, so they travel as a tour of three. A passenger train should also be something the Drifter can hear and, on the ground, watch.
- **Decision:**
  - **Two caps, per planet.** `openness` is how many foreign residents this planet admits at once, including people already holding a seat on an inbound train. `outward` is how many of its own residents are away at once, including people on an outbound train. Both are whole numbers from 0 to 8, saved with the planet, and start at 0, so an existing route sends nobody until the player opens it. They are caps on who is away, not a rate. Booking reserves one seat on each end. Arrival, going home and cancel release the seats. Lowering a cap never expels anyone. A local resident going home spends neither cap. The panel shows the live counts, in the form "Visitors 2/3, away 1/2". A Cap Cairn street needs openness of at least 5, a Facet courtyard or a Fluff nest needs 2, and a Sentinel beat needs 1.
  - **Who leaves.** On a logistics check, any visited planet with a free outward seat may book at most one departure, whether or not it is the planet being played. The passenger is a local resident whose satisfaction is under the travel line. The least satisfied eligible resident goes first. A tie breaks by `creatureId`. Satisfaction is the species' comfort from the clay-guide weights, once those weights are in `content/species.ts` (D-089 step 5); until then the existing comfort score stands in. The first guess for the line is 0.45. The destination must look better than home, or the resident stays and the bulletin says there is nowhere better. An unhappy foreign resident does not use `outward`. They go home on the free return and free the openness seat.
  - **How each of the five travels.** The line is shared. Character changes the company they keep and the ground they will accept. A Facet Pebble goes one at a time, the loneliest, toward companions, a tree and few robots; the others stay and hide. A Nut Sentinel goes one at a time, the angriest, and will not book a destination that already has a Sentinel; a cut beat or a trespasser is what drops it under the line. Cap Cairns go as a tour of three, the three least satisfied, and only when three are under the line. Both ends need three free seats. They wait rather than split, and a single Cairn does not travel. They prefer a destination that already has other species and room, because the trip is for new friends. If they arrive and there is no one to meet, the three go home together and do not write for plastic. A Fluff is lazier, so its line is stricter (first guess 0.35), and it only rolls toward somewhere quiet, sunny and dry. A Crystal Crown crosses the line easily (first guess 0.55) and only toward somewhere quieter and shadier than home. If nowhere qualifies, it stays and melts, and the outward seat stays empty. Tall Slab, Hermit Shell, Periscope and Shard do not use this until they have a guide of their own. Glassfin stays in the water.
  - **Material, then plants.** Parcels and cuttings have no caps. They follow a visitor who was already admitted. After that visitor's patience, it writes home. If the origin has the stock, the route is open and the fee can be paid, the parcel leaves by itself. No stock: the letter waits. When enough of that material is on the ground, the origin sends one cutting from a mature plant of the signature kind. The plant stays, and cannot send again until a long interval has passed. The cutting roots only on ground of its own material and grows by itself. The Gardener on the destination keeps planting that planet's own three species. If the destination is already the visitor's material, the material letter is skipped. First guesses for the amounts: Facet Pebble 8 soil, then one Canopy Tree; Nut Sentinel 12 scrap as a strip, then one Coil Grass; Cap Cairn 24 plastic, then Cap Blooms once five or more have stayed; Fluff 6 fibre, then Edelweiss or a Felt Bush; Crystal Crown 8 ice, then one Prism Bloom, and only while the spot stays quiet. A quarter is derived, never stored, when the stayed residents, a stretch of home material, a living signature plant and the social shape all hold: a Facet courtyard (2–4, one tree), a Sentinel beat (exactly one, one strip, one clump), a Cairn street (5 or more, uneven ground, blooms and chips, the tallest stack the chief), a Fluff nest (1 or 2, sunny, away from water and shearing), a Crystal winter room (a few, shade, ice, prisms, no robot parked). Later arrivals of that species prefer the quarter and still spend openness. One quarter can spoil the next: a Cairn street is loud beside a winter room, and shearing a Fluff's blanket also makes fibre to export. Roads stay a consequence of walking between the spaceport and the quarter.
  - **What runs off-screen.** Boarding may patch the resident list of a planet that is not open. Writing home, spreading material, a cutting taking root, comfort and quarters advance only while that planet is the one being played. A frozen origin loses only the stock that was shipped.
  - **The passenger train.** This is the part the author asked to make precise. A shipment with at least one passenger is a passenger train. A cargo-only shipment is not. When a passenger train arrives at the planet that is loaded, it sounds one station whistle, a single blast, through the same mute as digging. A delivery patched onto a planet the player is not on makes no sound. While the Quiet Drifter is on the surface of that planet, in third person or first, the arrival is also visible: at the spaceport the passengers step down from the carriage onto the ground, and a tour of three steps down together. The camera stays with the Drifter. The whistle carries across the planet; the step-down is seen when the port is in view. In orbit there is the whistle and no step-down. The animation is presentation. Leaving the surface, looking away or switching planets during it still deposits each passenger exactly once (LOG-05). Only after the step-down, or at once when there is no animation, do they become residents searching for a home. P7's journey cutscene is this arrival, not a camera that leaves the Drifter to ride the train.
  - **What the player still does by hand.** Spaceports, routes, digging the stock and keeping the home plants alive. The existing control that ships a lot of material for the player's own construction stays until a later decision. It does not whistle and it does not play a step-down.
- **Why:** The player sets the border and keeps the stock. The residents decide whether the trip is worth it, from how they feel and who they are. A Cap Cairn tour of three is the same fact as their wanting a crowd and new friends. The whistle and the step-down make a passenger arrival an event on the ground, instead of only a marker on the system map.
- **Gives up, once built:** choosing passengers by hand, and a homesick visitor asking at once for a patch of its whole home surface. Those are the passenger half of D-067, the request half of D-068 and the demand-driven patch of D-069 for these five species. Routes, exactly-once delivery, passports and patches as the look of imported ground remain.
- **Affects:** design §7.8 and §15, procedural-system §6a, spec DIA-01–10 and AUD-06, roadmap P7 and E8, content draft keys `diaspora.*`. Passenger arrival code added 2026-11-16; automatic travel and train models added 2026-11-16; letters, cuttings and quarters have no code yet.

## D-092 — On the surface, a corner globe for the next landing

- **Date:** 2026-11-16
- **Status:** accepted; not built. The globe, its hover and its drag stand. Choosing one of the marked landing sites is superseded by D-108: a click on the place itself moves the Drifter. Recording either entry changes no runtime.
- **Context:** Once the Drifter is on the ground, the whole planet leaves the view. The surface toolbar sits in the top centre (the world map, return to orbit), and the planet board hides, so the top-right corner is empty. To stand somewhere else the player opens the flat atlas or goes back to orbit. The author wants the whole planet in that corner while the Drifter is on the ground: hover makes it larger, and rotating it is how you look for another place to land.
- **Decision:**
  - **Where it is.** While the Drifter is on the surface, third person or first, the top-right of the screen holds a live miniature of this planet. Orbit and the system view do not show it; the planet is already the scene there. It is the same terrain the player is standing on, not a second world and not the flat atlas. The Drifter's position is marked. The landing sites already sampled for orbit (D-029) are marked. A built spaceport is marked, so a whistle (D-091) can be turned toward.
  - **Hover, then rotate.** At rest the globe is small. Hovering it grows it, still leaving the ground view usable. Pointer-down and drag on the grown globe rotate it. The drag does not turn the surface camera and does not walk the Drifter. The pointer leaving shrinks it back. The grown globe is the one you rotate to look for a landing; the small one is the glance.
  - **Taking a site.** Choosing a marked landing site on the grown globe runs the same check as the world map. Usable ground lands the Drifter there, facing as a new landing does. Ground that has gone missing or too steep stays marked, refuses, and says to choose another, the same refusal the map already uses. Sites keep refreshing from the edited terrain, as they do in orbit.
  - **What it does not replace.** The world map stays the survey: resources, development, plants, robots. The corner globe is for where you are and where you could land. Return to orbit stays.
- **Why:** From the ground the player can see the shape of the whole world and move the Drifter to another surveyed site without leaving the surface or reading a flat projection. The landing rules stay the ones already tested.
- **Affects:** design §7.5 and §10.1, spec GLO-01–04, roadmap P9. No code yet.

## D-093 — The five clay residents' bodies and variants

- **Date:** 2026-11-16
- **Status:** accepted; step 3 of 6 built 2026-11-16; automated checks added, checked by screenshot against the HTML and in the game. The bodies hold their rest pose until step 4.
- **Context:** Step 3 of the clay residents (D-089, D-090). The game's Facet Pebble, Nut Sentinel, Cap Cairn, Fluff and Crystal Crown still had their D-059 bodies.
- **Decision:**
  - **`render/models/clayModels.ts`** ports the HTML's five `BUILD` functions line for line: pebble with one, two or three leaves on its moss cap; hex nut, square nut and nail with the bolt on top; three, two or five stacked caps (red, blue, orange by default, otherwise the chosen colour first and the rest shuffled); standard, tight and frizzy yarn balls with 7, 2 or 18 loose ends; round ice, ice cube and ice column with five, five or three crystals, plus the hidden puddle and sixteen puffs of vapour. Each returns the parts the idle loop and the actions will drive (`ClayRig`), including the HTML's `hide(h)`, which nothing calls yet. `createResidentModel` uses it for these five; the other five species keep their D-059 builds.
  - **Look from the seed.** `clayLook(kind, seed)` is the HTML's `reroll()` on the body seed's random stream: variant 0–2, palette index, size 0.82–1.18 (two decimals), detail seed 1–999, in that order.
  - **Size.** The model carries the HTML's size; `ResidentsView` no longer multiplies these five by the simulation's `resident.size` (the simulation still uses it for spacing and trembling).
  - **Structure:** the view places `object`; inside it are the size, the HTML's `jump` group and its `act` group, which the HTML calls `c.root`.
  - **Colours:** the remaining fixed colours of `BUILD` are in `palette.resident.clay` (moss cap, sprout stem, leaves, nut iris, the classic cap order, cap lid, cheek, fluff iris, crown tints). The crown's vapour has its own material per individual, as in the HTML, because its opacity is animated.
  - **Budget:** the resident test allows these five 60 meshes instead of 40; the Frizzy Ball draws 55.
  - **Debug:** `DebugHandles` also exposes `__scene` and `__gl` under `?debug=1`, so a browser session can line up models under the game's lights.
- **Measured** (node, median of five builds, one individual): Facet Pebble 14–16 meshes, 12.5k–14.1k triangles, 28–30 ms; Nut Sentinel 14–16 meshes, 9.8k–11.3k triangles, 20–29 ms; Cap Cairn 15–24 meshes, 12.1k–14.6k triangles, 24–31 ms; Fluff 23–55 meshes, 53.9k–61.3k triangles, 119–131 ms; Crystal Crown 35–39 meshes, 15.2k–16.2k triangles, 22–27 ms. In the game (RTX 4060 laptop, 1280×800, frame cap off, standing in orbit of each species' home planet): median frame 2.1 ms (Ares-9, 11 pebbles), 1.9 ms (metal, 8 sentinels), 2.2 ms (plastic, 10 cairns), 3.5 ms (ice, 12 crowns), 3.8 ms (fur, 14 Fluffs; 95th percentile 8.6 ms). Building every body on landing took 170–280 ms on those planets and 1,559 ms on the fur planet, in one frame.
- **Checked:** for each species, the HTML's species tab beside a throwaway page that rebuilt it with the ported models on the HTML's lights, camera and tiles: shapes, proportions, colours and variants match; only the HTML's idle (glancing pupils, breathing, wobbling caps) differs. In the game the three variants stand side by side on their home planet; the game's lights make the ice and the pebble lighter and the metal's shaded side darker than in the HTML.
- **Open:** the 1.6 s landing stall on fur. Not changed, pending the author's choice.
- **Affects:** `render/models/clayModels.ts` (new), `render/models/residents.ts` (dispatch; kit exposes `environment`), `views/ResidentsView.tsx` (drawing scale), `config/palette.ts`, `debug/DebugOverlay.tsx`, `tests/clayResidents.test.ts`, `tests/visual.test.ts`.

## D-094 — Bodies arrive a few per frame, and the opening shows the five

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16; checked by screenshot and frame timing, not playtested
- **Context:** D-093 left two things open: landing on a fur planet built fourteen Fluffs in one frame (about 1.6 s), and the opening greeting still drew five of the ten D-059 bodies, chosen at random each visit.
- **Decision:**
  - **Staggered build.** `ResidentsView` no longer builds every body in one `useMemo`. The residents are queued in list order and, each frame, bodies are built until `tuning.residents.look.buildMs` (8 ms) of the frame is spent, at least one per frame, each added to the group as it is finished; a resident whose body is not built yet is simply not drawn. Nothing about a body changed.
  - **The opening's family.** The greeting draws exactly the five clay residents, in the guide's order (Facet Pebble, Nut Sentinel, Cap Cairn, Fluff, Crystal Crown), each in its base look (first variant, first colour, size 1, as the guide's family portrait) and, beside each, one plant of its material from the game's own vegetation: Canopy Tree, Coil Grass, Cap Bloom, Edelweiss, Prism Bloom, still (no sway), standing where the guide's tile puts its plant (0.56 right, 0.3 back, in the resident's units) and as tall as the stand-in drawn there (0.7, 0.43, 0.37, 0.34, 0.28). Positions are still scattered anew each visit, with more room between neighbours for the plants. The D-059 species (Slab, Hermit, Periscope, Shard, Glassfin) no longer appear in the opening, and their opening poses and manners were removed.
- **Measured** (RTX 4060 laptop, 1280×800, frame cap off, from pressing Skip on the contractor page): landing on rock has one long frame of about 700 ms (the world's meshes), then nothing over 120 ms. Landing on fur (14 Fluffs) has the same first frame, then 13 frames of 112–169 ms, one Fluff each, so the last body appears about 1.7 s after the first; before, the bodies came in one 1.6 s frame. A Fluff builds in 100–134 ms in this browser, so one per frame is the floor without splitting a body's own geometry across frames, which was not done.
- **Why:** the author chose the staggered build over caching geometry, and asked that the opening show the five new residents with their plants instead of the old designs.
- **Affects:** `views/ResidentsView.tsx`, `config/tuning.ts` (`residents.look.buildMs`), `ui/OpeningTitle.tsx`, `render/models/clayModels.ts` (`baseLook`, `createClayModel(…, look)`).

## D-095 — Poses, idle and emotion actions for the clay residents

- **Date:** 2026-11-16
- **Status:** accepted; step 4 of 6 built 2026-11-16; automated checks added, checked by storyboard against the HTML. Triggers from satisfaction are step 5; nothing plays an action by itself yet except fright.
- **Context:** Step 4 of the clay residents (D-089–D-094). The bodies held their rest pose; the game drives a body with five blended channels (`tuck`, `shut`, `peek`, `shake`, `walk`), the HTML with one `h` and its own idle and actions.
- **Decision:**
  - **`render/models/clayActions.ts`** ports the HTML's `ACTIONS` line for line, durations and curves unchanged: Facet Pebble happy 1.8 s, lonely 3.4, tired 3.4; Nut Sentinel patrol 4.2 (hex rolls, square thumps from face to face, nail pogo-hops on its tip), tune 2.2, angry 1.8; Cap Cairn excited 2.0, sad 4.0 (the top cap falls and climbs back); Fluff roll 3.6, cold 2.6, sleepy 4.0; Crystal Crown shine 2.4, melt 5.0, vapor 4.6, angry 1.8. Hide is not an action: it is the pose.
  - **`createClayModel`** now runs the HTML's main loop on the game's pose, and `ResidentModel` gains an optional `play(id)`. Idle (breathing, glancing, blinking, sprout sway, cap wobble) runs on the HTML's twelve-frames-a-second clock with its stop-motion jitter.
    - `shut` is the HTML's hide target, eased at its rates (3.2 in, 1.1 out): gesture, eyes shut. The Pebble sinks and pulls its sprout in, the Nut screws itself in, the Cairn collapses to a pile, the Fluff balls up with its loose ends pulled long, the Crown turns to mist.
    - `tuck` is a new pose the HTML lacks, as agreed: legs in, body down one leg length (0.2; Cairn 0.17), eyes open.
    - `peek` quickens the glance, as coming back out does in the HTML.
    - A rise in `shake` plays the species' startle once: the Nut glares (angry), the Crown turns to mist (vapor), the other three hide.
    - `walk` is a gait built from the HTML's formulas: the Pebble steps with its legs; the Nut and Fluff roll (the Nut's hex and square keep their different thump, the nail hops) turned sideways so they roll along their way; the Cairn hops; the Crown glides with its legs in.
  - **Nut Sentinel stands its ground.** New temperament flag `stand`: noise never sends it into hiding, and after `fleeTicks` of it it goes on strike where it stands (the hiding pose, the Nut screwed into the ground) instead of leaving, and comes back out when quiet. Test `D-095` covers it.
  - **The opening** now idles on this loop and every 9 s the five play their signature action in turn, as the HTML's "everyone cheer" does.
  - The tests' "eyes below the top" rule now applies only to the old bodies, since hiding gestures that screw in, collapse or turn to mist leave the hidden top below the eye line; the Sentinel's lower bound is 0.2.
- **Checked:** for each species a storyboard, each action at four moments, beside the HTML playing the same action in real time, plus the game's four poses (standing, sitting, hidden, walking): pebble, crown, cairn and fluff match frame for frame; the nut's patrol, tune, angry and strike follow the same arcs.
- **Not done:** satisfaction-driven triggers and the per-variant tweak list (step 5); the walking Nut and Fluff face sideways, because they roll along their way as the HTML's patrol does; the Cairn's hop while walking uses the excited hop at the walking rate.
- **Affects:** `render/models/clayActions.ts` (new), `render/models/clayModels.ts`, `render/models/residents.ts` (`play`), `systems/residents.ts` and `config/tuning.ts` (`stand`), `ui/OpeningTitle.tsx`, `tests/clayResidents.test.ts`, `tests/residents.test.ts`, `tests/visual.test.ts`.

## D-096 — Character and satisfaction of the clay residents

- **Date:** 2026-11-16
- **Status:** accepted; step 5 of 6 built 2026-11-16; automated checks added, checked in the game. The numbers are the guide's own, to be tuned by play.
- **Context:** Step 5 of the clay residents (D-089–D-095). Each species' guide lists four things that raise and four that lower its satisfaction, gives comfort weights, and names an emotion action for its moods. The game scores a resident's site from five terms (D-071) and had none of this.
- **Decision:**
  - **Weights.** `content/species.ts` now holds the guide's: Facet Pebble fit 0.5 · stable 0.1 · quiet 0.15 · company 0.15 · plants 0.1; Nut Sentinel 0.6 · 0.25 · 0 · 0.15 · 0, **solitary**; Cap Cairn 0.5 · 0.05 · 0.05 · 0.3 · 0.1; Fluff 0.5 · 0.1 · 0.25 · 0.05 · 0.1; Crystal Crown 0.55 · 0.1 · 0.3 · 0.05 · 0. `solitary` makes the company term reward having none of its kind near, which is the Sentinel's "no other Sentinel on its beat".
  - **Which plants count.** New `plantKinds` per species: the Cap Cairn counts Cap Blooms only, the Fluff Edelweiss and Felt Bushes only (the guide's "only recognizes cap blooms" and "edelweiss or felt"); the others count every plant. A bloom taken apart lowers the term again.
  - **`siteTerms`** (`systems/migration.ts`) now returns the five terms, 0..1 before their weights, and `siteScore` is their weighted sum as before.
  - **The lists, line by line** (`content/residentMoods.ts`, `guideWiring`, checked by a test that every line has an entry): the lines the game already senses are carried by a term; the rest are named as missing events.
    - *Company*: Pebble with 2 to 4 neighbours and lonely with none; Cairn and Fluff with company; Sentinel alone on its beat and another Sentinel trespassing.
    - *Plants*: the Pebble's tree and new sprouts (any plant), Cairn's blooms, Fluff's blanket.
    - *Quiet* (noise and robots near): Pebble scared by a working robot; Fluff's quiet; Crown's quiet and its digging vibration.
    - *Stable* (its home still stands): a Pebble's hole dug away, a Sentinel's route dug through, a Fluff shorn bald (a shaved home is already not valid, SUR-08).
    - *Behaviour*: a Sentinel blocked by a robot does not hide and, after enough of it, goes on strike (D-095).
  - **Feelings play emotion actions.** Each migration check gives a clay resident a feeling from its terms and smoothed satisfaction (`systems/moods.ts`); when the feeling changes, `Resident.feeling` gets a new name and tick and `ResidentsView` plays that action once (a resident first seen with a feeling only records it, so landing does not set everyone off at once). Pebble: *lonely* when alone or its hole dug; *happy* with company, quiet and good comfort. Sentinel: *angry* when its route is dug through; *patrol* when settled and content. Cairn: *sad* when alone; *excited* with two or more neighbours and content. Fluff: *cold* when shorn bald; *sleepy* when quiet and content. Crown: *melt* when miserable; *shine* when quiet and content. Fright (shake) stays as in D-095.
- **Consequence for existing tests.** A Cap Cairn alone at home now scores 0.6 at most (company is 0.3 of it), so the tests that expected a lone resident above 0.7 or 0.8 now judge a Cairn with two neighbours (`species`, `migration`, `patches`), and the Fluff's plants test uses edelweiss and felt on a fur planet.
- **Not built (TODO, events that do not exist yet):** the shearing is carried (a shorn home); these are not: **water** near a Fluff or a Sentinel (wet fur, rust); **rust** from water and ice for the Sentinel; **sunlight** for the Fluff (the star-facing side) and the Crown (direct sun), and **night** starlight for the Crown; **Prism Blooms** nearby or shattered for the Crown (its plants weight is 0 by the guide; a Cap Bloom taken apart is carried, as the plants count falling); **antennas on the beat** and **Coil Grass as a sentry box** for the Sentinel (its plants weight is 0 by the guide); **plastic chips** from digging, **climbing** uneven ground, a **shaken-off cap layer** and the **Leveler clearing** the litter for the Cairn; **a robot parked too long** melting the Crown; **new things** (a sprout, a parked robot seen from afar), **slag gifts** and **a long walk to a hole** for the Pebble; **a Fluff too far from home**. The guide's "5 or more Cairns make a party" and "1 or 2 Fluffs, not too many" are not carried either: the company term saturates at two neighbours (`migration.companyFull`).
- **Affects:** `content/species.ts` (weights, `plantKinds`, Sentinel solitary), `content/residentMoods.ts` (new), `systems/moods.ts` (new), `systems/migration.ts` (`siteTerms`, feelings), `state/runState.ts` (`Resident.feeling`), `views/ResidentsView.tsx`, `tests/residentMoods.test.ts` (new), `tests/species.test.ts`, `tests/migration.test.ts`, `tests/patches.test.ts`, `package.json` (test list).

## D-097 — The natives' manual opens on the first landing

- **Date:** 2026-11-16
- **Status:** accepted; step 6 of 6 built 2026-11-16; automated checks added, checked in the game on all five home planets. The clay residents port (D-089–D-097) is complete.
- **Context:** The clay guide (D-089) is written to be read in the game as the planet's manual. `fieldVisit.ts` and `FieldCardPanel` only build the card for a clicked resident, plant or pit, and have no first-visit flow; the Planet handbook (D-092's neighbour in the right rail) is opened by hand and speaks of the planet, not its natives. So this is a new panel, in the handbook's style.
- **Decision:**
  - **`ui/ResidentGuidePanel.tsx`**, a modal dialog with the handbook's frame. It shows, all read from `content/residentGuide.ts` as written there: the species name and its material (Rock, Metal, Plastic, Fur or Ice, with the guide's swatch); a stage with the three variants on the game's clay bodies, idling, and a click makes all three play their signature action as the guide's "everyone cheer" does; the persona; character, how it moves, what it does when a robot comes and what it wants most; the story; the two satisfaction lists, up and down, side by side; the emotion actions with what each looks like; the three variants with their notes and, for each, how many residents of this planet have it; the palette with colour names and the colour note; and the size line.
  - **Variants on this planet** are counted from the residents' body seeds, the same draw the view uses (`variantsHere`), so "2 living here" is exactly what the player will see.
  - **First landing** (`systems/residentGuideVisit.ts`, `guideOnLanding`): choosing a landing site on a planet whose natives are one of the five opens that species' manual, once per planet per run (the memory is kept per planet registry, not in the app, because travelling remounts the app). Planets whose natives have no guide (the other five species) open nothing.
  - **Reopening:** the Planet handbook's "Who lives here" has an "Open the resident manual" button for the same planet.
  - **Copy:** nothing in the guide's text is reworded; the panel's own labels (Character, How it moves, When a robot comes, Wants most, Story, Satisfaction, Emotions, Variants on this planet, Colour, Put away) follow the handbook's.
- **Checked:** in the game, landing on each of the five home planets opens its manual with the right species, material, variant counts and no errors; "Put away" closes it; clicking the stage plays the signature (the Crown melts). A planet with no available landing site was skipped for another of the same species.
- **Not done:** the guide's comfort-weight line ("numbers for species.ts") is not shown to the player; the manual does not yet mark which of its lines the game actually senses (the TODO list is in [clay-residents-todo.md](clay-residents-todo.md)).
- **Affects:** `ui/ResidentGuidePanel.tsx` (new), `systems/residentGuideVisit.ts` (new), `App.tsx` (first landing), `ui/PlanetBoard.tsx` (reopen button), `style.css`, `tests/residentGuideVisit.test.ts` (new), `package.json` (test list), `docs/clay-residents-todo.md` (new).


## D-098 - Contractor setup follows the supplied Mission Control reference

- **Date:** 2026-11-16
- **Status:** implemented; build and 262 automated tests pass. Browser screenshot comparison is still pending; this does not claim a verified pixel match.
- **Reference:** the author's supplied 2172 x 724 setup screenshot. It supersedes the previous boxed black form treatment, not the character's appearance, gestures or eight-step customization flow.
- **Decision:** use the image's desktop proportions: header inset 3.5vw and height 10.5vh; character preview centered at 31vw; form starting at 51vw and ending at 85.4vw. Step number and eight short marks sit above a radio icon and cream MISSION CONTROL badge. A dotted connector runs from the character to the radio. A gold vertical rule frames the greeting and question. The name label, empty input and gold Reply button share one row. Exit and Skip stay at the upper and lower right.
- **Retained:** the draggable yellow rotation ring, left/right controls, keyboard rotation, real-time ground shadows, live color changes, name validation, Back and Enter world. Later steps reuse the same message and response structure. Smaller screens reflow rather than crop the desktop composition.
- **Refinement:** the yellow rotation handle follows the arc while dragging and turns the model through 360 degrees across the full track. Reply has a squared, beveled mechanical-keycap face and a short physical press. The Your name label never wraps.
- **Review:** `docs/contractor-preview.html` loads the actual component, fonts and stylesheet directly through Vite at `/game/docs/contractor-preview.html`, without the opening sequence or world simulation. It is a development preview and is not added to the production entry points.
- **Affects:** `ui/ContractorSetup.tsx`, the contractor setup section of `style.css`, `docs/contractor-preview.html` and this documentation.

## D-099 — A resident's card says why it is as satisfied as it is, and what it has been through

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16; automated checks added, the card checked on real game data on the game's styles. Not clicked on a live resident: the Drifter stood in front of the nearest ones.
- **Context:** Clicking a resident showed only "Satisfaction 73%" (D-082), and a visitor's story folded into one line of its body text. The author wanted the card to say why points were gained or lost, what the resident has lived through, whether it has travelled, and which planet a visitor came from.
- **Decision:**
  - **Reasons** (`systems/satisfaction.ts`, `satisfactionReasons`). One line per term of its score that carries weight for its species (D-071, D-096), largest weight first: Ground, Home, Quiet, Company, Plants. Each shows the points earned of the term's weight in percent (`50/50`, `0/15`; the five add up to its score, bias aside) and one sentence on what is true now, coloured up, middle or down: it stands on its own ground or on a foreign one and how well that suits it; whether its home stands, in the species' own words (a Pebble's hole dug away, a Sentinel's route broken, a Fluff shorn bald); quiet or loud work nearby; how many of its kind are near, or for a Sentinel that it has its ground to itself; whether the plants it likes are near, naming them when it counts only some (Cap Bloom; Edelweiss or Felt Bush). A resident with no home has one line saying nothing counts in its favour.
  - **History** (`experiences`). Oldest first, from its passport: born on, left on a train, arrived on, began settling in, settled, grew homesick, came home to; a visitor's first line says which planet it is from; then how many trips it has made, how it is now (life stage and, for a clay resident, its feeling) and, when unhappy on foreign ground, the material it asks for. Planets are named as everywhere else (KX-nnn, Home site).
  - **The card** (`FieldCardPanel`) gains two sections, "Why this much" and "What it has been through". Its body is now only the species' nature, since the visitor story it used to carry is the history; a visitor's kicker says "Visitor" instead of "Native life". The facts (resident number, satisfaction) are unchanged.
  - **Plumbing.** `inspectVisit` takes the planet's `habitat` and `patches` besides what it had, and passes them with the residents and plants to `fieldCardFor`, which builds the reasons from the same `siteTerms` the migration uses, so the card and the score cannot disagree. `neighbourCount` is split out of `siteTerms` for it.
- **Not done:** the passport has no times the player can read (its ticks are each planet's own), so the history is in order but undated; what the resident *did* (hid, was dug on) is not recorded, only where it has been; the guide's lines that need events the game lacks (water, sunlight and the rest, docs/clay-residents-todo.md) cannot show up as reasons.
- **Affects:** `systems/satisfaction.ts` (new), `systems/fieldVisit.ts`, `systems/migration.ts` (`neighbourCount`), `ui/FieldCardPanel.tsx`, `App.tsx` (passes habitat and patches), `style.css`, `tests/satisfaction.test.ts` (new), `package.json` (test list).

## D-100 — A creature's passport reads the world clock

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16; automated checks added, the card checked on game data
- **Context:** D-099 put a resident's story on its card from its passport, but a passport entry's `tick` was the habitat tick of whichever planet the event happened on. Every planet counts its own, so two entries on two planets could not be put in order or shown as a time. D-082 already gave the system one clock (`worldTick`, shown as "Day 1 · 06:19") for plants, pits and every other record.
- **Decision:**
  - **Every passport entry is stamped with the world clock**: boarding a train (`departed`), stepping off it (`arrived` or `returned`, via `landCreature(…, at)`), and a visitor settling, growing homesick or being established (`settling`, `established`, `homesick`, from `stepMigration`). The planet's own habitat tick is still what a creature's trial, its searching and its comfort checks run on; only the record changed.
  - **The card shows those times.** Each dated line of "What it has been through" carries "Day 1 · 13:40" above it, the same time on every planet. Birth has no time (before records began, as D-082 words it); the lines about where it is from, its trips and how it is now have none either. History lines are now `{ when?, text }`.
- **Why:** the author asked for one time for the whole system rather than a time per planet.
- **Not done:** entries written before this change (none are saved between runs) keep their old meaning; a native's `born` entry still holds tick 0.
- **Affects:** `systems/creatures.ts` (`landCreature`), `systems/logistics.ts`, `systems/migration.ts`, `systems/satisfaction.ts` (`HistoryLine`), `systems/fieldVisit.ts`, `ui/FieldCardPanel.tsx`, `style.css`, `tests/migration.test.ts`, `tests/satisfaction.test.ts`. Corrects D-099's note that the passport times could not be read.


## D-101 - Six left-facing performers on a right-scrolling opening stage

- **Date:** 2026-11-16
- **Status:** implemented. Automated roster, direction, motion, loop, reduced-motion and material-isolation tests pass; browser playback still needs a visual check.
- **Reference:** the author's attached GIF has 64 frames at 40 ms each, a 2.56-second loop. Its performers stay near fixed screen positions while the foreground and more distant scenery pass to the right at different speeds.
- **Decision:** the opening cast is exactly the basic hex Nut Sentinel, Facet Pebble and three-red-cap Cairn, followed by Miner, Gardener and Builder. Each uses its existing game model. Residents have base variant 0, color 0 and size 1. The nut rolls, the pebble takes quick steps and the caps hop. The Miner spins its ring and sheds chips, the Gardener works its arms and scatters seeds, and the Builder rolls its drum. Their anchors stay fixed and all face left, angled slightly toward the camera for readable eyes and tools.
- **Scenery:** paper-colored ground, distant plant silhouettes, midground stones and foreground ground marks repeat seamlessly to the right at 0.15, 0.38 and 0.8 world units per second. Five copies of each tile cover the wide viewport through the wrap. The title remains at the top and Start sits below the performers. The clay models retain their own stop-motion timing.
- **Start:** the six performers and scenery fade into dusk, then the Drifter appears for the handoff to customization. The Drifter is absent from the opening parade. Reduced-motion mode holds the performers, tools and scenery still and skips the moving handoff.
- **Review:** `/game/docs/opening-preview.html` runs the real opening and Start-to-setup transition without building a planet. Tests are in `tests/openingParade.test.ts`. A sampled motion sheet from the supplied GIF is in `artifacts/opening/gif-motion-reference.png`.
- **Supersedes:** D-094's five-resident-and-five-plant opening arrangement. The resident bodies, their game behavior and the customization flow retain their existing rules.
- **Affects:** `render/models/openingParade.ts`, `ui/OpeningTitle.tsx`, `style.css`, `tests/openingParade.test.ts`, `package.json`, `docs/opening-preview.html`.


## D-102 - A larger central Drifter and a rolling rocky planet

- **Date:** 2026-11-16
- **Status:** implemented; build and opening/Drifter tests pass. Browser playback still needs a visual check.
- **Context:** The author asked to add the protagonist back at the center, make it larger than the companions, rebalance the six supporting figures, show their faces more clearly, and replace D-101's scrolling ground with a rolling rocky planet.
- **Decision:** the Drifter is 3.2 model units tall, centered at x=0 and forward at z=0.8. The three basic residents stand at x=-5.7, -4 and -2.3, behind at z=-0.65; the three robots stand at x=2.3, 4 and 5.7, behind at z=-0.8. The nut, pebble and caps stand 1.4, 1.3 and 1.65 units tall; Miner, Gardener and Builder stand 1.3, 1.4 and 1.35 units tall. The protagonist is the clear foreground subject while all seven keep their movement styles.
- **Faces:** residents face 45 degrees left of the camera, with the nut's internal rolling turn compensated. Robot lamps face left and toward the viewer; a stronger front-left fill light helps read faces and tools. The Drifter faces slightly left of the camera and walks in place.
- **Context:** one faceted, vertex-colored rocky sphere of radius 12 rolls under the fixed cast. Its top surface moves right at 0.8 world units per second. Two instanced batches add 240 low boulders and 80 crater rims; no tree silhouettes or tiled road marks remain. Foot anchors and contact shadows follow the spherical surface. Reduced-motion mode freezes the planet and performers.
- **Start:** the companions and rocky planet fade; the same central Drifter settles into idle and moves/scales into the customization preview. This replaces D-101's introduction of a second, initially hidden Drifter during the handoff.
- **Supersedes:** D-101's six-performer roster, sizes, near-profile headings and three scrolling scenery layers. The three basic residents, three robot roles, working mechanisms, title and Start placement are retained.
- **Affects:** `render/models/openingParade.ts`, `ui/OpeningTitle.tsx`, `tests/openingParade.test.ts` and the opening preview/documentation.

## D-103 - Named worlds saved to the cloud, visited by others, and a prompt on leaving

- **Date:** 2026-11-16
- **Status:** implemented; save/load round trip is unit-tested and the build passes. Not yet exercised against the live database: `worldbuilding-guidebook/firestore.rules` must be deployed first (`firebase deploy --only firestore:rules`).
- **Context:** the game had no persistence at all, so a contractor's world was lost on reload and nobody could see anybody else's.
- **Decision:** the name typed in the first setup step is the key. A new name starts a save when the player enters the world. A name that already has a world asks *Continue my world* or *Start over* (the old world stays until the new one is saved over it). Saving writes every planet's terrain edits (differences only), run state, trains and clock, gzipped and cut into parts, to Firestore `games/{key}` and `games/{key}/parts/pN`, over REST with the guidebook's `VITE_FIREBASE_*` values (`vite.config.ts` `envDir`). Saving happens on the Save button and when leaving: Home asks *Save and leave / Leave without saving / Stay* if anything changed, and closing the tab uses the browser's own warning. *Visit other worlds* on the title lists saved worlds; opening one loads it as a visitor, and a visited world is never written back. A guest who skips the name is never saved.
- **Tradeoff:** the name is the only key, so anyone who types a name can replace that world. Accepted for a course showcase; rules cap sizes and forbid deletes.
- **Not saved:** the healing timers of elastic ground, the natives' manual's "already shown" memory and camera state.
- **Affects:** `systems/saveGame.ts`, `systems/cloudSave.ts`, `state/session.ts`, `ui/WorldDialogs.tsx`, `world/planet.ts` (`exportEdits`/`importEdits`), `state/planets.ts`, `main.tsx`, `App.tsx`, `ui/ContractorSetup.tsx`, `ui/OpeningTitle.tsx`, `tests/saveGame.test.ts`.


## D-104 - Ground the opening cast and clear the planet surface

- **Date:** 2026-11-16
- **Status:** implemented. Opening tests verify planted support over multiple gait phases and planet rotations; browser playback still needs a visual check.
- **Context:** The author saw characters floating or walking incorrectly and asked that every figure stand on the planet, with the scattered decorative objects removed.
- **Decision:** each frame, align each actor to the actual rotating terrain normal and fit the current weight-bearing boot, foot, rolling nut body or robot tool to the rendered mesh. Height is no longer a fixed offset from an ideal sphere or the first pose. One walking foot may lift while the other remains planted. The nut's hexagonal rolling outline is its moving contact; its feet support the standing reduced-motion pose. The Cap Cairn uses alternating short steps and a light stack wobble instead of a large stationary hop.
- **Surface:** remove the independent boulder meshes, crater rims, mining chips and scattered seeds. Keep one faceted rocky surface, its material color variation, and contact shadows directly beneath the cast. The ground keeps rolling right.
- **Handoff:** the central Drifter remains grounded while the planet is visible. Its move and scale into the customization preview begin only after the planet and companions have faded.
- **Supersedes:** D-101's particle effects and hopping Cairn; D-102's scattered boulders/crater rims and fixed ideal-sphere foot anchors. The seven-character roster, larger central protagonist, proportions and readable front-left headings remain.
- **Affects:** `render/models/openingParade.ts`, `ui/OpeningTitle.tsx`, `tests/openingParade.test.ts` and this design record.

## D-105 - A dusk-lit planet edge in the lower right of the title

- **Date:** 2026-11-16
- **Status:** implemented. Opening tests and the build pass; compared before/after in the browser at 1672×941, 1280×800, 900×900 and 430×860.
- **Context:** The author supplied a new title reference: title copy on the left, a partial planet entering from the lower right, the Drifter as the largest figure on the right, companions spread over the arc, and a low warm side light.
- **Camera:** 30° FOV, placed front-left of the Drifter (yaw −0.3 rad, pitch 0.26 rad) and aimed at its middle. Distance follows the Drifter's screen height, `min(0.44, 0.36 × aspect)` of the viewport; a view offset puts its middle at 56–62 % across and 74–56 % down, from phone to wide (`titleComposition`). The Start hand-off blends this pose and offset into the setup stage as before.
- **Placement (x, z on the planet, top at 0, 0):** Drifter (−0.6, 0); Nut (−6.1, −0.9), Pebble (−4.5, −0.7), Caps (−2.8, −1.3) step down the left slope, behind the Drifter; Miner (2.7, −3.4), Gardener (4.7, −4.0), Builder (6.1, −2.8) on the far arc. Each stands along the sphere normal at its spot.
- **Surface:** one icosphere of detail 48 (~0.26-unit facets). Five craters sit in a band at z ≥ 0.65 in front of the cast and roll past it; their walls have smooth normals, the rest stays flat-faceted. Rock colors are low-saturation greige (#9f9b9f–#d3cdd1). Grounding reads the same relief function the mesh is built from (`openingRelief`) instead of ray-casting, and lifts each body by its lowest near-ground sole vertex.
- **Light:** shadow maps are on while the title is mounted (PCF, 2048², radius 4) and restored afterwards. Warm key #ffdcc0 at 2.6 from the upper left and slightly toward the viewer (−0.8, 0.46, 0.38), so shadows run right and back. Low pale-gold back light #ffcf88 at 3.4 from (−0.62, 0.22, −0.75) for helmet and shoulder edges; it stays low so it does not tint the ground. Neutral fill #eef0f2 at 0.4 from the right front; hemisphere #fbf3ee/#9e9790 at 0.6. Background #f6efe7. Every light eases to its old setup-preview value during dusk; key shadows fade out with the companions.
- **Layout:** title, tagline and Start sit at the upper left; *Visit other worlds* moves to the top right. Start keeps its current pill button; the silver toggle with DEPART is the next step.
- **Supersedes:** D-102's centered framing and line-up positions; D-104's removal of crater rims (craters return as part of the rock, kept out of the walking band so no foot rolls over one).
- **Affects:** `render/models/openingParade.ts`, `ui/OpeningTitle.tsx`, `style.css`, `tests/openingParade.test.ts`.

## D-106 - The Drifter leads a loose wedge on the title

- **Date:** 2026-11-16
- **Status:** implemented. Opening tests, the full suite and the build pass; checked in the browser at 1672×941, 1280×800, 900×900 and 430×860.
- **Context:** In D-105 the residents stood on the left slope nearer the camera than the Drifter, so they competed with him. The author asked for the concept image's formation instead: the Drifter leading in the right-of-center foreground, residents behind him on his left, robots further back on his right.
- **Formation:** the party heads toward the viewer and slightly left (path yaw −0.5; everyone faces that way, about 17° left of the camera). Stations are (distance behind the planet's top along the path, offset to the right): Drifter (−1.2, −0.9); Pebble (0, −5.05), Caps (0.95, −4.0), Nut (1.6, −7.6), set apart from the group down the left slope; Miner (5.4, 0), Gardener (5.5, 1.6), Builder (1.5, 3.4) on the far arc: the two left robots sit well back and the right one much nearer, so the line of robots curves toward the viewer at its right end. The Builder also turns 0.5 rad further left, toward the Drifter. The author approved this placement on 2026-11-16. They were solved by projecting through the title camera onto the concept image's positions. On the wide frame the Drifter is ~370 px tall, residents ~110–160 px, robots ~120–130 px.
- **Rolling:** the rock now turns about a horizontal axis across the path, so it rolls away from where the party heads and each walker sweeps a fixed lane. Craters ride one lane between the Drifter and the residents (offset −2.5 ± 0.95); the first sits in the foreground ahead-left of the Drifter, the rest roll in from below the frame. Tests check no foot enters that lane and no crater reaches outside it.
- **Camera:** 32° FOV, yaw −0.2, pitch 0.26, aimed at the Drifter's middle, which sits at 60 % across on wide screens (56 % on phones) and is 0.42 of the height (`min(0.42, 0.3 × aspect)`).
- **Sizes:** the Cap Cairn stands 1.485 units tall (90 % of D-102's 1.65) and the Drifter 3.52 (110 % of 3.2, `openingHeroHeight`). The camera distance is still framed for 3.2, so he reads 10 % larger on screen; the anchor follows his new middle.
- **Kept:** D-105's title area, warm side light, shadows and the Start hand-off. The silver toggle is still the next step.
- **Supersedes:** D-105's placement, camera angle and crater band.
- **Affects:** `render/models/openingParade.ts`, `ui/OpeningTitle.tsx`, `tests/openingParade.test.ts`.

## D-107 — See whether a friend is home, sit with them, and let the world wait

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16: friend list (`friends/{key}`, added by name, no reply needed, up to 20; opens that home straight from the visit dialog), presence heartbeat and the visitor's "here / where / sitting" badge, the visited world frozen (no robots, no clock), and `presence/{key}` rules. Sitting together and the album are not built. The new Firestore rules must be deployed before presence is written.
- **Context:** *Visit other worlds* loads the last save. That save has planets, residents and a clock, and no line for where the owner is standing or whether they are in the world. The author wants the visit to show the owner, to sit with them and look at the stars, to keep friends and go straight to a friend's home, to keep photos taken at a chosen angle, and to have robots and the world clock wait until the owner is back.
- **Decision:**
  - **Online, and where.** A visit shows whether the owner is in their world, and where: in orbit, or on which planet, and on the ground whether they are sitting. A fresh heartbeat means they are here. The save's last-written time is not "online."
  - **Together on the ground.** After landing on the same planet, the visitor and the owner can sit and look at the stars, and walk the visit together. Each person is drawn from their own presence. The local visitor guide is a separate figure.
  - **Friends.** A friend list. Adding a friend opens their home directly, without picking that world out of the public list.
  - **Album.** Photos of a world. The angle is adjusted, then the photo is taken.
  - **The world waits.** While the owner is not in the world, robots do not work, and the world clock does not advance. The clock starts again when the owner comes back. A visitor walking the saved world does not start the owner's robots or clock.
  - **Where it is kept.** Presence, the friend list and photos sit beside the world. They are not fields inside the gzipped save (`games/{key}` and `games/{key}/parts`). Only the owner writes that save. Each person writes only their own presence.
- **Why:** The save is a heavy snapshot, written when someone saves. Online, location, friends and photos change on another rhythm. Keeping them beside the save means a guest can be seen without being able to rewrite someone's planet.
- **Not settled:** real accounts stay with roadmap P2; the typed name is still the only key. How a friend request is accepted, and which store holds the photo bytes, are still open. Sitting and "which planet" can be a small presence record read every few seconds. Watching someone walk wants a live listener; that choice waits until this is built.
- **Affects:** design §3.1, spec SOC-01–07, roadmap P10. Extends D-103. Slice 1 code: `systems/presence.ts`, `ui/OwnerPresence.tsx`, `tests/presence.test.ts`, `firestore.rules`; a visit gates `BackgroundRunner` and `MinerRunner` in `App.tsx`. Presence is polled every 6 s and sent every 15 s; a record older than 45 s means away; leaving writes the epoch because the rules do not allow deletes.

## D-108 — Click a place on the map and stand there

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16 (map click, orbit markers and "Land here" removed). The corner globe (D-092) is still not built, so only the map takes this click today.
- **Context:** Orbit draws a handful of glowing landing markers, and a click on one puts the Drifter there (D-029). The world map marks the same few sites. Choosing one selects it; a second control, "Land here", then confirms. The author wants that second step, and those marked sites, gone.
- **Decision:**
  - **No marked landing points.** Orbit does not offer landing markers to click. The world map does not mark the sampled sites, and it does not grow a teleport control or a "Land here" button from a click on one of them. The site list and the Landing sites layer go with them.
  - **Hover, then hold.** Hovering a place on the world map or the orbit planet asks "Landing here?". Holding the button 0.8 s crosses to that point; a click alone does nothing. Amended 2026-11-16 by the author.
  - **Ground that can be stood on.** Missing ground or ground that is too steep refuses, and the Drifter stays where they were. That is the check the map already uses.
  - **What stays.** The map remains the survey of terrain, resources, plants and robots, and it still marks where the Drifter is. The opening arrival from setup is its own scene and is not this click. A spaceport is still a place in the world; it is not a pin that must be selected and confirmed. The corner globe (D-092), when it is built, uses this same click instead of marked sites.
- **Why:** The player chooses the spot by pointing at it. A short list of sites, then a second button, asks them to land where the game already picked.
- **Affects:** design §7.5 and §10.1, spec GO-01–04, GLO-02 and GLO-04, roadmap P9 and P11. Supersedes the marked-site half of D-029 and of D-092. Code: `WorldMap.tsx` (click → `onLand(direction)`), `App.tsx` `land`, `exploration.ts` (`findLandingSites` and `LandingMarkers.tsx` deleted). The refusal reuses `landingQuality ≤ 0.13`, shown as a notice in the map. The spaceport is no longer a landing pin.

## D-109 — A broadcast is a dashed line with a pixel train

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16 in `views/SignalView.tsx`. Chosen by the author from a live picker of five, then three, variants. Not yet seen in a browser by the agent.
- **Context:** The broadcast animation (flash, wavefront, spinning tick ring, echo) read as ugly, heavy and amber.
- **Decision:**
  - A broadcast is a **fine dashed 1px line** growing up the antenna's normal (about 4.4 units, 75% of `signal.pulseSeconds`), with a **five-pixel train** at its head, **three-pixel nodes** that light at each whole unit the train passes, and **four pixels opening** around the lamp at the start.
  - One pale tint (`#dcefff`), additive blending, 1px lines and 3px square points only. Brightness is vertex colour; there are no textures, glows or rings.
  - Reduced motion keeps the same drawing over one second.
- **Rejected:** Hairline rings (too plain, no digital feel); HUD ring and wire dome (interface-like, dense); scattered Pixels (too loose); Dash rails (side rails and cross ticks, too busy at distance); Pixel lanes (tidy but stiff); the old amber rings.
- **Why:** Light and digital matches the voxel look; the dashes give a direction and the pixels give the data feeling without covering the planet.
- **Affects:** `views/SignalView.tsx`. No tuning change; `signal.pulseSeconds` still sets the length.

## D-110 — Autopilot chooses work over the whole planet

Replaces the fixed sector ring of D-043. A Miner goes to the nearest unmined mineral, a Gardener to the flattest sowable ground and a Rigger to the sowable ground farthest from the planet's centre, each over the whole planet; the robot's work area is then a small disc around that spot. Builders survey the planet each round, queue the five areas with the largest deviation (fill depth or bump height over the local median, patch requests and unanchored mounds first) in that order, and survey again when the queue is empty. A Builder never retires; with nothing to do it waits and surveys again. Tests AUTO-03, AUTO-05, AUTO-11.


## D-111 — The natives' manual becomes six archive plates

- **Date:** 2026-11-16
- **Status:** accepted; built 2026-11-16, checked in the game, and on a throwaway test page (not kept) for all five species. Replaces the single scrolling page of D-097. The words and the first-landing flow of D-097 are unchanged.
- **Context:** The manual was one long panel with a small three-variant stage. The author wanted it paged, with a picture on every page, and in the game's own look. Three families were tried as live previews (an old geology plate, a company registration form, the game's own handbook panel); the author chose the plate. The other two and the clay-notebook trials are not kept.
- **Decision:**
  - **Six pages, one plate each:** Portrait, Character, Story, Satisfaction, Emotions, Variants. Each has a stage of the game's real clay residents (not drawings) on graph paper. On the pages that open with a single figure or the three variants the figures stand a little above the frame, so they break out of it. Text is still read from `content/residentGuide.ts` and nothing is reworded; the variant counts and the colour chips (tap one to try it on all three) are kept.
  - **Look:** hairline frames, plate numbers and a scale bar, a thin scan line that wipes each page in, page numbers centred under the page with Prev and Next at the edges. Type is the game's two faces, Bricolage Grotesque and Outfit; colours are the game's paper and graphite with one muted accent per species.
  - **Stages hold the whole motion.** `scripts/measureManualReach.ts` plays every action of every species (and the startle) at the game's largest size and writes how far each reaches to `ui/manual/reach.ts`. A stage takes its height from what its figures need and is framed on that, so a hop, a patrol or a collapsing stack never leaves its canvas; a page is as tall as its own content. `tests/manualReach.test.ts` fails if an action is missing from the table; rerun the script after changing a body or an action.
  - **One WebGL renderer for all stages** (`ui/manual/slotRenderer.ts`): each frame it draws every stage into its own 2D canvas, so a page with five stages still adds a single WebGL context. Under reduced motion the stages move only briefly after opening and after a click.
- **Checked:** no figure touched its canvas edge for any species on any page over about fifteen seconds of play; the page-number bar sits on the page's centre line.
- **Not done:** the Satisfaction page's two figures play the first and last emotion, which only suggests up and down.

## D-112 — Connect mutually discovered planets with shared funds

- **Date:** 2026-11-18
- **Status:** accepted; not implemented. This entry records the next transport rules; runtime still requires visited endpoints and purchased spaceports.
- **Decision:** the player can establish a bidirectional interplanetary route when both planets have discovered each other and the shared account can pay the route's construction fee. A discovering B alone is insufficient: B must also have discovered A. Charge the construction fee once when the route opens.
- **Keep the conditions simple:** neither a personal visit to either endpoint nor a separately built spaceport is required. Remove the spaceport purchase and its ₡40 fee. Materials, population and resident travel quotas are not route-building prerequisites. The route's exact construction price remains open.
- **Discovery gap:** current signal responses describe one-way discovery. Define and implement the reciprocal discovery state and how the second planet discovers the first; do not treat a single response or a parent/child seed relation as proof of both directions.
- **Arrival place:** opening a route provides the stopping/arrival function at its endpoints. The form of that place is still to be designed: a station, a small stop, a platform or another visible arrangement. Decide its location, terrain support and passenger boarding/step-down together. Removing the purchase does not decide the station's appearance.
- **Train design:** design the interplanetary train itself, including its silhouette and scale, passenger/cargo arrangement, how it reads in the system overview, and its surface approach, stop, boarding and departure. Existing train and platform models are the current implementation, not the approved final design.
- **Related discussion, still open:** replace manually set visitor/away caps with automatic travel scheduling; simplify belonging around species personalities. The suggested 45-second service interval, three seats, exploration lengths and three-wish formula are proposals only. Decide and test those rules separately before implementing them.
- **Supersedes:** D-067 / LOG-01 and LOG-10's visited-endpoint and purchased-spaceport prerequisites in the accepted design. Existing completion records describe the old implementation. D-091's arrival behavior remains the starting point for presentation design.
- **Affects:** spec §4.23, roadmap P12, `systems/signal.ts`, `systems/logistics.ts`, `systems/diaspora.ts`, `state/planets.ts`, train/spaceport models and views, and `ui/LogisticsPanel.tsx` when implemented.

## D-113 — The Star Poacher and the prison cart

- **Date:** 2026-11-18
- **Status:** accepted for the parts marked Decided in [poacher-brief.md](poacher-brief.md); the rest is proposed or open there. Built 2026-11-18 (phases 1–3 and the record card, placeholder shapes); tests pass; not yet played.
- **Decision:** add one recurring character, the Star Poacher, who looks for resource sites on any planet that no player or robot has dug, goes there, and digs through the real ore and terrain systems so the pit and the loss are real. He can be caught two ways: a patrolling metal creature spots him and calls a prison cart that takes him away and then returns to its rounds, or the player catches him on a planet. His record (where he came from, which planets he has visited, what he took on each and how much, what he carries now) is built from real events and keeps growing across planets; cumulative history and carried goods are separate.
- **Why:** a thief who changes the ground gives the Sentinel and the player something to do about the world, and a record that follows him between planets gives the system a story the player did not author.
- **Constraints:** a stable id; reuse pathfinding, resource detection, digging, interaction and saving; one target never gets two carts or two catches; a site the cart cannot reach has a defined handling; the first version proves only *appears → finds a resource → digs and records → is spotted or caught → the cart takes him*.
- **Confirmed 2026-11-18:** the player's catch also calls the cart; exactly one poacher per saved world, id `poacher-0`; "patrolling" means a Nut Sentinel's existing standing and wandering plus a sight check, so a planet with no Sentinel has no patrol catch; after a catch, goods taken on this planet this stay return to it and goods from other planets are confiscated and stay on his record.
- **Also confirmed 2026-11-18:** once caught, the cart takes him to outer space, and after a while he appears on the planet with the most undug resources across the whole world (ties to the smaller seed).
- **Also confirmed 2026-11-18:** the capture is a scene and plays only while the Drifter is on the planet's surface near him; otherwise it is held, announced on the planet board, and plays on arrival; leaving pauses it. The world map becomes a small live map in the side rail that enlarges to the middle of the screen; the other rail buttons become icons only.
- **Changed 2026-11-29:** the player no longer catches him by hand. The card's action is **Call a Sentinel**: the nearest Nut Sentinel that can walk to him comes, holds him for the cart, and walks home; where none lives or none can get there, the cart brings one, which steps down to hold him and rides back. A Sentinel (patrolling or called by nobody) recognises him only once he has started digging on this stay (brief Q14), so he is caught at it and his record is never empty. The line of sight follows the ground (PT-008).
- **Added 2026-11-29 (scene framing):** a poacher scene on the surface (after landing by his marker, until the player walks; a called Sentinel coming or holding him; him held for the cart) is framed by the camera instead of followed: the Drifter shrinks to 0.72 and turns to watch, the camera is solved by projection so every actor and the Drifter are in the picture and nobody is hidden, and walking hands the camera back. A called Sentinel keeps coming while the Drifter is away and holds him where he stands, like a patrol, until the Drifter comes to watch.
- **Proposed, not decided:** chance of appearing; digging speed; how long he stays in space; when the record can be read. Recommendations are in the brief; none is a rule.
- **Open:** final numbers, names and looks, any display on the System overview, a real Sentinel patrol route, a cart station.
- **Finding that shaped the wording:** the code has no patrol. The Sentinel's beat exists only in the lore and one animation, which is why "patrolling" is read as above. A real beat remains a later feature.
- **Affects:** spec §4.33 (POA), roadmap P13, `tools/collector.ts`, `systems/simulation.ts`, `views/ResidentsView.tsx`, `systems/fieldVisit.ts`, `state/planets.ts`, `systems/saveGame.ts` when implemented. Does not change D-066's inventory rules or D-091's diaspora; he is not a `Resident` and does not travel on trains.

## D-114 — The warehouse, the station, and what the Star Poacher takes in Auto

- **Date:** 2026-11-29
- **Status:** accepted by the author; built 2026-11-29: mechanics, the pilferer and the containment rover, and the five material stations, all from `docs/stations-trains.html`. The warehouse has no look yet (it is marked on the map only).
- **Problem:** in Auto (Autopilot) the Miners collect every site before the Star Poacher reaches it, and ore is sold the moment it is dug (D-039), so he found nothing to take and left (PT-008). D-113's rule "only what nobody has dug" left him nothing on a worked planet.
- **Decision (the author's words, 2026-11-29):** add a warehouse. The robots get one more action, carrying to the warehouse. The Rigger, which raises the signal towers, also builds the station and the warehouse. Where ore is still in the ground he goes for it first, because fewer eyes are on the field; where none is left he steals from the warehouse.
- **Settled with it:** the warehouse holds both ore and the planet's materials. Ore is no longer sold the moment it is dug once the warehouse stands: it waits there until the company's freight takes it, and he steals ore first, then material. A Miner flies back once per site (after each site it has dug). The Rigger builds the station first, then the warehouse, both at the spaceport spot (the warehouse beside the station), then goes back to antennas. Before the warehouse stands everything is as before.
- **Also from the design page:** he waits beside the warehouse while a robot at work is near it ("he waits for the robots to go"), playing a rock. A robot parked there with nothing to do does not count: once the ground is empty the Miners park at the warehouse, and counting them would mean he never steals (seen in the browser, 2026-11-29); the rover is the page's containment rover (six wheels, one eye, beacon, a pod whose hatch folds down into a ramp, a round window); he walks up the ramp himself and sits behind the window. The rover is 0.62 long, so it stops beside him (0.42 from his middle) instead of on him.
- **Where the station goes (confirmed with the author, 2026-11-29):** not the seeded spaceport spot any more. The Rigger puts it on the flattest open ground: over the whole planet under Autopilot, inside its own area in Auto with areas the player set (Manual runs no robots, so builds nothing). Flattest means the pier's posts stay shortest and the ground leans least from the planet's radius (at most 0.35 rad), and it keeps 0.25 from residents' homes. Its rail lies along the flattest direction there, with up taken from the ground itself, because on a donut or an apple the radius can run along the ground: the seeded spot on `1380/signal-3` (a donut) stood the plastic station on its side. Trains, step-downs, the cart and his landing use the station once it exists.
- **Smaller (the author's request, 2026-11-29):** the stations are drawn at 0.12 world units per page unit instead of the page's 0.2 (the pier is 0.94 long, not 1.56); the Drifter is 0.32 tall instead of 0.38, still taller than any resident.
- **Its ground stays clear (the author's request, 2026-11-29):** from the moment the ground is chosen, nothing is sown, spread or raised on the station's ground (pier, cargo side, ramp) or around the warehouse, and what stood there is cleared. Antennas are kept off it too.
- **On the map:** the station (an amber bar) and the warehouse (a small house) are marked on the small and the large map from the moment their ground is chosen; dashed until built.
- **Proposed numbers:** build 180 ticks each; unload 20 ticks; the freight every 6 world hours; he waits up to 1800 ticks, steals for 90 and carries off up to 3 ore and 30 units of the most plentiful material. All to tune by playing.
- **Open:** the station's look per material (`docs/stations-trains.html` has five), the warehouse's look (no design yet), how the station relates to opening a route (D-112, P12), whether the freight is a visible train, and a planet-board line when he steals or when the freight calls.
- **Supersedes:** D-039's "minerals sell on delivery" once a planet's warehouse stands (until then it holds); D-113's "only what nobody has dug" (he still prefers it).
- **Affects:** spec §4.33 and §4.34 (DEP), roadmap P14, `systems/depot.ts` (new), `systems/miner.ts`, `systems/placer.ts`, `tools/collector.ts`, `systems/poacher.ts`, `render/models/poacher.ts` (new), `views/PoacherView.tsx`, `tests/depot.test.ts` (new).

## D-115 — The Water planet is removed

- **Date:** 2026-11-30
- **Status:** accepted (the author's request, 2026-11-30); done the same day. 347 tests pass and the build succeeds.
- **Context:** the D-087 commit (2026-11-15) set `tuning.water.chance` to 0 without a decision entry, so no ocean has been generated since, and the Glassfin was never one of the five active residents (`tuning.residents.activeKinds`). Saving (D-103) came later, so no save holds an ocean, a mound, a platform or a Glassfin. What was left was code that only a test fixture switched back on, a Builder job, a transport veto and a planet-board line that could never be reached, and documents that still described an ocean in play.
- **Decision:** remove the Water planet and every design that existed only for it.
  - **Planets.** `PlanetConfig.water`, the `${seed}:water` draw, the 0.30 core-radius cap, `PlanetWorld.waterRadius` and `PlanetWorld.washAway` are gone; `visibleRadius` is the core radius. With the chance at 0 the cap never applied, so no seeded value moves.
  - **Glassfin.** The species row, its habitat (`aquatic`), its temperament, its body and the swimmer simulation (territories, depth fit, diving) are gone. `ResidentKind` has nine kinds.
  - **Mounds and platforms.** `RunState.mounds`, the Builder's `platform` job, the patch's `anchor` flag and the erosion of unanchored ground are gone. A patch (D-069) is a material patch only. `isSuitable` and `isSowable` no longer take the patches.
  - **Vetoes and messages.** Shipping no longer checks water; the ground graph, footprints, homes and plants no longer test for it; the robots' "everything here is under water" line, the ocean line in the system overview and the planet board's "No native residents live in this ocean" are gone. The Star Poacher's planet list no longer excludes oceans.
  - **Files.** `systems/water.ts`, `views/WaterView.tsx` and `tests/water.test.ts` are deleted; the brief moves to [archive/water-brief.md](archive/water-brief.md).
- **Kept on purpose:** `PlanetWorld`'s original-shape field (scar and elastic ground use it); the clay residents' "water nearby" TODO (D-096, an event near a home, not a planet); the brief [Tiny_Dent_Gameplay_Update_Spec.md](Tiny_Dent_Gameplay_Update_Spec.md), which is the author's source text.
- **Why:** dead code still had to be read, typed and tested around (every seed scan in the tests filtered oceans out), and the documents promised a slice the game no longer has.
- **Supersedes:** D-073 entirely; the Water half of D-071. Spec WAT-01–15, WAT-T1–T9, ECO-03–06 and PAT-05 are removed; roadmap E7 is closed as removed.
- **Affects:** `world/planet.ts`, `config/tuning.ts`, `content/residents.ts`, `content/species.ts`, `render/models/residents.ts`, `state/runState.ts`, `systems/` (builder, comms, diaspora, footprints, logistics, migration, patches, placer, poacher, residents, satisfaction, simulation, structures, system, traffic), `graph/surfaceGraph.ts`, `tools/terrainTool.ts`, `views/ResidentsView.tsx`, `views/SystemWorlds.tsx`, `ui/PlanetBoard.tsx`, `App.tsx`, `ArrivalPerfApp.tsx`, the tests that filtered oceans, spec §4.25, §4.27, §4.28, roadmap E6/E7, tuning, design §7.8, README, procedural-system §6a, poacher brief Q3/Q13.


## D-116 ? Activate a route once, then run it automatically

- **Date:** 2026-11-30
- **Confirmed by the author:** the player enables each route once, like robot Autopilot; both physical stations must be built before trains run; the default visitor limit is four.
- **Implemented:** route activation reads `depot.stationBuilt` at both ends, rather than the obsolete purchased-spaceport flag. No separate station purchase. Open routes dispatch eligible residents and requested materials on the existing logistics clock. Pause returns in-flight manifests under LOG-06; resume reuses the route and charges no second construction fee.
- **Implementation defaults:** outward limit also starts at four; existing prices and the 120-tick demand check are retained. Residents still choose better destinations through the existing species rules; no empty scheduled trains are invented. Limits remain editable. Old saves adopt four where the old travel limit was zero; subsequent explicit zero limits persist.
- **Freight:** both warehouses must be complete. Unfulfilled resident material requests create demand for habitat patches. Local stock and inbound cargo cover demand before new freight is booked. Sources keep material needed by their own residents; connected suppliers are tried by travel time, then seed. Missing stock, money or infrastructure waits for a later check. Warehouse ore sales remain the separate company-pickup system.
- **Still pending:** reciprocal discovery and unvisited-world infrastructure from D-112; importing the HTML train model and full waiting/boarding/arrival/departure scenes; fixed service intervals and simplified belonging. The existing arrival animation is unchanged. The material-station prerequisite supersedes D-112's automatic stopping place on route purchase.
- **Validation:** logistics, diaspora, freight, migration, patch, road and save regression tests; production build. Visual playtest is still required.


## D-117 ? Guide the first discovery beyond the home world

- **Date:** 2026-11-30
- **Confirmed by the author:** when the first other planet is discovered and System overview becomes available, begin the second tutorial: open Overview, enable automatic interplanetary transport, select the second planet to read its basic information, then hold to enter it.
- **Implemented:** four short cards highlight the actual Overview control, Auto dispatch control, target planet label and Hold to travel control. Opening the view, enabling dispatch, focusing the recorded planet and arriving there advance the guide. Releasing a hold early does not finish it. Closing Overview or clearing focus restores the relevant prompt. Skip and completed progress are saved in run-global logistics state, so travel and loading do not restart the tutorial. Owner play only; the first arrival guide and modal/surface views suspend this guide.
- **Automatic dispatch:** the Overview transport panel offers a real on/off button, available before stations exist. It schedules only enabled routes with completed stations; freight still requires both warehouses. New runs start off; enabling a route also enables dispatch. Old saves without the setting preserve their automatic transport. Switching dispatch off stops new scheduled departures without cancelling shipments already in transit.
- **Discovery refresh:** signal changes refresh the known-world list while still in orbit, so the guide starts on discovery rather than waiting for Overview to have been opened.
- **Validation:** tutorial transition and persistence tests, transport-toggle regressions, production build. Browser visual verification was unavailable because the browser host could not connect and native window capture failed on a minimized window.


### D-117 presentation update ? 2026-11-30

- The author requested the first guide's hand-drawn style, dimmed nonessential areas, and exclusive interaction with Skip or the current step's target.
- The discovery guide reuses the rough paper outline, mustard shovel progress marks and shovel gesture. A viewport shade exposes only the active control; the planet information card also stays legible during the travel step, with its controls blocked.
- Selecting the second world uses a transparent, accessible button projected onto that world's screen circle. This allows the tutorial to block the entire canvas, including other planets, while retaining the requested planet-selection action.
- Pointer, touch, wheel and keyboard capture prevents unrelated game actions. Tab cycles between the target and Skip; Enter/Space still reach the real hold-to-travel button. Input remains locked during camera transitions, and listeners and focus restore on Skip, completion or suspension.
- Automated interaction tests cover blocked controls, allowed descendants, press/release keys, focus, Tab and cleanup. Browser visual verification remains pending.


### D-117 input correction ? 2026-11-30

- The author reported a stuck cursor and clarified that dimmed areas should still support scrolling; only unrelated activation is blocked.
- Root cause: the capture listener stopped `pointermove`, preventing the global ShovelCursor from following the mouse. It also stopped release and wheel events, and the transparent SVG blocker intercepted background gestures.
- Removed the SVG hit-test blocker. The shade remains visual only. Cursor movement, release/cancel, native scrolling, wheel and right-drag camera motion now pass through. Unrelated clicks and control presses remain blocked, as do game shortcuts. Background primary canvas presses do not start hold-to-land. Scroll events realign the spotlight.
- The regression test now checks cursor movement and release delivery, wheel/touch passthrough, camera dragging, blocked background activation, held Enter/Space, Tab focus and cleanup.


### D-117 target-following cards and direct instructions ? 2026-11-30

- The author requested cards that move with the lesson and copy that immediately explains the interface, the required action and the result.
- Cards now anchor beside the current control instead of alternating between fixed screen positions. Overview and dispatch sit beside their respective sidebars; planet selection sits beside the target planet; travel sits beside the hold control. Placement follows camera motion, page scrolling, viewport resizing and text resizing, choosing another side when needed to avoid the target and planet information. A hand-drawn arrow connects the card to the action. The first guide's paper and shovel styling remains.
- Copy uses a short interface title, a bold imperative and a brief result: open System overview to see discovered planets/routes; enable Auto dispatch for automatic transport when stations/routes are ready; select the new planet for material/terrain/mineral/resident information; hold to travel and explore. Labels remain in the existing English UI language.
- Regression tests cover each anchor, following a moving target, narrow viewports, avoiding the information card and arrow geometry. Pointer and scroll behavior from the previous correction is retained. Visual browser verification remains pending.


### D-117 eligibility correction ? 2026-11-30

- The author confirmed this guide is only for players who have never visited a second planet. Discovering third or later planets must not start it again.
- Eligibility reads the registry's visited-planet list, not the number of discovered signal worlds. The first unvisited discovery can start the guide while only the home world has been visited. Visiting any second world hides and completes it immediately, including when the player bypassed the tutorial's selected destination.
- Older saves with two or more visited worlds do not start the guide. Unfinished saved tutorial progress in those worlds is retired; completed and skipped progress stays completed.
- Tests cover first discovery, multiple discoveries before travel, second-world arrival, later worlds, old saves and skipped progress.

## D-118 — The warehouse gets its look: a small shed first, expanded into an ore bank

- **Date:** 2026-11-30
- **Source:** docs/warehouse.html is the only reference for shape, colour, size, part positions, motion, timing and text. Built step by step at the author's request; this entry grows with each step.
- **Confirmed by the author (step 0):** the model's +z faces the station along `frame.across` and its x runs along `-frame.along`, as the station does (`along, up, across` is left-handed; `+along` would mirror the model and its sign text). The large warehouse's material shelf therefore stands at the rail's `-along` end. The warehouse's cleared ground gets a frame-aligned rectangle covering both sizes (like the station's), with `warehouseClear` raised to 0.2 as the round minimum. The Rigger hovers over an expansion at the page's `H = (0, 6.0, 0.2)` in its scene units (U = 0.12, not multiplied by K): 0.72 world units above the ground.
- **Step 1, the two models:** `render/models/warehouse.ts` ports the page's `buildShed` (small, SECURE STORAGE) and `buildSilo` (large, ORE BANK) part for part, with `hazard`, `plate`, `gem`, `oreCrate` and `bale`. The same model on every planet; only the bale colour and finish (and the small one's three material lamps) follow the planet's material. One model unit is `tuning.depot.warehouseScale` = 0.15 world units (the page's U = 0.12 times K = 1.25). Clay comes from the game's `kit.clay`, company parts use the page's smooth `T_` lumps, as in `render/models/station.ts`. The flat pad stands on the lowest of its four corners. `setStock(ore01, materialSlots)` and `intake(k)` follow the page. Signs redraw once Audiowide and Outfit have loaded; the game registers Outfit as 'Outfit Variable'. Dev-only `warehouse-board.html` stages both as the page does, for comparison.
- **Seen against the page:** geometry, proportions and parts match from the page's near and orbit views. Two differences come from the game's shared clay material, not the port: the clay bump pattern looks coarser at the warehouse's small scale (the station shares this), and the game's clay ignores the 'glossy' finish's lower roughness (0.62 instead of the page's 0.35). Both are left for the author to decide.
- **Step 2, in the game:** `views/WarehouseView.tsx` draws the warehouse once it is built (and while the Rigger builds it, rising out of the ground as the station does); the Rigger's warehouse job builds the small one. `depot.warehouseSize` is new (`'small'` or `'large'`); a save without it reads `'small'` (`warehouseSizeOf`).
- **Ground (confirmed by the author, step 2):** on these small planets the warehouse's ground leaned 18 to 33 degrees from the station's up, and its pad's corners differed by up to 0.31 world units (the small one is 0.21 tall). The author chose all three remedies:
  - *Site:* every heading the station could take is also judged by how uneven the warehouse's pad would be behind its cargo side, so the station turns toward flatter warehouse ground.
  - *Orientation:* the warehouse has its own frame (`depot.warehouseFrame`): up is a plane fitted to its pad's ground, x still along the rail. Older saves work it out from the station's frame.
  - *Levelling:* when the Rigger starts on the warehouse (its first tick of work), the pad both sizes need is flattened to that plane (`levelWarehouseGround`; `tuning.depot.levelRadius`, `levelStep`, `levelPasses`), leaving the station's own ground alone. It costs nothing and gives no material. The levelled pad is then protected like the station's ground (no digging, brushes or settling), so the expansion never levels again. Measured on the five sample planets, the pad is level to within 0.024 afterwards; the remainder is at the small one's front corners, which stand on the station's own (unlevelled) ground.
  - Ground under the warehouse is read between voxel samples (`smoothGround`): the samples are about 0.1 apart, half the small warehouse's height.
  - `warehouseClear` is 0.2 (was 0.12), and a frame-aligned rectangle covers both sizes' ground (sign, shelf, belt), from the moment the ground is chosen.
- **Confirmed by the author after step 2:** the fur shells growing over the levelled pad on the fur planet are fine (no shearing). The warehouse leaning 13 to 35 degrees from the station's plane on small planets is accepted. Saves from before D-118 get the warehouse's own frame the next time the depot steps, and a warehouse already standing (or under way) has its pad levelled then, once.
- **Step 3, stock you can see (capacities confirmed by the author):** `tuning.depot.smallCapacity` = 12 and `largeCapacity` = 24 ore (1 : 2, as the page's CAP), to be tuned by playing. `warehouseDisplay(state)` turns `warehouseGoods` into what the model shows: ore as a share of the standing size's capacity, and the bales in three steps of `materialShown` = 200 units (0; 1 to 33%; 34 to 66%; 67% and more), which only changes the drawing. The small one lights ceil(6 x share) ore lamps and shows as many crates; the large one raises the heap in its sight glass by 0.05 + (Y1 - Y0 - 0.15) x share and shows the peek in its intake from 11/12 full (the page's one step short of full; 22 of 24). The view updates the model when either number changes.
- **Step 4, a Miner unloading (option A confirmed by the author):** `unloadTicks` is 48 (was 20), the page's 1.6-second unload. The Miner flies at its usual height toward the warehouse, then straight to the page's `D.hover` (`warehouseHover`: over the small one's hatch, 2.79 model units up and 0.55 back; over the large one's intake, 4.65 up), and unloads there. The model follows the page's intake curve: 0 to 0.4 over the Miner's last 0.6 world units in, 0.4 to 1 while it unloads, 1 to 2 over 2 seconds after; the small one's hatch opens and shuts, the large one's four landing lamps light one by one and blink. Three ore lumps fall from below the Miner into the opening from 25% to 75% of the unload, as the page's second segment. The page's lamps stay lit after its sequence ends (it calls `intake(5)`); here they go out once the 2 seconds after are over, so they show an unload rather than staying on from the first one. The game's Miner model is used unchanged.
- **Step 5, full and expanded (the new rule; the two open questions confirmed by the author as proposed):**
  - The small warehouse is full at `smallCapacity` ore. The depot is then marked `expandPending`, and the first working Rigger takes a new job, `'expand'`: it leaves its antennas, flies over at its usual height, then straight to the page's H (0.72 world units above the warehouse), works for `expandTicks` = 180 (the page's 6 seconds; its 'work' state spins the head and blinks the lamp), sets `warehouseSize` to `'large'`, and goes back to its antennas. Expanding costs nothing but the Rigger's time. Ore and materials are unchanged by it. The large warehouse is never expanded.
  - A Miner unloads only as much ore as there is room for (materials always go in). With ore and no room, it waits beside the warehouse (`'waiting'`, shown as "Waiting for room"), on the side away from the large one's shelf and clear of the scaffold, keeping its ore, and unloads once there is room again (expanded, or the freight came). Nothing is lost or sold meanwhile. The freight keeps calling during an expansion.
  - The expansion plays the page's SEQ.expand on the job's progress: scaffold posts and amber rings rise (0 to 15%) and come down (90 to 100%), the small one folds down into its pad (12 to 45%), the large one rises from the same ground, only along y (40 to 92%), and dust the colour of the page's ground puffs up until 92%. Both show the same goods against their own capacities while it plays.
  - Saved with the run (the whole depot record is saved): `warehouseSize` and `expandPending`; older saves read small and not pending.
- **Step 6, the Star Poacher at each warehouse (both proposals confirmed by the author):** the D-114 rules are unchanged; only where he stands and how the taking looks follow docs/warehouse.html. His way to the warehouse now ends where the page has him steal (`warehouseSteal`, `warehouseStealSpot`): round the small one's corner (the page's `mid`, its scene units divided by K) to its back wall at (-0.43, -1.62), facing the station; or by the large one's lever at (0.62, 1.0), turned -2.2 radians. His last step is set on the ground as all his steps are, so he stands within about 0.02 of the page's point. `stealTicks` is 108, the page's 3.6 seconds (was 90). On the steal's progress:
  - Small: the loose flap lifts (5 to 20%) and drops back (82 to 92%); he pushes 0.62 model units in, squashed to 0.65 of his height and a little lower (20 to 38%), comes back out (58 to 76%), holding it from 47%.
  - Large: he pulls the lever down with one arm (10 to 35%), the gate opens (20 to 40%), what he takes rolls along the page's arc into his arms (38 to 62%), he hops (62 to 75%), and lever and gate go back (75 to 95%).
  - Stealing material (when there is no ore), the same motion; he hugs a bale of the planet's colour, and at the large one a bale rolls out instead of an ore.
  - The pilferer model is the game's (render/models/poacher.ts), not the page's; its pose gained `squeeze`, `reach`, `hop` and `carry` (with `setBale`) for these motions. At the warehouse he no longer swings his pick.
  - The warehouse's stock changes when the steal ends, as D-114 has it; the page takes the crate away at 47%.
- **Step 7, the freight taking the ore (confirmed by the author as proposed):** the company's freight still sells all the warehouse's ore the moment it calls (D-114); it now also records how much it took (`depot.freightLoad`). The warehouse then shows it going for the page's 4.5 seconds from what it held, and only afterwards shows itself empty: the small one's shutter rolls up (0 to 15%), its crates slide out one after another toward the station (15 to 88%), and the shutter comes down (90 to 100%); the large one's gate opens (0 to 10%), the ore runs down the belt toward the station while its heap sinks to nothing (10 to 85%), and the gate shuts (90 to 100%). Only the warehouse's side is drawn, no train. Not played while an expansion plays.
- **Step 8, wrapping up (confirmed by the author):** on the maps the small warehouse keeps its little house; the large one is a graphite dot in an amber ring, as it looks from above. At the small one, what he takes is shown gone from 47% of his steal, when it is in his arms (the page's `setStock(ore - 1)` there; here the whole take, `warehouseOreTake`); the stock itself still changes when the steal ends. `docs/spec.md` DEP-05 and DEP-08 updated, DEP-10 (levelled pad, expansion, saves) and DEP-11 (Miners waiting for room) added; `docs/roadmap.md` P14 updated.

## D-119 — Cinematic Mode: a separate page that films the real game

- **Date:** 2026-11-30
- **Status:** accepted; implemented. Checked in a browser in dev and in a production build, and one export was played back. The five default storyboards are a starting point; the author has not yet tuned or watched them.
- **Context:** the opening animation, story pieces and the final presentation video need the game's own scene, cast and simulation on camera. They are made shot by shot, with camera moves that are planned first and then tuned by eye. Normal play must not change.
- **Decision:**
  - **A second page.** `cinematic/index.html` in the game build loads `src/cinematic/` and is served at `/game/cinematic/`; `/cinematic` redirects there in dev and on Hosting. The page never starts the game's session, saves or audio. It renders the game's own views on its own canvas: PlanetView, robots, structures, depot, residents, poacher, roads and atmosphere.
  - **One clock.** The shot time `t` (`src/cinematic/state.ts`) is the only time.
    - Each frame, GSAP's paused timeline is moved to `t` and the shot's Theatre sheet is set to `t`. The two are merged into a plain `Rig` (`src/cinematic/timeline.ts`).
    - The canvas uses `frameloop="never"`. One loop advances `t` and calls `advance()`, so preview and export render the same way.
  - **One writer per property.** Each channel (camera, fov, sim, drifter, lighting) has one owner:
    - `script`: GSAP, from the Inspector's from/to values and easing. GSAP gets tweens only for the channels the script owns.
    - `keys`: Theatre keyframes. Theatre values are read only for the channels the keys own.
    - A scripted camera moves on an arc round its look-at point, which itself moves from the first look-at to the last (`cameraAt` in `src/cinematic/model.ts`): the direction turns evenly and the distance changes evenly. With the planet's centre as the look-at, this keeps a time-lapse round the planet outside it. The first version moved in a straight line, so a time-lapse that turned 160° passed through the planet and lost it from the frame. Theatre keyframes on the camera still interpolate in a straight line. The edit camera also turns round the shot's look-at, so a close-up can be framed from near the subject.
  - **The Drifter in space** (for the opening, A01 in `docs/DENT_Final_Review_Storyboard_and_Script.md`). A shot's Drifter is on the ground (walks between two ground points) or in space (floats between two world positions).
    - In space its pose is read off the shot time (`clipStart` + t), so scrubbing and export give the same pose. The clip's own slow turning is damped to a quarter.
    - A scripted turn toward a point moves the head first, then the upper body, then the whole body (`drifterTurn`). The twist between them is limited: the upper body to about 34°, the head to about 57°. A turn may start before the shot (`at` < 0), so it carries across a cut.
    - Saving refuses a shot whose owner table is incomplete. Moving Theatre's playhead also moves the shared clock.
  - **Episodes.** An episode is a planet plus a strategy (Autopilot crew counts at tick 0), simulated with the game's `stepSimulation` at 30 ticks per game second.
    - A shot maps its time to simulation ticks (`sim.from` → `sim.to`, eased), so it can play in real time or as a time-lapse.
    - Shots of the same episode share one run.
  - **Planets are found by search, not by overriding the config.** `planetConfig(seed)` is read in about forty places. So the tool asks for a material, a shape and a size third, and takes the first `film/signal-N` seed that matches (`sim/planetFinder.ts`). The seed is stored with the episode.
  - **Scrubbing.** Every 1800 ticks:
    - the run is captured: the ground's exact density, wear and healing state (`PlanetWorld.captureSim`/`restoreSim`), the run state, and the clock, logistics and poacher record;
    - the derived navigation graph is rebuilt (`forgetNavGraph`).

    So a tick reached by scrubbing is identical to the same tick played straight through (CIN-04). Spare frame time pre-runs ("bakes") the episode.
  - **Theatre's editor only in dev.** Only the dev server loads `@theatre/studio`, which is AGPL and several MB. A build plays saved keyframes with `@theatre/core`, which is Apache-2.0.
  - **Saving.** Shots, episodes, the project order and Theatre's state are JSON files in `tiny-dent/cinematic/data/`.
    - A dev-server endpoint writes them (`cinematic/devServer.ts`, fixed file names only), and the build bundles them.
    - Every save also keeps a copy in localStorage.
  - **Recording.**
    - A clean view for screen recording: no interface, 16:9, letterboxed, full screen (`?clean`).
    - A frame-by-frame MP4 export: WebCodecs H.264 + `mp4-muxer`, 1920×1080 at 30 fps by default. It waits for the simulation on every frame. Each video frame is the 3D frame composited over the game's 2D sky.
- **Measured** with `scripts/cinematic-milestones.ts` on 2026-11-30, 30 game minutes per episode:
  - Everything visible happens in the first five minutes: station and small warehouse by tick 250–500, roads by tick 1440–2790, and 100 plants by about tick 3600 where plants grow.
  - No episode expanded the warehouse to the large one, and metal grows no plants.
  - The balanced plastic crew went bankrupt at tick 38040.
  - So episodes are 18000 ticks (10 minutes) long.
  - Speed: headless, the run steps at 1,100–5,700 ticks per second. In the browser, a whole episode bakes in about five seconds, and a 12-second time-lapse plays at about 24 fps with the editor open.
- **Rock episode is the home planet (the author's choice, 2026-11-30):** the first rock/sphere/small signal seed had relief 0.047, so it looked smoother than the rock the author knows from play. The home planet has relief 0.16. So the rock episode uses the game's home planet (`wish: 'home'`, seed `1380`, radius 0.34), which is the planet a player sees first. Measured on it: station by tick 309, warehouse by tick 506, 100 plants by tick 3323, and 400 plants (the cap) by 5 minutes.
- **Known limits:**
  - Robot debris and warehouse dust use `Math.random`, so those particles differ between exports. Everything simulated is identical.
  - Theatre sequences default to 10 seconds. For a longer shot, raise its sequence length in Theatre's editor before placing keys past 10 s.
  - The brief's Robots, Residents and Terrain Events rows are not separate Theatre tracks. Robots and residents are moved by the simulation and framed with the Inspector's Follow; the episode's actions are marked on the toolbar scrubber.
- **Why:** filming the real run keeps the video honest to what the game does. The episode and snapshot model lets each shot be made and remade on its own.
- **Affects:**
  - New: `src/cinematic/`, `cinematic/`, `scripts/cinematic-*.ts`, `tests/cinematic.test.ts`.
  - Game code, unused by the game: `src/world/planet.ts` (`captureSim`/`restoreSim`) and `src/systems/traffic.ts` (`forgetNavGraph`).
  - `src/systems/fieldVisit.ts`: a type cast, because `@theatre/core` declares a global `Object.entries` overload.
  - Build and hosting: `vite.config.ts`, `deployment/firebase.json`, `deployment/build.mjs`, `deployment/verify-hosting.mjs`.
  - Docs: spec CIN-01–CIN-08, roadmap P15.
