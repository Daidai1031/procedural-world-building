[Tiny Dent](../README.md) · [Contents](README.md) · [Development journal](development-journal.md)

# Learning journey

I studied urban planning before I started making games. One thing that stuck with me was how often we dig into hillsides and clear land to build roads and cities, then spend some of the money we make trying to repair the damage we’ve done.

In my first prototype, I could point at a hill and flatten it. A few weeks later, a little rock creature could be living underneath it.

[Terrain](#01-terrain) · [First planet](#02-first-planet) · [Robots](#03-robots) · [Residents](#04-residents) · [Mistakes](#05-mistakes) · [Controller](#06-controller)

## 01 Terrain

My first [Three.js scene](development-journal.md#week-2-react-three-fiber-fundamentals) was a grid, a few shapes and a light. I built an [interactive guidebook](https://worldbuilding-guidebook.web.app/guidebook/) so I could change one setting at a time and see what it did.

<p>
  <img src="media/weekly/week05_fresnel.jpg" alt="A distance mask around a probe and a bright Fresnel rim" width="49%">
  <img src="media/weekly/week05_shader_lab.jpg" alt="The shader lab with individual material layers" width="49%">
</p>

*Week 5 · A single shader study and the material lab I built from those experiments.*

A height map gave me one elevation at each point. I wanted to dig sideways into a hill. With [voxels](exercise/05-voxel-terrain.md), I could ask whether any point in space was solid or empty. I got the sign backwards in my first formula. Once I settled on negative values inside the ground, digging and filling made sense together.

## 02 First planet

I called it [*Terraforming Contractor #1380*](../tiny-dent/docs/archive/gdd-v0.5.md). I had one planet, Ares-9, and plans for three endings. The part I could already play was much smaller. I could scan for a signal, dig toward it and watch the ground open up.

<p>
  <img src="media/weekly/week06_milestone_m0.jpg" alt="First editable planet at milestone M0" width="49%">
  <img src="media/weekly/week06_milestone_m1.jpg" alt="The next build with the Detector at milestone M1" width="49%">
</p>

*[Week 6](development-journal.md#week-6-the-first-prototype) · From editing the surface to looking for something underneath it.*

I used Marching Cubes to turn the density field into a visible surface. Dividing it into chunks meant a small dig only had to rebuild the nearby pieces. I could test the same edit again by starting from the same seed.

## 03 Robots

My professor asked what would happen if the game played itself.

[![The early robot crew working on a planet](media/weekly/week07_world.gif)](development-journal.md#week-7-robots-that-terraform-by-rules)

*[Week 7](development-journal.md#week-7-robots-that-terraform-by-rules) · I set the work area. The robots choose where to go.*

I had to break down what I did instinctively with the mouse. The Miner scans for ore, flies above a target, then digs inward one step at a time. Each step needs a condition for moving on. That was how I learned to think in states.

The Gardener taught me something else. Early on, it planted on flat ground and built antennas on high ground. Giving antennas to a separate robot, the Rigger, made it easier to see who had changed what.

[Watch the four robots](https://worldbuilding-guidebook.web.app/game/cinematic/?view=crew) · [Miner logic](../tiny-dent/src/systems/miner.ts)

## 04 Residents

At the [October 20 crit](../tiny-dent/docs/reviews/2026-10-20-crit.md), I had plenty of actions and a harder question to answer. How would a player know what their work meant?

I kept coming back to an idea from urban planning. People can *vote with their feet*. If a place gets too noisy, they may leave. I wanted players to notice a resident moving away and wonder why.

<p>
  <img src="media/weekly/week08_resident_design.jpg" alt="Nine early studies of resident body shapes" width="49%">
  <img src="media/weekly/week12_clay_cast.jpg" alt="The five clay residents in the later cast" width="49%">
</p>

*[Week 8](development-journal.md#week-8-autopilot-signal-planets-and-residents) · Nine body studies. [Week 12](development-journal.md#week-12-clay-residents-and-the-opening) · Five clay residents.*

A hole can be useful shelter. A robot working nearby can make the same spot uncomfortable. I could finally see how a rule I wrote for one character changed the experience of another.

[![The Drifter talks to a resident about its surroundings](media/weekly/week13_resident_talk.jpg)](https://worldbuilding-guidebook.web.app/game/cinematic/?view=residents)

*[Week 13](development-journal.md#week-13-the-star-poacher-stations-and-resident-talk) · I could land as the Drifter and ask a resident what was wrong.*

## 05 Mistakes

<p>
  <img src="media/weekly/week11_ground_record.jpg" alt="A ground record identifies an open pit and the robot that dug it" width="49%">
  <img src="media/weekly/week09_plant_spread.jpg" alt="Vegetation spreading across a planet from a few planting sites" width="49%">
</p>

**The planet forgot.** I first planned to measure a mark by subtracting the original density from the current density. Dig a hole, fill it back in, and the difference returns to zero. I wanted the planet to remember both actions. I gave it a separate record that only accumulates changes. [Decision D-061](../tiny-dent/docs/decisions.md)

**The plants took over.** In an automated test, the Gardener planted 11–12 plants. Their descendants brought the total to 100 after two minutes and 400 after about five. Robots that avoided every plant ran out of room. I changed which obstacles they had to respect and cut a mature plant from roughly 9,000 triangles to 1,578. [Plant spread test](../tiny-dent/docs/tuning.md#pt-007---2026-11-01---plant-spread-automated-not-a-playtest)

**Fur looked fine at 60 fps.** Rock and fur both ran at 60 fps on the RTX 4060 laptop in the [surface test](../tiny-dent/docs/tuning.md#pt-006---2026-10-30---surface-frame-times-automated-not-a-playtest). In software rendering, rock ran at 18 fps and fur at 2. I added a limit on the layers used to draw fur. I still need to test on a low-end laptop.

<details>
<summary>What I cut</summary>

I dropped the fixed work cycles and the Sell button. I built a [water planet](development-journal.md#week-10-the-drifter-and-a-multi-planet-ecosystem) and later removed it. I kept the [ocean design](../tiny-dent/docs/archive/water-brief.md) and the [decision log](../tiny-dent/docs/decisions.md) so I could trace the changes. Roads became footprints. The Drifter lost a gesture that touched the rose on the Drifter’s chest.

</details>

## 06 Controller

A friend struggled to hold the mouse button down to rotate the planet and use WASD to walk. I had spent weeks deciding how the robots should move. Watching someone play made me reconsider how the player moved.

<p>
  <img src="media/hardware/console_layout.jpg" alt="Breadboard with joystick, rotary encoder, buttons and a slider on temporary leads" width="49%">
  <img src="media/hardware/console_demo.jpg" alt="The physical controller in front of Tiny Dent on a laptop" width="49%">
</p>

*[Bench tests](../tiny-dent/docs/hardware/physical-console.md) · From individual inputs to a playable ESP32-S3 prototype.*

I tested the slider separately on temporary leads. An intermittent I²C error disappeared when I reseated the wires. I never isolated the cause. The [input monitor](../tiny-dent/public/console-monitor.html) let me check what reached the browser before changing the controls in the game.

## Where I ended up

[![The final course build with multiple planets and train routes](media/weekly/week14_system_trains.jpg)](development-journal.md#week-14-paper-and-stamp-restyle-and-the-warehouse)

*[Week 14](development-journal.md#week-14-paper-and-stamp-restyle-and-the-warehouse) · Planets connected by trains. Crews on other planets with saved state can keep working in the background.*

The name *Tiny Dent* comes from Steve Jobs’s line, “We’re here to put a dent in the universe.” I like how small a dent can be. I started with three planned endings. What stayed with me was a much smaller moment, watching a resident decide to move.

I began to see procedural world building as a reflection of our own society. Games offer a way to explore this idea. Through designing rules, state machines, and individual behaviors, I learned how these interactions shape a larger system.

I learned a lot of technical concepts throughout this course, but our approach was more about understanding than memorizing. I explored unfamiliar concepts through conversations with AI, learning why they exist, how they work, and when to use them. I didn't feel pressured to remember every technical detail. What mattered was knowing what was possible and understanding the logic behind it.

What I particularly appreciated about this course was the creative freedom. Few courses have given me this much room to explore my imagination. Ideas that once seemed too ambitious or unrealistic gradually became things I could actually build.

The hardest part, however, was managing the development process alongside AI. As my technical understanding grew, so did my ambitions. AI made it easy to pursue new ideas, but the roadmap quickly became messy. Building more was no longer the problem. Knowing what to build, what to keep, and what to let go of was.

In the age of vibe coding, I believe the ability to make critical decisions is becoming increasingly important. Otherwise, even good ideas can become a tangled mess.

<details>
<summary>Course experiments and where I used them</summary>

| Week | Technique | What the exercise taught | Where it lives in the game |
| --- | --- | --- | --- |
| 2 | React Three Fiber | State belongs in the closest parent shared by every consumer. Shadows fail silently if any link of the renderer, light, caster and receiver chain is missing ([Exercise 01](exercise/01-r3f-baseline-scene.md), [Exercise 02](exercise/02-scene-learning-ui.md)) | Every view and panel |
| 3 | Noise and erosion | Octaves of noise build believable relief. Erosion needs double-buffered grids so each cell reads the old state ([Exercise 03](exercise/03-interactive-terrain-playground.md), [Exercise 04](exercise/04-simulation-driven-maps.md)) | Planet shape and surface relief |
| 4 | Voxels | One sign rule for density (negative inside) keeps meshing, editing and accounting consistent. Chunking and dirty-chunk rebuilds make edits cheap; LOD needs seam snapping ([Exercise 05](exercise/05-voxel-terrain.md)) | The whole planet: digging, filling, flattening |
| 5 | Shaders | Height, slope, distance and Fresnel can be read as data, not just decoration ([Exercise 06](exercise/06-shader-studies.md)) | Planet look, surface memory, the material lab |
| 6 | Distributions | Seeded placement with masks and slope filters gives variety that can be reproduced ([Exercise 07](exercise/07-scattering-system.md)) | Where the Gardener plants |
| 7 | Paths and particles | Candidate routes can be validated before use; emitters plus forces make atmosphere ([Exercise 08](exercise/08-spline-layer.md), [Exercise 09](exercise/09-particle-system.md)) | Robot and resident movement, dust |
| 8 | Branching systems | L-systems grow structure from rules; response experiments show what a rule does ([Exercise 10](exercise/10-branching-systems.md)) | Plants and resident response |

</details>

[Play DENT](https://worldbuilding-guidebook.web.app/game/) · [Development journal](development-journal.md) · [Debug layers](debug-layers.md) · [AI disclosure](credits.md)
