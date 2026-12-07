# Debug Layers

Procedural simulations are hard to trust by looking at the finished picture, so the project keeps several ways to look *inside* a run: overlays that show hidden state, handles that let a test reach into the world, and test pages that run one system alone. This page lists them, how to turn each on, and what each one was used to find.

| Layer | Question it answers | Where |
| --- | --- | --- |
| [1. Debug overlay](#1-debug-overlay) | Is the terrain pipeline healthy? | Game |
| [2. Performance panel](#2-performance-panel) | Where does the frame time go? | Game |
| [3. Simulation layers](#3-simulation-layers) | Where do walkers and trains actually go? | Game |
| [4. Console handles](#4-console-handles) | Can I put the world in a state I want to inspect? | Game |
| [5. Test and cinematic pages](#5-test-and-cinematic-pages) | Does one system behave on its own? | Game |
| [6. Automated tests](#6-automated-tests) | Did a rule stop holding? | Game |
| [7. Guidebook views](#7-guidebook-views) | What did the algorithm do to the data? | Guidebook |
| [8. Hardware monitor](#8-hardware-monitor) | Is the console sending what I think? | Hardware |

Everything marked "debug" is off for players. Add `?debug=1` to the game address to switch it on, for example `/game/?seed=1380&debug=1`. The spec records this as DBG-01 to DBG-08 in [spec.md](../tiny-dent/docs/spec.md); not every item there is built, and the table below describes only what exists.

## 1. Debug overlay

`?debug=1` shows a panel at the bottom right ([DebugOverlay.tsx](../tiny-dent/src/debug/DebugOverlay.tsx)).

| Reading | What it tells you |
| --- | --- |
| FPS | Frames per second, counted over one second so the panel itself does not cost frames |
| Seed | The seed the planet was generated from, so a problem can be reproduced |
| Chunks, LOD 0/1/2 | How many terrain chunks exist and how many sit at each level of detail |
| Dirty | Chunks waiting to be rebuilt after an edit |
| Remesh | Milliseconds the last chunk rebuild took |
| Residents, Habitat | Resident states, home validity and disturbance (HAB-04), for inspection only; players see no score |

Use: after a dig, the Dirty count should be only the chunks the edit reached, and Remesh should stay small. A large Dirty count means an edit is rebuilding more of the planet than it should.

## 2. Performance panel

`?debug=1&perf=1` adds a panel that starts as a small chip ([PerfPanel.tsx](../tiny-dent/src/debug/PerfPanel.tsx)). It measures where the frame goes by removing one cost at a time.

- Switches for render scale, shadows and particles. The change in FPS when one is turned off is that cost.
- Per-second samples of FPS, frame time, worst frame, CPU time spent submitting the render, draw calls, triangles, geometries and textures. A large render share means the CPU is the limit; a small share with low FPS means the GPU is.
- A hitch log: any frame over 50 ms is recorded with its render time.
- A material test ([perfSuite.ts](../tiny-dent/src/debug/perfSuite.ts)) that lands on the ground, digs, returns to orbit, and reports each material as a table.

What it caught: the first measurement of fur planets showed about 2 fps in software rendering, against 18 for rock. That led to a shell budget for fur. The tables are in [tuning.md](../tiny-dent/docs/tuning.md) (PT-006).

## 3. Simulation layers

These are checkboxes inside the game's own panels. They show state that the simulation keeps but the player does not normally see.

| Layer | Panel | Shows |
| --- | --- | --- |
| Navigation nodes | Traffic | The graph that residents and visitors walk on |
| Traffic heat | Traffic | How often each edge was crossed. Heat gains 1 per crossing (cap 60) and decays by half about every two minutes of play |
| Footprints | Traffic | Where walkers actually stepped |
| Worn roads | Traffic | Edges that reached the heat needed for a Builder to pave them |
| Rail routes | Logistics | Open cargo and passenger routes between planets |
| Trains | Logistics | Moving trains on those routes |

Layer state lives in [navLayers.ts](../tiny-dent/src/state/navLayers.ts) and [railLayers.ts](../tiny-dent/src/state/railLayers.ts). Requirements are RDS-09 and LOG-09 in the spec.

Use: the nodes layer shows whether a walker has a route at all, and heat shows that a road forms only where walking really repeats. A routing bug found during this work (visitors could never reach a surface home, because routing rejected homes whose pose was solid) is recorded in [decisions.md](../tiny-dent/docs/decisions.md).

## 4. Console handles

With `?debug=1` the game puts objects on `window` so a browser console, or a scripted test, can set up a state and look at it.

| Handle | Use |
| --- | --- |
| `__run`, `__session`, `__loadRun`, `__capture`, `__registryFor` | Read and replace the run state; save and load a planet |
| `__world`, `__registry` | The active planet's density field and the planet registry |
| `__travel(seed)` | Go to another planet |
| `__poacher(seed?)` | Make the Star Poacher arrive now instead of by a roll about once in six world days |
| `__callSentinel()` | Call a Nut Sentinel on him |
| `__buildDepot()` | Stand the station and warehouse immediately |
| `__landAnywhere()`, `__takeOff()`, `__returnToOrbit()` | Move between orbit and the surface for tests |
| `__visitResident` | Visit an unhappy resident |
| `__poacherStage` | What the scene framing sees, and why it sees nothing |
| `__camera`, `__scene`, `__gl` | Aim the camera and add objects to the scene to line up variants under the game's own lights |

A walkthrough that uses them is [poacher-debug.md](../tiny-dent/docs/briefs/poacher-debug.md). The cinematic pages add their own handles in dev mode only (`__cinematic`, `__crew`, `__planets`, `__planetGen`, `__breakdown`).

## 5. Test and cinematic pages

Pages that run one system on its own, outside the full game.

| Page | What it isolates |
| --- | --- |
| `/game/cinematic/?view=planet` | The planet-generation sequence (B01): a planet built one variable at a time |
| `/game/cinematic/?view=crew` | Runs the four robots in turn on one work area of a real run, showing what each weighed and chose. `?view=residents` follows one resident's response to planting; `?view=planets` shows five planets and five crews |
| `&clean` on a cinematic page | The bare 16:9 frame without the editing controls |
| `/game/?seed=1380&record` | Scene alone in a 16:9 frame, interface in a rail beside it (D-120) |
| `/game/dev/warehouse-board.html` (dev server only) | The warehouse and station in each size and material |
| `/game/dev/title-tuner.html`, `/game/dev/shovel-t-tuner.html` (dev server only) | Knobs for tuning the opening title and the shovel that replaces its final *t* |
| `tiny-dent/docs/boards/` (`component-board.html`, `creatures-clay.html`, `ares-9-residents.html` and others) | Design boards for robots, terrain and residents, compared at game scale |
| `/game/?audio-credits` | The audio credits screen |

Note that the warehouse board's parameters (`design`, `planet`, `view`, `ore`, `mat`) are read in [warehouseBoard.ts](../tiny-dent/src/debug/warehouseBoard.ts).

## 6. Automated tests

`npm test` in `tiny-dent/` runs 61 test files, each aimed at a rule that has to keep holding: for example conservation of material (nothing created or destroyed by an accounting bug), exactly-once cargo delivery, the poacher being seized once, and chunk meshes matching a whole-volume remesh. A failure here is the cheapest debug layer, because it names the rule that broke. Test notes that were already failing before a change are recorded in the exercise notes rather than hidden.

## 7. Guidebook views

The lessons use visual controls to show what an algorithm did to its data ([ViewportToolbar.jsx](../worldbuilding-guidebook/src/components/ViewportToolbar.jsx)).

- **Wireframe.** Shows the faces a mesher made. Lesson 03 step 08 compares Marching Cubes and Surface Nets this way. In the Lesson 02 terrain demos the `W` key toggles it too.
- **Chunk outlines.** In the chunking, editing and LOD demos of Lesson 03, each chunk's box is drawn, so you can see where the volume is cut and which chunk a seam belongs to.
- **Axes and orthographic view.** Show the world axes and remove perspective, so sizes and alignments can be compared directly.
- **Grayscale view.** Removes colour from height-coloured terrain so the height field itself can be read.
- **Dirty-chunk highlight.** Lesson 03 step 10 draws rebuilt chunks dark and untouched chunks pale, with a toggle between rebuilding everything and rebuilding only what changed.
- **Step legends and a per-step note.** Name what each colour in a demo means.

## 8. Hardware monitor

[console-monitor.html](../tiny-dent/public/console-monitor.html) reads the console's newline-delimited JSON stream over Web Serial and shows each channel (joystick, rotary, both buttons, slide potentiometer). It is a diagnostic page only; it checks that every input reaches the browser before any game mapping depends on it. Wiring, test records and the intermittent I²C faults seen on the bench are in [physical-console.md](../tiny-dent/docs/hardware/physical-console.md).
