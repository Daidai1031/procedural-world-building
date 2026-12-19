[Tiny Dent](../README.md) · [Contents](README.md)

# Development journal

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

## Week 2: React Three Fiber fundamentals

- **Practice scene.** Geometry, materials, lighting, shadows, a world grid and orbit camera controls in React Three Fiber.
- **Learning UI.** Selecting an entity in the DOM highlights it in the 3D scene, and the reverse, through shared state.
- **Notes.** Prerequisite concepts and hands-on observations in [Exercise 01](exercise/01-r3f-baseline-scene.md) and [Exercise 02](exercise/02-scene-learning-ui.md).

![Week 2 practice scene](media/weekly/week02_r3f_scene.gif)

## Week 3: Procedural maps and erosion

- **Noise pipeline.** Grid → noise stack → 2D map → height field → 3D terrain, with White, Value, Perlin and Worley noise and adjustable octaves.
- **Erosion.** A simplified hydraulic-erosion simulation stores height, water and sediment per cell and updates double-buffered grids, with Start / Pause / Step / Reset.
- **Calibration.** Simulation resolution, mesh resolution, world size and height amplitude tuned together for believable topography.

![Week 3 noise and erosion demo](media/weekly/week03_noise_erosion.gif)

## Week 4: Voxel terrain

- **Density fields and CSG.** One sign rule (negative inside); union, subtraction and intersection, where operation order changes the result.
- **Meshing.** Marching Cubes compared with Surface Nets; greedy meshing for blocky terrain.
- **Chunks and LOD.** A two-sample border stops missing triangles at chunk edges; only edited chunks rebuild; camera-based LOD with seam snapping.
- **Course site.** Firebase accounts and per-user saves for the guidebook.

<p>
  <img src="media/weekly/week04_voxel_terrain.gif" alt="Week 4 voxel terrain demo" width="49%">
  <img src="media/weekly/week04_account_sign_in.gif" alt="Week 4 account sign-in demo" width="49%">
</p>

## Week 5: Shaders and a material lab

- **Ten shader studies.** Flat colour, height gradients and snow lines, slope-based rock, distance masks, Fresnel rims, MatCap, standing water, vertex displacement.
- **Coordinate spaces.** Local and world-space stripes compared across neighbouring meshes.
- **Composite shader lab.** Height colours combined with rock, snow, water, scan, Fresnel, MatCap and ripple layers, with presets, JSON import / export and account saves.

<p>
  <img src="media/weekly/week05_fresnel.jpg" alt="Shader lesson step 05: a distance mask around a probe point next to a Fresnel rim" width="49%">
  <img src="media/weekly/week05_shader_lab.jpg" alt="Shader lesson step 10: the composite shader lab with layer controls" width="49%">
</p>

## Week 6: The first prototype

