# Tiny Dent — Docs

The project is a **procedural sandbox where players freely reshape different planets**.

**Starting conditions → player choices and robot work → environmental change → resident responses → different planetary outcomes.**

![Hand-drawn system overview: planet generation (shape, material, resource distribution) feeds robot actions (Leveler, Rigger, Miner, Gardener), which change the environment that residents feel as satisfaction and answer with behaviour: hiding, moving, leaving, travelling and migrating to discovered planets](../../docs/media/design/system_sketch_full.png)

*System overview sketch: planet generation → robot action → resident feedback.*

## Start here

1. [design.md](design.md): the player's freedom, experience and design intent.
2. [procedural-system.md](procedural-system.md): how the causal chain works, including the first cave-dwelling species and persistent planets.
3. [roadmap.md](roadmap.md): what to implement next, starting with one resident response.
4. [spec.md](spec.md): exact requirements and future acceptance checks.

**Current implementation:** Autopilot mode (D-043), terrain tools, Miner/Gardener/Builder, plant/antenna behavior, operations with automatic mineral sales (D-039), surface exploration/atlas, planets retained across travel with a live 3D System overview (D-040), independently varied signal planets (D-041), cave residents that hide, return and relocate (D-042), planet materials that change how each world plays, with surface memory and digging sound (D-060–062), and the Quiet Drifter, the animated traveller who walks the surface (D-064).

**Cinematic Mode (D-119, built 2026-11-30):** a separate page at `/game/cinematic/` (dev: `npm run dev`, then `/cinematic`) films the real game shot by shot. It has five planet-and-strategy episodes, GSAP scripts and Theatre.js keyframes on one clock, saves to `cinematic/data/`, a clean 16:9 view, and frame-by-frame MP4 export. The default storyboards are not yet tuned by the author. See spec 4.35 (CIN) and roadmap P15.

