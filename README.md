# Tiny Dent

**A procedural sandbox where you reshape small planets, by hand or through autonomous robots, and watch the residents decide whether they like what you did.**

Final project for DESIGN 4197/6197, Procedural World Building (Cornell, Fall 2026).

> “We’re here to put a dent in the universe.” —— Steve Jobs

![Autopilot mode: the robot crew works a seeded planet](docs/media/weekly/week08_autopilot_mode.jpg)

**Play and read:** the project site is served at `/`, the game at `/game/`, and the course [guidebook](worldbuilding-guidebook/) at `/guidebook/`. To run it locally, see [Run it locally](#run-it-locally).

**Documentation:** [Documentation index](docs/README.md) (every page, with a summary) · [Learning journey](docs/learning-journey.md) · [Debug layers](docs/debug-layers.md) · [Credits and disclosure](docs/credits.md)

**Contents:** [The idea](#the-idea) · [System overview](#system-overview) · [How it plays](#how-it-plays) · [How it is made](#how-it-is-made) · [Design and references](#design-and-references) · [Development log](#development-log) · [Course work](#course-work-behind-the-game) · [Current state](#current-state) · [Repository](#repository) · [Run it locally](#run-it-locally)

## The idea

Every planet starts from a seed: a shape, a material, a mineral budget, a species of residents. You place robots, size their work areas, and let them carve, plant, and build. The planet changes; the residents react. They shelter underground, peek out, tremble near robot work, and move toward quieter ground. They “vote with their feet,” so the consequences of your work are visible without the game declaring one ideal outcome.

You may chase resources, grow flourishing habitats, or pursue strange planetary forms. Planets that answer your broadcasts become new, persistent sites to visit, so each run grows into a small system of different worlds.

## System overview

![Hand-drawn system overview of Tiny Dent: planet generation, robot action and resident feedback](docs/media/design/system_sketch.jpg)

*Hand-drawn system overview. The full-resolution scan is [docs/media/design/system_sketch_full.png](docs/media/design/system_sketch_full.png).*

The sketch reads in three rows, top to bottom:

1. **Planet generation.** A seed fixes the planet’s **shape** (size, holes), its **material** (rock, metal, …) and its **resource distribution**.
2. **Robot action.** Each robot reads the planet and changes it. The **Miner** goes to the resources and digs, which earns money and energy. The **Leveler** cuts the steepest ground. The **Rigger** raises antennas on the flattest high ground, and antennas lead to **discovery** of other planets. The **Gardener** plants, which changes the environment.
3. **Resident feedback.** Residents add it up into **satisfaction**: a hole to hide in helps, robot noise hurts, and vegetation that suits them helps. Satisfaction drives **behaviour**. A resident either **moves** on its planet, leaving steps and footprints that wear back into the terrain, or **leaves**, travels and migrates to another world, which feeds discovery again.

The strip at the bottom is the planet system: several small worlds, each with its robots and residents, joined by routes.

### What runs underneath

The game is five parts that feed each other:

| Part | What it does | Code |
| --- | --- | --- |
| **Planet** | A seed decides the shape, the material and where the ore is. The ground is a density field; an edit rebuilds only the chunks it touches. | [planet.ts](tiny-dent/src/world/planet.ts), [voxels/](tiny-dent/src/world/voxels/) |
| **Robots** | The Miner digs ore and carries it to the warehouse. The Leveler cuts high ground and fills low ground. The Rigger raises antennas, the station and the warehouse. The Gardener sows; plants then spread by themselves. | [miner.ts](tiny-dent/src/systems/miner.ts), [builder.ts](tiny-dent/src/systems/builder.ts), [rigger.ts](tiny-dent/src/systems/rigger.ts), [gardener.ts](tiny-dent/src/systems/gardener.ts) |
| **Residents** | Each resident scores its home: a hole to hide in, robot noise, the plants it likes. That score decides whether it stays, walks somewhere quieter, or leaves the planet. Its walks press footprints into the ground. | [residents.ts](tiny-dent/src/systems/residents.ts), [satisfaction.ts](tiny-dent/src/systems/satisfaction.ts), [footprints.ts](tiny-dent/src/systems/footprints.ts) |
| **Planets and trains** | Broadcasts find new planets. Trains carry ore, materials and residents between them, and residents can settle elsewhere or go home. | [system.ts](tiny-dent/src/systems/system.ts), [logistics.ts](tiny-dent/src/systems/logistics.ts), [migration.ts](tiny-dent/src/systems/migration.ts) |
| **Money** | Ore is sold through the warehouse; electricity and manual edits cost credits. All planets share one balance, and the run ends at −₡50. | [economy.ts](tiny-dent/src/systems/economy.ts), [depot.ts](tiny-dent/src/systems/depot.ts) |

Only the planet you are on runs its simulation. The others wait as saved snapshots that can still receive cargo and residents.

## How it plays

- **Auto and Autopilot.** Place a Miner, Gardener, Leveler, or Rigger, size its spherical work area, and it works by itself. Autopilot hands the whole planet to the crew, which sweeps the surface sector by sector.
- **Manual.** Dig, Add Terrain, Flatten, and a Detector that scans for Mineral, Life, and Memory signals. Manual mode pauses the simulation, so robots never dig unseen.
- **Surface visits.** Land as the Quiet Drifter and walk the planet in third person. Click a pit, a plant or a tower to read its record, or talk to a resident about what is bothering it.
- **Economy.** Minerals go to the warehouse and leave with the company freight, running robots draw billed electricity, manual edits cost credits, and a run ends in bankruptcy at −₡50.
- **Signal planets.** Once antennas stand, the player can broadcast. Answering planets become persistent sites with their own seed, shape and material, joined by train routes, and the run’s funds are shared among them.
- **Residents.** One species per planet, from five clay residents, each with its own character, moods and reasons to be satisfied.
- **The Star Poacher.** A thief who digs where nobody has, or steals from the warehouse, until a Sentinel holds him for the prison cart.

![The system overview shows the home planet and the planets that answered](docs/media/weekly/week08_system.jpg)

## How it is made

The planet is a **density field** with one sign rule (negative inside). A seeded sphere-plus-noise function builds it, edits add or subtract from it, and **chunked Marching Cubes** turns it into a mesh. Only chunks an edit touches are rebuilt, and a three-level distance-based LOD with seam snapping keeps far terrain cheap while the full-resolution field stays the source of truth.

The techniques come from the course lessons in the [guidebook](worldbuilding-guidebook/): noise and erosion, voxels, shaders, distributions, paths, particles, and branching systems. The game does not share code with the guidebook; it ports the ideas.

**Technology stack:** TypeScript, React 19, Three.js / React Three Fiber, Zustand and Vite. Generation and simulation live mainly in `world/`, `graph/` and `systems/`; state lives in `state/`; rendering lives in `render/` and `views/`. The homepage uses HTML / CSS and a Three.js scene sharing the game's models.

## Design and references

### Visual design

<img src="docs/media/weekly/week06_component_board.jpg" alt="Component board: five rounds of visual options at game scale" width="45%" align="right">

- **Robots, terrain, atmosphere.** Chosen on a [component board](tiny-dent/docs/boards/component-board.html): five rounds of options, each a 3D model at game scale. Result: voxel-orb robots told apart by silhouette, contour-line terrain, a point-cloud sky, one palette file.
- **Residents.** Nine procedural body studies first, then five clay residents ([clay field guide](tiny-dent/docs/boards/creatures-clay.html)).
- **The Drifter.** Built from an original turnaround sheet and rigged at its pivots ([rig viewer](tiny-dent/docs/boards/drifter-rig-nodes.html), [online](https://worldbuilding-guidebook.web.app/design/drifter-rig-nodes.html)).
- **Interface.** Paper and stamps ([UI spec](tiny-dent/docs/ui-spec/ui-spec.md)).

<br clear="right">

[![Drifter rig viewer: joint hierarchy, character preview and rotation controls](docs/media/design/drifter_rig_viewer.webp)](tiny-dent/docs/boards/drifter-rig-nodes.html)

### Sound design

Warm, quiet, a little whimsical. The music stays in the background and leaves room for the residents and for silence.

- **Music by scene and by planet.**

  | Where | Track |
  | --- | --- |
  | Title and setup | Tranquility Base |
  | Departure | Infinite Perspective |
  | Travelling in space | Vaporware |
  | Rock · Metal · Plastic · Fur · Ice planet | KitFit Theme · Tetra · Curious Critters · Lazy Day · Kalimba Relaxation (then Icy Realm) |

  Tracks fade out before the next fades in, and the music dips while a resident is talking.
- **Residents.** No words. All five species share six short clips for moods (content, curious, happy, greeting, unhappy, sad); each species adds its own body sound: pebble steps, springs, clattering caps, wool, crystal chimes.
- **Materials.** Digging sounds are synthesized live, one voice per material.

Details: [music design](tiny-dent/docs/audio/background-music-design.md), [creature audio](tiny-dent/docs/audio/creature-audio-design.md), [audio credits](tiny-dent/public/audio/CREDITS.md).

### References

| Reference | What we took | Where we differ |
| --- | --- | --- |
| *Astroneer* | Small, fully editable volumetric planets that still read as toys | The player mostly delegates to robots instead of digging |
| *Slipways* | A star system read as a graph of planets and routes | Every node is a planet you can walk on and reshape |
| *The Little Prince* | A planet small enough to care for, one change visible from space | — |
| Rock creatures and stones | The residents’ personalities and the faceted ground | — |

<p>
  <img src="docs/media/reference/ref_astroneer.jpg" alt="Astroneer: a base on a faceted, colourful planet" width="49%">
  <img src="docs/media/reference/ref_slipways.jpg" alt="Slipways: planets joined by trade routes" width="49%">
</p>
<p>
  <img src="docs/media/reference/ref_little_prince.jpg" alt="The Little Prince on his small planet" width="49%">
  <img src="docs/media/reference/ref_rock_creatures.jpg" alt="A sheet of small rock creatures" width="49%">
</p>

*Images used for reference only: Astroneer © System Era Softworks; Slipways © Beau Jarrett / Kitfox Games; The Little Prince, Starcatcher edition, © Succession de Antoine de Saint-Exupéry (POMASE), licensed through LPP612 and Medialink, 2024; rock-creature sheet signed “KEDO”.*

### Game documents

[Design](tiny-dent/docs/design.md) · [Specification](tiny-dent/docs/spec.md) · [Procedural system](tiny-dent/docs/procedural-system.md) · [Decisions](tiny-dent/docs/decisions.md) · [Roadmap](tiny-dent/docs/roadmap.md) · [Tuning](tiny-dent/docs/tuning.md) · [Content](tiny-dent/docs/content.md)

## Development log

Weeks follow the course calendar. Weeks 2–5 were course lessons only; the game starts in Week 6. Screenshots from Week 9 on are the ones taken while building and debugging each feature, so some show the interface as it looked that week.

| Week | Dates | Main work |
| --- | --- | --- |
| [2](#week-2-react-three-fiber-fundamentals) | Aug 31 – Sep 6 | React Three Fiber practice scene and learning UI |
| [3](#week-3-procedural-maps-and-erosion) | Sep 7 – 13 | Noise maps, height fields, hydraulic erosion |
| [4](#week-4-voxel-terrain) | Sep 14 – 20 | Density fields, Marching Cubes, chunks, LOD; course site accounts |
| [5](#week-5-shaders-and-a-material-lab) | Sep 21 – 27 | Shader studies and a composite material lab |
| [6](#week-6-the-first-prototype) | Sep 28 – Oct 4 | Game prototype: editable planet, Detector; component board; distributions |
| [7](#week-7-robots-that-terraform-by-rules) | Oct 5 – 11 | Miner, Gardener, Builder; Auto and Manual; economy and world map; paths and particles |
| [8](#week-8-autopilot-signal-planets-and-residents) | Oct 12 – 21 | Autopilot, Rigger, signal planets, resident species; branching systems; midterm |
| [9](#week-9-planets-made-of-different-things) | Oct 22 – Nov 1 | Six surface materials, surface memory, plants that spread, Tiny Dent rename |
| [10](#week-10-the-drifter-and-a-multi-planet-ecosystem) | Nov 2 – 8 | Quiet Drifter, inventories, trains, passports, habitat patches, roads |
| [11](#week-11-a-world-clock-walking-residents-and-material-plants) | Nov 9 – 15 | World clock and ground records, third-person visits, material plants, contractor setup |
| [12](#week-12-clay-residents-and-the-opening) | Nov 16 – 22 | Five clay residents, opening title, natives’ manual, arrival guide, performance levels |
| [13](#week-13-the-star-poacher-stations-and-resident-talk) | Nov 23 – 29 | Star Poacher scenes, stations, resident talk, footprints and pit memory |
| [14](#week-14-paper-and-stamp-restyle-and-the-warehouse) | Nov 30 – | Paper-and-stamp restyle, warehouse, automated routes, music and audio |

### Week 2: React Three Fiber fundamentals

- **Practice scene.** Geometry, materials, lighting, shadows, a world grid and orbit camera controls in React Three Fiber.
- **Learning UI.** Selecting an entity in the DOM highlights it in the 3D scene, and the reverse, through shared state.
- **Notes.** Prerequisite concepts and hands-on observations in [Exercise 01](docs/exercise/01-r3f-baseline-scene.md) and [Exercise 02](docs/exercise/02-scene-learning-ui.md).

![Week 2 practice scene](docs/media/weekly/week02_r3f_scene.gif)

### Week 3: Procedural maps and erosion

- **Noise pipeline.** Grid → noise stack → 2D map → height field → 3D terrain, with White, Value, Perlin and Worley noise and adjustable octaves.
- **Erosion.** A simplified hydraulic-erosion simulation stores height, water and sediment per cell and updates double-buffered grids, with Start / Pause / Step / Reset.
- **Calibration.** Simulation resolution, mesh resolution, world size and height amplitude tuned together for believable topography.

![Week 3 noise and erosion demo](docs/media/weekly/week03_noise_erosion.gif)

### Week 4: Voxel terrain

- **Density fields and CSG.** One sign rule (negative inside); union, subtraction and intersection, where operation order changes the result.
- **Meshing.** Marching Cubes compared with Surface Nets; greedy meshing for blocky terrain.
- **Chunks and LOD.** A two-sample border stops missing triangles at chunk edges; only edited chunks rebuild; camera-based LOD with seam snapping.
- **Course site.** Firebase accounts and per-user saves for the guidebook.

<p>
  <img src="docs/media/weekly/week04_voxel_terrain.gif" alt="Week 4 voxel terrain demo" width="49%">
  <img src="docs/media/weekly/week04_account_sign_in.gif" alt="Week 4 account sign-in demo" width="49%">
</p>

### Week 5: Shaders and a material lab

- **Ten shader studies.** Flat colour, height gradients and snow lines, slope-based rock, distance masks, Fresnel rims, MatCap, standing water, vertex displacement.
- **Coordinate spaces.** Local and world-space stripes compared across neighbouring meshes.
- **Composite shader lab.** Height colours combined with rock, snow, water, scan, Fresnel, MatCap and ripple layers, with presets, JSON import / export and account saves.

<p>
  <img src="docs/media/weekly/week05_fresnel.jpg" alt="Shader lesson step 05: a distance mask around a probe point next to a Fresnel rim" width="49%">
  <img src="docs/media/weekly/week05_shader_lab.jpg" alt="Shader lesson step 10: the composite shader lab with layer controls" width="49%">
</p>

### Week 6: The first prototype

- **Editable planet.** `tiny-dent/` (then *terraforming-1380*) is created: a seeded sphere-plus-noise density field meshed with chunked Marching Cubes. Dig, Add Terrain and Flatten (local radial or global horizontal plane) rebuild only the affected chunks, and a remaining-volume estimate tracks what was added or removed.
- **Detector.** Scans a local patch, shows nearby terrain wireframe and distance-faded Mineral, Life and Memory signals; exposing a target’s centre collects it.
- **Component board.** Five rounds of visual options for every on-planet element, each a 3D model at game scale, fix the visual language (see [Visual design](#visual-design)).
- **Distributions lesson.** Seeded placement, noise masks, slope filters and five independent layers; the Gardener’s planting rules come from here.

![Week 6 game prototype](docs/media/weekly/week06_game.gif)

<p>
  <img src="docs/media/weekly/week06_milestone_m0.jpg" alt="Milestone M0" width="49%">
  <img src="docs/media/weekly/week06_milestone_m1.jpg" alt="Milestone M1" width="49%">
</p>

### Week 7: Robots that terraform by rules

Teacher feedback asked what would happen if the game played itself, so the game shifted from manual digging to robots that change the planet by visible rules. The player places each robot and sizes its spherical work area; the robot then works on its own.

- **Miner** scans for nearby minerals, flies along a hover shell to the entry point above each one, and carves a radial tunnel one dig step at a time.
- **Gardener** plants on the flattest suitable ground in its area and raises antennas on the highest; mature plants spread, and digging removes any plant or antenna whose ground is lost.
- **Builder** measures the mean ground height of its area, cuts high ground down to that level, and fills low ground with soil the Miner dug out.
- **Run around the crew.** A site economy, a three-level terrain LOD, surface exploration with a 2D world map, and a communicator whose messages lead to the fix. All colours come from one palette file, and a test fails if a model uses a colour outside it.
- **Paths and particles lessons.** Spline paths with route validation (later robot and resident movement), and emitters with forces (later the atmosphere).

![Week 7 robot crew at work](docs/media/weekly/week07_world.gif)

<p>
  <img src="worldbuilding-guidebook/artifacts/lesson06/step06.png" alt="Paths lesson: choosing between candidate routes" width="49%">
  <img src="worldbuilding-guidebook/artifacts/lesson07/step08-rain.png" alt="Particles lesson: rain preset" width="49%">
</p>

Key files: [planet generation](tiny-dent/src/world/planet.ts), [LOD](tiny-dent/src/world/lodChunks.js), [Miner](tiny-dent/src/systems/miner.ts), [Gardener](tiny-dent/src/systems/gardener.ts), [Builder](tiny-dent/src/systems/builder.ts), [decisions D-022 to D-033](tiny-dent/docs/decisions.md).

### Week 8: Autopilot, signal planets, and residents

- **Autopilot and the Rigger.** Autopilot hands the whole planet to the crew, which sweeps it sector by sector. The new Rigger takes over antenna building from the Gardener. Minerals sell on delivery and manual edits cost credits.
- **Signal planets.** Planets that answer a broadcast become persistent sites with their own seeds and shapes (cube, tetrahedron, donut, apple, nail), shown together in a 3D system overview.
- **Residents.** Small rock creatures that shelter underground, peek out and tremble near robot work, show themselves more where plants grow, and come as one native species per planet with its own temperament.
- **Branching lesson and homepage.** L-systems and response experiments in Lesson 08; the homepage rebuilt around the game’s own planet and crew for the midterm.

<p>
  <img src="docs/media/weekly/week08_resident_design.jpg" alt="Resident design board with nine procedural body directions" width="49%">
  <img src="worldbuilding-guidebook/artifacts/lesson08/step05-cave-fan.png" alt="Branching lesson: an alien cave-fan plant" width="49%">
</p>

Key files: [game systems](tiny-dent/src/systems/), [decisions D-034 to D-059](tiny-dent/docs/decisions.md).

### Week 9: Planets made of different things

- **Six surface materials** ([D-060](tiny-dent/docs/decisions.md)). Each signal planet draws one material: rock, metal, plastic, fur, jelly or ice. One draw changes digging (hardness sets the brush), robot efficiency, mineral price, broadcast strength, resident reactions and the terrain’s look.
- **Surface memory** (D-061). Terrain carries scar, bald and comb marks in a per-vertex field that only rises, so a refilled pit or a rebounding jelly surface keeps its colour scar.
- **Plants fill the ground themselves** (D-063). Robots only sow; seeds fill the gaps up to 400 plants, and a mature plant drops from about 9 000 triangles to 1 578 to pay for it.
- **Tiny Dent.** The game is renamed (D-062) and the homepage hero draws the title as sand in the game’s font.

<p>
  <img src="docs/media/weekly/week09_materials_plastic.jpg" alt="A plastic planet in yellow and teal" width="32%">
  <img src="docs/media/weekly/week09_materials_ice.jpg" alt="An ice planet with cracked blue surface" width="32%">
  <img src="docs/media/weekly/week09_materials_jelly.jpg" alt="A pink jelly planet with dug pits" width="32%">
</p>

<p>
  <img src="docs/media/weekly/week09_plant_spread.jpg" alt="A planet covered by plants that spread from a few robot-sown ones" width="49%">
  <img src="docs/media/weekly/week09_homepage.jpg" alt="The Tiny Dent homepage hero" width="49%">
</p>

### Week 10: The Drifter and a multi-planet ecosystem

- **The Quiet Drifter** (D-064). The traveller from the turnaround sheet is built procedurally and rigged at its pivots, with idle, walk, look-around, wave, kneel, sit and drift clips; surface exploration opens in third person behind it.
- **A multi-planet ecosystem** (D-065 to D-069). Each planet owns a physical inventory of its native material; space trains run on explicit routes on a run-level clock; residents are individuals with passports; Builders lay habitat patches from shipped stock.
- **Movement makes roads** (D-070, D-075). Traffic heat wears busy edges into roads by itself, and residents then walk along them. From Week 11 the roads are drawn only as footprints.
- **Layered space and a Water planet** (D-073, D-074). A layered backdrop behind the planet and finer distant worlds. The Water planet, an ocean with a real volume, was removed again in Week 14 (D-115).

<p>
  <img src="docs/media/weekly/week10_drifter_space.jpg" alt="The Drifter on the surface in front of the layered space backdrop" width="49%">
  <img src="docs/media/weekly/week10_route.jpg" alt="System view: a train route from the home site to a nail-shaped planet" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week10_patches.jpg" alt="Habitat patches of imported material on a rock planet, with the roads panel" width="49%">
  <img src="docs/media/weekly/week10_ocean.jpg" alt="The Water planet with its ocean shell" width="49%">
</p>

### Week 11: A world clock, walking residents, and material plants

- **World clock and ground record** (D-082). Every pit, plant and tower remembers when it was made and by whom; clicking it on the surface opens its record.
- **Residents walk; visits are third person** (D-083, D-084). Creatures only get anywhere on foot, and the surface visit follows the Drifter. The Builder becomes the **Leveler** (D-085), and meteors arc in and speed away (D-086).
- **Each material grows its own plants** (D-087, D-088). Fifteen plants across the materials replace the old shared set, jelly is retired, and the Gardener can plant on plastic and fur.
- **Contractor setup and clay residents** (D-089, D-090). The player designs their contractor before the run; the clay residents’ field guide becomes data, with a shared clay body.

<p>
  <img src="docs/media/weekly/week11_ground_record.jpg" alt="Ground record card: an open pit, when it was dug and by whom" width="49%">
  <img src="docs/media/weekly/week11_third_person.jpg" alt="Third-person surface visit behind the Drifter" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week11_plants_rock.jpg" alt="Rock planet plants" width="24%">
  <img src="docs/media/weekly/week11_plants_metal.jpg" alt="Metal planet plants made of cans and coils" width="24%">
  <img src="docs/media/weekly/week11_plants_plastic.jpg" alt="Plastic planet plants made of bricks" width="24%">
  <img src="docs/media/weekly/week11_plants_ice.jpg" alt="Ice planet plants" width="24%">
</p>

<p>
  <img src="docs/media/weekly/week11_contractor.jpg" alt="Contractor setup: Hello, contractor" width="49%">
  <img src="docs/media/weekly/week11_clay_body.jpg" alt="The first clay resident bodies on the surface" width="49%">
</p>

*Top: a pit's ground record; the third-person visit. Middle: plants for rock, metal, plastic and ice. Bottom: contractor setup; the first clay bodies.*

### Week 12: Clay residents and the opening

- **Five clay residents** (D-093 to D-096). Facet Pebble, Crystal Crown, Fluff, Cap Cairn and Nut Sentinel get bodies, variants, poses, idle and emotion actions, and a character and satisfaction model; bodies are built a few per frame.
- **The opening.** The title cast (the Drifter leading, residents and robots behind) stands on a dusk-lit planet edge, the final *t* becomes a pixel shovel, and Start becomes a yellow hold-to-start button.
- **The natives’ manual** (D-097, D-111). Opens on the first landing as six archive plates with live clay residents; a resident’s card says why it is as satisfied as it is (D-099).
- **Arrival guide and controls.** The guide dims the screen and teaches Auto / Manual and the Autopilot lever by dragging; a Settings menu adds volume and performance levels that change more than the pixel ratio.
- **First Star Poacher** (D-113). A thief with a ledger and a prison cart, built from real dig events; his scenes come in Week 13.

![Opening title: the Drifter leads residents and robots along a planet edge](docs/media/weekly/week12_title.jpg)

![The five clay residents: Facet Pebble, Nut Sentinel, Cap Cairn, Fluff and Crystal Crown](docs/media/weekly/week12_clay_cast.jpg)

<p>
  <img src="docs/media/weekly/week12_manual.jpg" alt="Natives' manual archive plate for Facet Pebble" width="49%">
  <img src="docs/media/weekly/week12_arrival.jpg" alt="Arrival guide: Your first little world" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week12_welcome.jpg" alt="Arrival: Welcome, Contractor" width="49%">
  <img src="docs/media/weekly/week12_settings.jpg" alt="Settings menu with sound and performance level" width="49%">
</p>

*From the top: the opening title; the five clay residents; a natives' manual plate; the arrival guide; the landing greeting; the Settings menu with performance levels.*

### Week 13: The Star Poacher, stations, and resident talk

- **Star Poacher scenes** (D-113). He lands, digs real ore and leaves a real pit. The player calls a Sentinel, who holds him until the prison cart takes him away; the camera frames the whole scene by projection.
- **Station and warehouse rules** (D-114). The Rigger builds a material station on the flattest open ground, then a warehouse beside it; Miners unload there, and the poacher steals from it once the ground is dug out.
- **Resident talk.** Click a resident to ask what is wrong; it answers from its real satisfaction (not enough plants, robot noise, a lost home) and offers a fix, such as sending a robot.
- **Ground that remembers.** Footprints are pressed into the ground’s shading, and a pit remembers who lived in it.

<p>
  <img src="docs/media/weekly/week13_poacher_card.jpg" alt="The Star Poacher's record card next to the Drifter" width="49%">
  <img src="docs/media/weekly/week13_poacher_cart.jpg" alt="The prison cart arriving for the Star Poacher" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week13_resident_talk.jpg" alt="The Drifter asks a resident what is making it unhappy" width="49%">
  <img src="docs/media/weekly/week13_station.jpg" alt="A spaceport station on its pier" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week13_footprints.jpg" alt="Footprints pressed into the ground behind the Drifter" width="49%">
  <img src="docs/media/weekly/week13_open_pit.jpg" alt="An open pit's ground record card" width="49%">
</p>

### Week 14: Paper-and-stamp restyle and the warehouse

- **Paper-and-stamp restyle.** A new [UI spec](tiny-dent/docs/ui-spec/ui-spec.md) and stylesheet restyle the opening, contractor setup, arrival guide, planet screen, handbook, resident manual, field cards, world map, system view and trains panel.
- **The warehouse** (D-118). A small shed first, expanded by the Rigger into an ore bank when full. Miners unload into it, the company freight takes the ore, and the Star Poacher steals from each size in its own way.
- **Automated transport and a first visit** (D-116, D-117). A route runs by itself once activated, and a guide walks the player through the first planetary visit.
- **Sound.** Scene music, creature audio and audio credits; mute from the opening.
- **Cleanup.** The Water planet is removed (D-115); the hand-drawn system sketch joins the docs.

<p>
  <img src="docs/media/weekly/week14_planet_screen.jpg" alt="Restyled planet screen with crew and planet panels" width="49%">
  <img src="docs/media/weekly/week14_manual_book.jpg" alt="Restyled resident manual as a book" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week14_system_trains.jpg" alt="Restyled system view with routes and the trains panel" width="49%">
  <img src="docs/media/weekly/week14_field_card.jpg" alt="Restyled field card for a signal tower" width="49%">
</p>

<p>
  <img src="docs/media/weekly/week14_warehouse_small.jpg" alt="The small warehouse, Secure Storage" width="24%">
  <img src="docs/media/weekly/week14_expand.jpg" alt="The Rigger expanding the warehouse inside a scaffold" width="24%">
  <img src="docs/media/weekly/week14_warehouse_large.jpg" alt="The large warehouse, Ore Bank" width="24%">
  <img src="docs/media/weekly/week14_poacher_steal.jpg" alt="The Star Poacher stealing from the ore bank" width="24%">
</p>

### Physical console

A small hardware console (joystick, rotary encoder, dual button and slide potentiometer on an ESP32-S3) now drives the game in the browser. Parts, wiring and test records are in [the console notes](tiny-dent/docs/hardware/physical-console.md).

![The physical console in front of a laptop running Tiny Dent](docs/media/hardware/console_demo.jpg)

## Course work behind the game

The [guidebook](worldbuilding-guidebook/) is where each technique was learned and tested before it reached the game. Its week-by-week record, with demos and exercise write-ups, is in the **[guidebook log](worldbuilding-guidebook/LOG.md)**.

| Lesson | Technique | Used in the game for |
| --- | --- | --- |
| 02 Procedural maps | noise, erosion | planet shape |
| 03 Voxels | density fields, Marching Cubes, chunks, LOD | terrain and editing |
| 04 Shaders | height, slope, Fresnel, MatCap | planet look |
| 05 Distributions | seeded placement, slope filtering | Gardener planting rules |
| 06 Paths | splines, route validation | robot and resident movement |
| 07 Particles | emitters, forces | atmosphere |
| 08 Branching systems | L-systems, response experiments | plants, resident response |

Exercise write-ups are indexed in [docs/exercise/](docs/exercise/README.md); setup tutorials are in [docs/tutorials/](docs/tutorials/README.md).

## Current state

Implemented: manual terrain editing, four robot roles, Autopilot, site accounting, surface exploration as the Drifter, persistent signal planets with six surface materials, per-planet material inventories and plants, habitat preferences, derived colonies, surface pathfinding with footprints where residents walk, habitat patches, interplanetary cargo and passenger routes, resident passports and migration states, five clay residents with talk and satisfaction, the Star Poacher, stations and the warehouse, music and creature audio. Prices do not follow supply and demand yet, and only the active planet simulates.

Not implemented, and marked as such in the [roadmap](tiny-dent/docs/roadmap.md): the end-of-run audit, planet classifications and the Silent / Heard / Erased endings (M5), cosmic ending visuals, and ending audio. Bankruptcy is the only way a run ends today.

## Repository

```text
Repository
├── tiny-dent/                 the game (start at docs/README.md)
├── worldbuilding-guidebook/   interactive lessons and 3D demos (LOG.md has the weekly record)
├── docs/                      documentation index, learning journey, debug layers, credits,
│                              exercise notes, tutorials, and all images (docs/media/)
└── deployment/                homepage, combined build, Hosting routes
```

Each app has its own dependencies, tests, and build. `deployment/` combines both with the project homepage for one Firebase Hosting site.

## Run it locally

From the repository root:

```powershell
npm.cmd ci --prefix worldbuilding-guidebook   # first time only
npm.cmd ci --prefix tiny-dent                 # first time only
npm.cmd --prefix deployment run build         # rebuild after every change
npm.cmd --prefix deployment run preview       # starts the Firebase Hosting emulator
```

Open <http://127.0.0.1:5002/>. The homepage is `/`, the guidebook `/guidebook/`, and the game `/game/`. The preview serves the built copy in `deployment/public/`, so edits show up only after rebuilding. See the [game README](tiny-dent/README.md) for controls and the [deployment README](deployment/README.md) for build and deploy details.