- **Editable planet.** `tiny-dent/` (then *terraforming-1380*) is created: a seeded sphere-plus-noise density field meshed with chunked Marching Cubes. Dig, Add Terrain and Flatten (local radial or global horizontal plane) rebuild only the affected chunks, and a remaining-volume estimate tracks what was added or removed.
- **Detector.** Scans a local patch, shows nearby terrain wireframe and distance-faded Mineral, Life and Memory signals; exposing a target’s centre collects it.
- **Component board.** Five rounds of visual options for every on-planet element, each a 3D model at game scale, fix the visual language (see [Visual design](design-process.md#visual-design)).
- **Distributions lesson.** Seeded placement, noise masks, slope filters and five independent layers; the Gardener’s planting rules come from here.

![Week 6 game prototype](media/weekly/week06_game.gif)

<p>
  <img src="media/weekly/week06_milestone_m0.jpg" alt="Milestone M0" width="49%">
  <img src="media/weekly/week06_milestone_m1.jpg" alt="Milestone M1" width="49%">
</p>

## Week 7: Robots that terraform by rules

Teacher feedback asked what would happen if the game played itself, so the game shifted from manual digging to robots that change the planet by visible rules. The player places each robot and sizes its spherical work area; the robot then works on its own.

- **Miner** scans for nearby minerals, flies along a hover shell to the entry point above each one, and carves a radial tunnel one dig step at a time.
- **Gardener** plants on the flattest suitable ground in its area and raises antennas on the highest; mature plants spread, and digging removes any plant or antenna whose ground is lost.
- **Builder** measures the mean ground height of its area, cuts high ground down to that level, and fills low ground with soil the Miner dug out.
- **Run around the crew.** A site economy, a three-level terrain LOD, surface exploration with a 2D world map, and a communicator whose messages lead to the fix. All colours come from one palette file, and a test fails if a model uses a colour outside it.
- **Paths and particles lessons.** Spline paths with route validation (later robot and resident movement), and emitters with forces (later the atmosphere).

![Week 7 robot crew at work](media/weekly/week07_world.gif)

<p>
  <img src="../worldbuilding-guidebook/artifacts/lesson06/step06.png" alt="Paths lesson: choosing between candidate routes" width="49%">
  <img src="../worldbuilding-guidebook/artifacts/lesson07/step08-rain.png" alt="Particles lesson: rain preset" width="49%">
</p>

Key files: [planet generation](../tiny-dent/src/world/planet.ts), [LOD](../tiny-dent/src/world/lodChunks.js), [Miner](../tiny-dent/src/systems/miner.ts), [Gardener](../tiny-dent/src/systems/gardener.ts), [Builder](../tiny-dent/src/systems/builder.ts), [decisions D-022 to D-033](../tiny-dent/docs/decisions.md).

## Week 8: Autopilot, signal planets, and residents

- **Autopilot and the Rigger.** Autopilot hands the whole planet to the crew, which sweeps it sector by sector. The new Rigger takes over antenna building from the Gardener. Minerals sell on delivery and manual edits cost credits.
- **Signal planets.** Planets that answer a broadcast become persistent sites with their own seeds and shapes (cube, tetrahedron, donut, apple, nail), shown together in a 3D system overview.
- **Residents.** Small rock creatures that shelter underground, peek out and tremble near robot work, show themselves more where plants grow, and come as one native species per planet with its own temperament.
- **Branching lesson and homepage.** L-systems and response experiments in Lesson 08; the homepage rebuilt around the game’s own planet and crew for the midterm.

<p>
  <img src="media/weekly/week08_resident_design.jpg" alt="Resident design board with nine procedural body directions" width="49%">
  <img src="../worldbuilding-guidebook/artifacts/lesson08/step05-cave-fan.png" alt="Branching lesson: an alien cave-fan plant" width="49%">
</p>

Key files: [game systems](../tiny-dent/src/systems/), [decisions D-034 to D-059](../tiny-dent/docs/decisions.md).

## Week 9: Planets made of different things

- **Six surface materials** ([D-060](../tiny-dent/docs/decisions.md)). Each signal planet draws one material: rock, metal, plastic, fur, jelly or ice. One draw changes digging (hardness sets the brush), robot efficiency, mineral price, broadcast strength, resident reactions and the terrain’s look.
- **Surface memory** (D-061). Terrain carries scar, bald and comb marks in a per-vertex field that only rises, so a refilled pit or a rebounding jelly surface keeps its colour scar.
- **Plants fill the ground themselves** (D-063). Robots only sow; seeds fill the gaps up to 400 plants, and a mature plant drops from about 9 000 triangles to 1 578 to pay for it.
- **Tiny Dent.** The game is renamed (D-062) and the homepage hero draws the title as sand in the game’s font.

<p>
  <img src="media/weekly/week09_materials_plastic.jpg" alt="A plastic planet in yellow and teal" width="32%">
  <img src="media/weekly/week09_materials_ice.jpg" alt="An ice planet with cracked blue surface" width="32%">
  <img src="media/weekly/week09_materials_jelly.jpg" alt="A pink jelly planet with dug pits" width="32%">
</p>

<p>
  <img src="media/weekly/week09_plant_spread.jpg" alt="A planet covered by plants that spread from a few robot-sown ones" width="49%">
  <img src="media/weekly/week09_homepage.jpg" alt="The Tiny Dent homepage hero" width="49%">
</p>

## Week 10: The Drifter and a multi-planet ecosystem

- **The Quiet Drifter** (D-064). The traveller from the turnaround sheet is built procedurally and rigged at its pivots, with idle, walk, look-around, wave, kneel, sit and drift clips; surface exploration opens in third person behind it.
- **A multi-planet ecosystem** (D-065 to D-069). Each planet owns a physical inventory of its native material; space trains run on explicit routes on a run-level clock; residents are individuals with passports; Builders lay habitat patches from shipped stock.
- **Movement makes roads** (D-070, D-075). Traffic heat wears busy edges into roads by itself, and residents then walk along them. From Week 11 the roads are drawn only as footprints.
- **Layered space and a Water planet** (D-073, D-074). A layered backdrop behind the planet and finer distant worlds. The Water planet, an ocean with a real volume, was removed again in Week 14 (D-115).

<p>
  <img src="media/weekly/week10_drifter_space.jpg" alt="The Drifter on the surface in front of the layered space backdrop" width="49%">
  <img src="media/weekly/week10_route.jpg" alt="System view: a train route from the home site to a nail-shaped planet" width="49%">
</p>

<p>
  <img src="media/weekly/week10_patches.jpg" alt="Habitat patches of imported material on a rock planet, with the roads panel" width="49%">
  <img src="media/weekly/week10_ocean.jpg" alt="The Water planet with its ocean shell" width="49%">
</p>

## Week 11: A world clock, walking residents, and material plants

- **World clock and ground record** (D-082). Every pit, plant and tower remembers when it was made and by whom; clicking it on the surface opens its record.
- **Residents walk; visits are third person** (D-083, D-084). Creatures only get anywhere on foot, and the surface visit follows the Drifter. The Builder becomes the **Leveler** (D-085), and meteors arc in and speed away (D-086).
- **Each material grows its own plants** (D-087, D-088). Fifteen plants across the materials replace the old shared set, jelly is retired, and the Gardener can plant on plastic and fur.
- **Contractor setup and clay residents** (D-089, D-090). The player designs their contractor before the run; the clay residents’ field guide becomes data, with a shared clay body.

<p>
  <img src="media/weekly/week11_ground_record.jpg" alt="Ground record card: an open pit, when it was dug and by whom" width="49%">
  <img src="media/weekly/week11_third_person.jpg" alt="Third-person surface visit behind the Drifter" width="49%">
</p>

<p>
  <img src="media/weekly/week11_plants_rock.jpg" alt="Rock planet plants" width="24%">
  <img src="media/weekly/week11_plants_metal.jpg" alt="Metal planet plants made of cans and coils" width="24%">
  <img src="media/weekly/week11_plants_plastic.jpg" alt="Plastic planet plants made of bricks" width="24%">
  <img src="media/weekly/week11_plants_ice.jpg" alt="Ice planet plants" width="24%">
</p>

<p>
  <img src="media/weekly/week11_contractor.jpg" alt="Contractor setup: Hello, contractor" width="49%">
  <img src="media/weekly/week11_clay_body.jpg" alt="The first clay resident bodies on the surface" width="49%">
</p>

*Top: a pit's ground record; the third-person visit. Middle: plants for rock, metal, plastic and ice. Bottom: contractor setup; the first clay bodies.*

## Week 12: Clay residents and the opening

- **Five clay residents** (D-093 to D-096). Facet Pebble, Crystal Crown, Fluff, Cap Cairn and Nut Sentinel get bodies, variants, poses, idle and emotion actions, and a character and satisfaction model; bodies are built a few per frame.
- **The opening.** The title cast (the Drifter leading, residents and robots behind) stands on a dusk-lit planet edge, the final *t* becomes a pixel shovel, and Start becomes a yellow hold-to-start button.
- **The natives’ manual** (D-097, D-111). Opens on the first landing as six archive plates with live clay residents; a resident’s card says why it is as satisfied as it is (D-099).
- **Arrival guide and controls.** The guide dims the screen and teaches Auto / Manual and the Autopilot lever by dragging; a Settings menu adds volume and performance levels that change more than the pixel ratio.
- **First Star Poacher** (D-113). A thief with a ledger and a prison cart, built from real dig events; his scenes come in Week 13.

![Opening title: the Drifter leads residents and robots along a planet edge](media/weekly/week12_title.jpg)

![The five clay residents: Facet Pebble, Nut Sentinel, Cap Cairn, Fluff and Crystal Crown](media/weekly/week12_clay_cast.jpg)

<p>
  <img src="media/weekly/week12_manual.jpg" alt="Natives' manual archive plate for Facet Pebble" width="49%">
  <img src="media/weekly/week12_arrival.jpg" alt="Arrival guide: Your first little world" width="49%">
</p>

<p>
  <img src="media/weekly/week12_welcome.jpg" alt="Arrival: Welcome, Contractor" width="49%">
  <img src="media/weekly/week12_settings.jpg" alt="Settings menu with sound and performance level" width="49%">
</p>

*From the top: the opening title; the five clay residents; a natives' manual plate; the arrival guide; the landing greeting; the Settings menu with performance levels.*

## Week 13: The Star Poacher, stations, and resident talk

- **Star Poacher scenes** (D-113). He lands, digs real ore and leaves a real pit. The player calls a Sentinel, who holds him until the prison cart takes him away; the camera frames the whole scene by projection.
- **Station and warehouse rules** (D-114). The Rigger builds a material station on the flattest open ground, then a warehouse beside it; Miners unload there, and the poacher steals from it once the ground is dug out.
- **Resident talk.** Click a resident to ask what is wrong; it answers from its real satisfaction (not enough plants, robot noise, a lost home) and offers a fix, such as sending a robot.
- **Ground that remembers.** Footprints are pressed into the ground’s shading, and a pit remembers who lived in it.

<p>
  <img src="media/weekly/week13_poacher_card.jpg" alt="The Star Poacher's record card next to the Drifter" width="49%">
  <img src="media/weekly/week13_poacher_cart.jpg" alt="The prison cart arriving for the Star Poacher" width="49%">
</p>

<p>
  <img src="media/weekly/week13_resident_talk.jpg" alt="The Drifter asks a resident what is making it unhappy" width="49%">
  <img src="media/weekly/week13_station.jpg" alt="A spaceport station on its pier" width="49%">
</p>

<p>
  <img src="media/weekly/week13_footprints.jpg" alt="Footprints pressed into the ground behind the Drifter" width="49%">
  <img src="media/weekly/week13_open_pit.jpg" alt="An open pit's ground record card" width="49%">
</p>

## Week 14: Paper-and-stamp restyle and the warehouse

- **Paper-and-stamp restyle.** A new [UI spec](../tiny-dent/docs/ui-spec/ui-spec.md) and stylesheet restyle the opening, contractor setup, arrival guide, planet screen, handbook, resident manual, field cards, world map, system view and trains panel.
- **The warehouse** (D-118). A small shed first, expanded by the Rigger into an ore bank when full. Miners unload into it, the company freight takes the ore, and the Star Poacher steals from each size in its own way.
- **Automated transport and a first visit** (D-116, D-117). A route runs by itself once activated, and a guide walks the player through the first planetary visit.
- **Sound.** Scene music, creature audio and audio credits; mute from the opening.
- **Cleanup.** The Water planet is removed (D-115); the hand-drawn system sketch joins the docs.

<p>
  <img src="media/weekly/week14_planet_screen.jpg" alt="Restyled planet screen with crew and planet panels" width="49%">
  <img src="media/weekly/week14_manual_book.jpg" alt="Restyled resident manual as a book" width="49%">
</p>

<p>
  <img src="media/weekly/week14_system_trains.jpg" alt="Restyled system view with routes and the trains panel" width="49%">
  <img src="media/weekly/week14_field_card.jpg" alt="Restyled field card for a signal tower" width="49%">
</p>

<p>
  <img src="media/weekly/week14_warehouse_small.jpg" alt="The small warehouse, Secure Storage" width="24%">
  <img src="media/weekly/week14_expand.jpg" alt="The Rigger expanding the warehouse inside a scaffold" width="24%">
  <img src="media/weekly/week14_warehouse_large.jpg" alt="The large warehouse, Ore Bank" width="24%">
  <img src="media/weekly/week14_poacher_steal.jpg" alt="The Star Poacher stealing from the ore bank" width="24%">
</p>

## Physical console

A small hardware console (joystick, rotary encoder, dual button and slide potentiometer on an ESP32-S3) now drives the game in the browser. Parts, wiring and test records are in [the console notes](../tiny-dent/docs/hardware/physical-console.md).

![The physical console in front of a laptop running Tiny Dent](media/hardware/console_demo.jpg)