**Recording frame (D-120, 2026-12-01):** `/game/?seed=1380&record` puts the scene alone in a 16:9 frame at the top left for screen recording (`?record=1080` for exactly 1920 × 1080), with the whole interface in a rail to its right; ` or F9 switches back to the normal layout.

**Technical sequences (D-121, D-122, 2026-12-01):** `/game/cinematic/?view=planet` (B01) generates the planet one variable at a time; `/game/cinematic/?view=crew` (B02) runs the four robots in turn on one work area of a real run, showing what each weighed and chose; `?view=planets` (B04) shows five planets and five crews in a row (D-127); `?view=breakdown` plays all four with a title page and a progress bar (D-128); `?view=residents` (B03) carries on to one resident's response to planting (D-125). Both put hand-drawn cards on the left and the real code on the right, and are meant to be screen recorded (`&clean` for the bare 16:9 frame).

**In progress (D-065):** the multi-planet ecosystem, six phases in order (Phases 1–5, material inventories, trains, creature passports with migration, Builder habitat patches and emergent roads, and the land half of Phase 6 (species as data) are built, D-066–D-072; the Water planet, D-073, was removed by D-115): material inventories, space trains, creature passports and migration, habitat patches, emergent roads, wider ecology. The brief is [gameplay-update-spec.md](briefs/gameplay-update-spec.md); progress is in [roadmap.md](roadmap.md) E1–E6. D-091 is partly built: automatic departures, caps, three-person tours, the train model, whistle and surface step-down are built; letters, cuttings and quarters remain planned. Playback and listening still need a playtest (roadmap P7). D-092 records the surface corner globe, and it is not built.

**Planned:** a person's playtest of S1–S6, low-end frame rate on fur and ice with full vegetation (SUR-14, D-087), the final resident body, compact accounting (OPS-01) and reload saves. D-107 records later visits that show whether the owner is home and where, sitting and walking together, a friend list, a photo album, and robots plus the world clock waiting until the owner returns (roadmap P10). D-108 records a click on the world map that stands the Drifter on that spot, without marked landing sites or a confirm (roadmap P11). D-113 records the Star Poacher, a thief of undug resources who is caught by a patrolling Nut Sentinel or by the player and taken by a prison cart (roadmap P13, [poacher-brief.md](briefs/poacher-brief.md)). Documentation changes do not implement these.

## Contents

Every file in this folder, by kind. Each kind has its own sub-folder, except the seven core documents, which stay at the top. File names are lower-case words joined by hyphens; documents are Markdown or HTML and are written in English.

### Core documents (this folder)

| File | What it holds |
| --- | --- |
| [design.md](design.md) | Why the game exists, the player's experience and the design pillars |
| [procedural-system.md](procedural-system.md) | A readable causal explanation; rules link to the spec rather than repeat exact schemas |
| [spec.md](spec.md) | Stable requirement IDs, current / planned state, algorithms and acceptance |
| [content.md](content.md) | Draft player-facing copy, labels and tone; drafts are kept apart from installed strings |
| [tuning.md](tuning.md) | Current runtime values, planned parameter responsibilities and real playtest evidence |
| [roadmap.md](roadmap.md) | Active playable slices, then the retained development history |
| [decisions.md](decisions.md) | Accepted and proposed decisions, with their reasons (D-numbers) |

### `briefs/`: feature briefs and implementation notes

| File | What it holds |
| --- | --- |
| [briefs/architecture-upgrade-proposal.md](briefs/architecture-upgrade-proposal.md) | Proposed phased terrain, collision, simulation and rendering architecture upgrade; AI agent execution gates (documentation only) |
| [briefs/gameplay-update-spec.md](briefs/gameplay-update-spec.md) | The multi-planet ecology, migration and emergent roads plan (D-065) |
| [briefs/system-view-brief.md](briefs/system-view-brief.md) | Implementation brief for the D-049 system-view redesign (built 2026-10-21) |
| [briefs/surface-brief.md](briefs/surface-brief.md) | The D-060 planet materials: table, rule readings, surface memory and rendering recipes |
| [briefs/poacher-brief.md](briefs/poacher-brief.md) | The Star Poacher and the prison cart (D-113): what is decided, what is proposed, the code to reuse, and four phases |
| [briefs/poacher-debug.md](briefs/poacher-debug.md) | How to see the Star Poacher in the game window: seeds, debug handles and traps |
| [briefs/clay-residents-todo.md](briefs/clay-residents-todo.md) | Events the clay residents' guide needs that the game does not have yet (D-096) |
| [briefs/world-systems-implementation.md](briefs/world-systems-implementation.md) | How the World Systems experiment reuses the game, and where its illustrative model begins |
| [briefs/world-systems-and-homepage.md](briefs/world-systems-and-homepage.md) | The World Systems article and the homepage redesign brief |
| [briefs/interface-redesign.md](briefs/interface-redesign.md) | System Overview visual trials and the creature fit review |
| [briefs/final-review-storyboard.md](briefs/final-review-storyboard.md) | The 3:30 final-review video: storyboard, shot tables and live script (Cinematic Mode, D-119) |

### `audio/`: sound design

| File | What it holds |
| --- | --- |
| [audio/background-music-design.md](audio/background-music-design.md) | The sound identity and the soundtrack mapping |
| [audio/background-music-implementation.md](audio/background-music-implementation.md) | How the music is played and verified, and where it is credited |
| [audio/creature-audio-design.md](audio/creature-audio-design.md) | The design of the residents' sounds |

### `hardware/`: the physical console

| File | What it holds |
| --- | --- |
| [hardware/interaction-spec.md](hardware/interaction-spec.md) | Accepted D-129 console interaction (Joystick cursor, collapsed sidebar toggles, Rotary and context-sensitive Slide Pot mapping) and the D-130 gap fill: System view, orbit reticle, top-bar connection and input source |
| [hardware/physical-console.md](hardware/physical-console.md) | Current console concept, parts, wiring, CircuitPython firmware ([../hardware/circuitpython/dent-console-v1/code.py](../hardware/circuitpython/dent-console-v1/code.py)), bench-test evidence and next build steps |

### `boards/`: visual boards and previews (open in a browser)

| File | What it holds |
| --- | --- |
| [boards/component-board.html](boards/component-board.html) | The D-027 component board: robots, vegetation, antenna, resource, atmosphere and work-area options |
| [boards/ares-9-residents.html](boards/ares-9-residents.html) | The nine resident bodies tuned for D-059 |
| [boards/creatures-clay.html](boards/creatures-clay.html) | The material residents' personality guide: five species, their variants, likes and dislikes |
| [boards/robot-design-choices.html](boards/robot-design-choices.html) | The robot design board (also published at `/design/robot-design-choices.html`) |
| [boards/drifter-rig-nodes.html](boards/drifter-rig-nodes.html) | The Drifter's rig nodes (also published at `/design/drifter-rig-nodes.html`) |
| [boards/stations-trains.html](boards/stations-trains.html) | Stations and interplanetary trains for the five materials, and the Pilferer capture |
| [boards/warehouse.html](boards/warehouse.html) | The small warehouse and its extension into the large one (D-118) |
| [boards/vegetation-preview.html](boards/vegetation-preview.html) | The vegetation of each planet material |
| [boards/system-view-concepts.html](boards/system-view-concepts.html) | The three interactive concepts behind the D-049 system view |
| [boards/contractor-preview.html](boards/contractor-preview.html) | The live eight-step contractor setup, for checking the Mission Control reference in the Vite dev server |
| [boards/opening-preview.html](boards/opening-preview.html) | The Drifter, three residents and three robots on a dusk-lit planet (D-105), and the Start-to-setup transition |
| [boards/sidebar-redesign-preview.html](boards/sidebar-redesign-preview.html) | Three options for the right sidebar redesign, kept as a design record |

### Other folders

| Path | What it holds |
| --- | --- |
| [drifter/board.html](drifter/board.html) | The D-064 Drifter character board: turnaround and every clip, built from the game's own model (`npm run board:drifter`); [drifter/the-quiet-drifter.glb](drifter/the-quiet-drifter.glb) is the same model with baked clips (`npm run export:drifter`) |
| [ui-spec/ui-spec.md](ui-spec/ui-spec.md) | The paper-and-stamp UI restyle for Claude Code; [ui-spec/index.html](ui-spec/index.html) is its readable page and [ui-spec/img/](ui-spec/img/) holds the reference images |
| [data/natives-spec.json](data/natives-spec.json) | The planet natives as data (the source of truth is `src/content/residents.ts`) |
| [data/perf-log.xlsx](data/perf-log.xlsx) | The frame-rate log |
| [reviews/2026-10-20-crit.md](reviews/2026-10-20-crit.md) | Paraphrased crit themes, the decisions that followed and evidence to collect |
| [archive/gdd-v0.5.md](archive/gdd-v0.5.md) | The historical game design document, when the project was still Terraforming Contractor #1380; not the active backlog |
| [archive/water-brief.md](archive/water-brief.md) | The removed Water planet brief (D-115); nothing in it is built any more |
| [../../docs/media/design/system_sketch_full.png](../../docs/media/design/system_sketch_full.png) | The hand-drawn system overview sketch |

Reference images, the hand-drawn sketch and the other screenshots are in [../../docs/media/](../../docs/media/).

## Updating these documents

- Record design changes with a new D-number; preserve old decision text and explicitly describe supersession.
- Distinguish **accepted**, **proposed**, **implemented**, and **verified in play**. They are different statuses.
- Keep requirement IDs stable. Preserve historic completion records; do not mark future resident/planet work done because it is documented.
- Documentation-only changes may record future design while explicitly stating that runtime is unchanged. Mark any implementation gap. Update code and matching status when that feature is built.
- Actual runtime types and values live in src/state/runState.ts and src/config/tuning.ts. Spec/tuning snapshots describe the checked version; future schemas/values must be marked planned.
- D-034–037 define the accepted sandbox direction. D-038 antenna separation is proposed only.
- Detailed accounting can stay internal, but existing critical restrictions must remain understandable. No bankruptcy redesign is approved by D-037.
- Historical narrative scope remains available; its old MVP labels are not the active task order.

## Next implementation

Transport design update (2026-11-18): [D-112](decisions.md#d-112--connect-mutually-discovered-planets-with-shared-funds) records mutual discovery plus shared funds as the route-opening conditions, removing the purchased-spaceport and personal-visit gates. Runtime is unchanged. [Roadmap P12](roadmap.md#p12--simple-route-opening-arrival-places-and-train-design-d-112) tracks implementation, station/step-down-place form and interplanetary train design. Automatic scheduling and simpler species-based belonging still need decisions.

S1–S6 are built (D-039–042, D-060–062). Next: playtest them together, including a low-end laptop on fur and ice, and record observations in [tuning.md](tuning.md), then finish compact operations (OPS-01).

## Location

All game design/development docs stay in tiny-dent/docs/. Course assignments remain under the repository's docs/exercise/; lesson content remains under worldbuilding-guidebook/. No lesson or exercise content was changed in this update.
