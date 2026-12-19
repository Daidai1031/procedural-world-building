[Tiny Dent](../README.md) · [Contents](README.md) · [Procedural systems](procedural-systems.md)

# Debug layers

[Open seed 1380](https://worldbuilding-guidebook.web.app/game/?seed=1380&debug=1) · [Open PERF](https://worldbuilding-guidebook.web.app/game/?seed=perf&debug=1&perf=1) · [Replay study](https://worldbuilding-guidebook.web.app/world-systems/)

| Question | Inspect |
| --- | --- |
| What changed after a dig? | [Terrain](#01-terrain) |
| Why did a frame take longer? | [Performance](#02-performance) |
| Why did the crew skip a site? | [Robot surveys](#03-robot-surveys) |
| What made a resident move? | [Habitat and traffic](#04-habitat-and-traffic) |
| How do I reproduce a state? | [Developer tools](#05-developer-tools) |
| Did the browser receive the input? | [Hardware](#06-hardware) |

## 01 Terrain

[![Week 14 game capture with the M0 debug overlay in the lower right](media/weekly/week14_planet_screen.jpg)](media/weekly/week14_planet_screen.jpg)

*Week 14 · Seed 1380 · Read the lower-right panel. Click the image for full size.*

| Overlay | Captured value | What I check |
| --- | --- | --- |
| FPS | 47 | Frames averaged over the most recent sampling window, roughly one second. |
| Chunks | 64 | All cells of the 4 × 4 × 4 chunk grid. |
| LOD 0 / 1 / 2 | 28 / 8 / 2 | 38 chunks have geometry. The other 26 have empty meshes. |
| Dirty | 0 | The rebuild queue is empty at this instant. |
| Remesh | 44.8 ms | Time spent in the last remeshing pass, which can process several chunks. |
| Residents | 9 peek · 2 hide | A snapshot of behavior. Check the homes and disturbance alongside it. |
| Habitat | 11/11 homes OK | A valid home can still be noisy. |

**Try a dig.** Choose Manual, make one small cut and pause between edits. Watch Dirty and Remesh. A quick rebuild can finish before the next reading. Repeat near a chunk boundary. The brush border can reach neighboring chunks.

The 44.8 ms reading exceeds the 16.7 ms budget for one frame at 60 fps. It can stay on screen after the work finishes. Use the hitch log to investigate the timing.

[Overlay](../tiny-dent/src/debug/DebugOverlay.tsx) · [Queue and LOD counts](../tiny-dent/src/world/planet.ts) · [Chunk borders](../tiny-dent/src/world/voxels/chunks.js)

## 02 Performance

[Open a test session](https://worldbuilding-guidebook.web.app/game/?seed=perf&debug=1&perf=1) and select **PERF**. The material test leaves the current planet. Use a separate run.

1. Keep the same view, workload and quality level. Select **Copy report** for a baseline.
2. Change one setting at a time. Try render scale, shadows, then particles. Restore the baseline between comparisons.
3. Compare frame time, worst frame, draw calls and triangles. The log records frames over 50 ms. CPU render submission time alone cannot identify a GPU bottleneck.

**Why I tested fur.** The automated [PT-006 test](../tiny-dent/docs/tuning.md#pt-006---2026-10-30---surface-frame-times-automated-not-a-playtest) used a 1280 × 800 orbit view, five pits and a six-second window.

| Material | RTX 4060 laptop | SwiftShader |
| --- | ---: | ---: |
| Rock | 60 fps | 18 fps |
| Fur before the shell limit | 60 fps | 2 fps |

The software renderer exposed the relative cost of drawing fur. I limited the number of layers. This test leaves low-end hardware performance open.

**Auto quality** drops one level after three consecutive two-second windows below 40 fps. It stays there until changed. A single slow frame and a sustained slowdown trigger different responses.

[PERF panel](../tiny-dent/src/debug/PerfPanel.tsx) · [Hitch log](../tiny-dent/src/debug/perfStore.ts) · [Quality governor](../tiny-dent/src/ui/QualityGovernor.tsx)

## 03 Robot surveys

[Watch the crew](https://worldbuilding-guidebook.web.app/game/cinematic/?view=crew) to see the candidates each robot considered. A rejected candidate and a valid site with a losing score require different fixes.

| Symptom | Check first | Then compare |
| --- | --- | --- |
| Miner skips visible ore | Is it known, uncollected and inside the work area? | Distance from the robot, then mineral ID |
| Leveler leaves a pit | Is it protected? Is there soil for filling? | Depth below the surrounding ring |
| Gardener skips a flat patch | Is there clearance and support? | Prepared sites first, then slope |
| Rigger skips a summit | Is the slope within 0.60 radians? | Distance from the planet center |

**Replay check.** In [From Seed to Habitat](https://worldbuilding-guidebook.web.app/world-systems/), keep the defaults and select `surface-50`. Compare **Roughness**, **Fill & Flatten** and **Planting Candidates**. The [study](../tiny-dent/docs/briefs/world-systems-implementation.md) uses a scripted survey and a separate repair ranking. Its markers explain the sequence. The crew recording shows the game’s own decisions.

[Robot parameters](procedural-systems.md#03-crew) · [Survey ranking](../tiny-dent/src/systems/placer.ts)

## 04 Habitat and traffic

<p>
  <img src="media/weekly/week13_footprints.jpg" alt="Drifter footprints on the surface" width="49%">
  <img src="media/weekly/week14_system_trains.jpg" alt="System view with the Trains panel and interplanetary routes" width="49%">
</p>

*Week 13 · The Drifter’s footprints. Week 14 · Rail routes in the system view.*

**Habitat.** Check the home count and local disturbance before interpreting a move. At disturbance 0.25, the Quiet term is 0.5. At 0.50 it reaches zero. Compare the [resident’s explanation](../tiny-dent/src/systems/satisfaction.ts) with the [five comfort terms](procedural-systems.md#05-residents).

**Ground traffic.** The [Roads & paths panel](../tiny-dent/src/ui/TrafficPanel.tsx) defines four layers for inspecting the walking graph. The current game UI does not mount this panel. With `?debug=1`, inspect the busiest edges of the starting planet in the browser console. Run again after residents have walked.

```js
{
  const { heat, roads, uses } = window.__run.getState().nav
  console.table(Object.entries(heat)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([edge, value]) => ({ edge, heat: value, crossings: uses[edge], road: roads.includes(edge) })))
}
```

An empty table means there are no edges with recorded heat at that moment.

| Layer | What it reveals |
| --- | --- |
| Navigation nodes | Valid points on the terrain graph |
| Traffic heat | Each crossing adds 1, capped at 60. Heat decays by a factor of 0.9942 every 30 ticks. |
| Footprints | Walked, passable edges. A path threshold is reached at heat 3. |
| Worn roads | A crossing that brings heat to 8 records a road. Footprints mark the route. |

**Rail traffic.** Pull back to the system view. In **Trains**, toggle **Rail routes** and **Trains** separately to distinguish a connection from traffic on it.

[Ground graph](../tiny-dent/src/systems/traffic.ts) · [Ground rendering](../tiny-dent/src/views/RoadsView.tsx) · [Train controls](../tiny-dent/src/ui/LogisticsPanel.tsx)

## 05 Developer tools

<details>
<summary>Browser console</summary>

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

</details>

<details>
<summary>Recording and test pages</summary>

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

</details>

<details>
<summary>Guidebook views</summary>

The lessons use visual controls to show what an algorithm did to its data ([ViewportToolbar.jsx](../worldbuilding-guidebook/src/components/ViewportToolbar.jsx)).

- **Wireframe.** Shows the faces a mesher made. Lesson 03 step 08 compares Marching Cubes and Surface Nets this way. In the Lesson 02 terrain demos the `W` key toggles it too.
- **Chunk outlines.** In the chunking, editing and LOD demos of Lesson 03, each chunk's box is drawn, so you can see where the volume is cut and which chunk a seam belongs to.
- **Axes and orthographic view.** Show the world axes and remove perspective, so sizes and alignments can be compared directly.
- **Grayscale view.** Removes colour from height-coloured terrain so the height field itself can be read.
- **Dirty-chunk highlight.** Lesson 03 step 10 draws rebuilt chunks dark and untouched chunks pale, with a toggle between rebuilding everything and rebuilding only what changed.
- **Step legends and a per-step note.** Name what each colour in a demo means.

</details>

**Automated checks.** Run `npm --prefix tiny-dent test` from the repository root. Tests cover material accounting, cargo delivery and chunk meshes against a whole-volume rebuild.

## 06 Hardware

[![Console wiring on the bench](media/hardware/console_layout.jpg)](../tiny-dent/docs/hardware/physical-console.md)

The [serial monitor](../tiny-dent/public/console-monitor.html) reads JSON over Web Serial. Move one control at a time and check its channel before testing the game mapping. I tested the slider separately on GPIO4. Reseating the wires cleared an intermittent I²C error, but I never isolated its cause.

[Bench notes](../tiny-dent/docs/hardware/physical-console.md) · [Learning journey](learning-journey.md) · [Contents](README.md)
