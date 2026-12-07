# Learning Journey

This page tells the project as a path: where it started, what was learned along the way, what went wrong, and where it ended up. Each claim points to the file that records it, so the story can be checked against the repository. Week numbers follow the course calendar; decision numbers (D-xxx) refer to [decisions.md](../tiny-dent/docs/decisions.md).

| Section | What it covers |
| --- | --- |
| [1. Where it started](#1-where-it-started) | Weeks 2 to 5: the course lessons, before any game existed |
| [2. What was learned](#2-what-was-learned) | Each technique, and the part of the game it ended up in |
| [3. The project changed shape](#3-the-project-changed-shape) | From a scripted contract to a sandbox with robots |
| [4. What went wrong](#4-what-went-wrong) | Mistakes, reversals and things that were removed |
| [5. Where it ended up](#5-where-it-ended-up) | The current state, and what is not finished |
| [6. In the author's own words](#6-in-the-authors-own-words) | Space for first-person reflection |

## 1. Where it started

The course began with tools, not a game. Week 2 was React Three Fiber: a practice scene with geometry, materials, light and shadows, then a learning interface that links a DOM list to the 3D scene through shared state ([Exercise 01](exercise/01-r3f-baseline-scene.md), [Exercise 02](exercise/02-scene-learning-ui.md)). The lessons that followed were built as an interactive [guidebook](../worldbuilding-guidebook/), one technique at a time, each with live demos and a written exercise note.

The game started in Week 6, once voxel terrain and shaders were understood. The first version was called *Terraforming Contractor #1380*: a short narrative experience on one planet, Ares-9, with a Detector that scanned for Mineral, Life and Memory signals and endings called Silent, Heard and Erased. The design document of that version is kept in [archive/gdd-v0.5.md](../tiny-dent/docs/archive/gdd-v0.5.md).

## 2. What was learned

The guidebook is where each technique was learned and tested before it reached the game. The game does not share code with the guidebook; it ports the ideas.

| Week | Technique | What the exercise taught | Where it lives in the game |
| --- | --- | --- | --- |
| 2 | React Three Fiber | State belongs in the closest parent shared by every consumer. Shadows fail silently if any link of the renderer, light, caster and receiver chain is missing ([Exercise 01](exercise/01-r3f-baseline-scene.md), [Exercise 02](exercise/02-scene-learning-ui.md)) | Every view and panel |
| 3 | Noise and erosion | Octaves of noise build believable relief. Erosion needs double-buffered grids so each cell reads the old state ([Exercise 03](exercise/03-interactive-terrain-playground.md), [Exercise 04](exercise/04-simulation-driven-maps.md)) | Planet shape and surface relief |
| 4 | Voxels | One sign rule for density (negative inside) keeps meshing, editing and accounting consistent. Chunking and dirty-chunk rebuilds make edits cheap; LOD needs seam snapping ([Exercise 05](exercise/05-voxel-terrain.md)) | The whole planet: digging, filling, flattening |
| 5 | Shaders | Height, slope, distance and Fresnel can be read as data, not just decoration ([Exercise 06](exercise/06-shader-studies.md)) | Planet look, surface memory, the material lab |
| 6 | Distributions | Seeded placement with masks and slope filters gives variety that can be reproduced ([Exercise 07](exercise/07-scattering-system.md)) | Where the Gardener plants |
| 7 | Paths and particles | Candidate routes can be validated before use; emitters plus forces make atmosphere ([Exercise 08](exercise/08-spline-layer.md), [Exercise 09](exercise/09-particle-system.md)) | Robot and resident movement, dust |
| 8 | Branching systems | L-systems grow structure from rules; response experiments show what a rule does ([Exercise 10](exercise/10-branching-systems.md)) | Plants and resident response |

The other lessons were about working method. Exercise notes were kept apart from plans so that only observed results were written as results ([exercise README](exercise/README.md)). Decisions were logged with reasons and never edited after the fact; a reversal is a new entry that marks the old one superseded. That habit is what makes section 4 possible to write.

## 3. The project changed shape

Three outside prompts changed the direction.

- **Teacher feedback, Week 7.** The question was what would happen if the game played itself. The game moved from manual digging to robots that change the planet by visible rules: Miner, Gardener, Builder, then Rigger and Autopilot.
- **The crit of 20 October.** The themes were that the many actions lacked a clear goal, that causes and effects needed clearer roles, and that money and debt needed understandable consequences. The response is in [reviews/2026-10-20-crit.md](../tiny-dent/docs/reviews/2026-10-20-crit.md) and D-034: a free terraforming sandbox with consistent consequences. Residents "vote with their feet", so movement is feedback and not a score.
- **Scope.** The "contractor" story was retired and the game renamed *Tiny Dent* (D-062).

## 4. What went wrong

Everything below is recorded in the decision log, the tuning log or the exercise notes. It is listed as it happened, including the parts that were removed.

**The first design had too many ideas.** The v0.5 contract had several resource types, scanned signals, modules and fixed endings. D-044 reduced resources to Mineral alone; D-022 replaced fixed work cycles and finite energy with ordinary funds; D-039 removed the Sell button so minerals sell on delivery. The endings (M5) are still unbuilt.

**A formula was written backwards.** The first spec had the sphere density formula with the wrong sign. It was caught while building the field and corrected, keeping negative-inside as the one rule everything else depends on (D-012).

**A fix reversed what it was meant to protect.** Surface memory was first sketched as current density minus initial density. That returns to zero when a pit is refilled or jelly rebounds, which erases the very mark it should keep. The field became monotonic and only rises (D-061).

**Plants took over, then cost too much.** Once plants spread by themselves (D-063), they blocked every robot that keeps clear of them. Antennas got their own clearance rule, and the Builder now protects antennas only. A mature plant went from about 9,000 triangles to 1,578 to afford 400 of them. A lichen bug on the way: parts sank 0.01 into the ground while lichen was only 0.003 to 0.009 thick, so most of it never showed and planets looked sparser than they were.

**Some materials were too expensive.** In the surface frame-time test (PT-006), fur cost about ten times rock in the software renderer and ran at 2 fps before a shell budget was added; a jelly chunk rebuild took 12 to 39 ms. Jelly was later removed altogether (D-087). The test itself was automated, not a playtest, and the notes say so.

**Built, then taken out.** A Water planet with a real ocean volume (D-073) was built in Week 10 and removed in Week 14 (D-115); its brief survives in [archive/water-brief.md](../tiny-dent/docs/archive/water-brief.md). Roads that wore into the ground from traffic heat (D-070, D-075) are drawn only as footprints from Week 11. The guidebook's lesson tutor was hidden and switched off until all lessons are written.

**Design details that did not feel right.** The Drifter's first walk floated: a fixed bob unrelated to the feet, a pelvis turning the wrong way and boots sliding. It was rebuilt heel to toe (D-064). A "touch the rose" gesture was tried and removed. A first space backdrop had decorative planets and a blue-violet dust that was rejected; both were cut.

**Claims that could not be verified.** Early test entries state that no browser was connected, so live FPS and appearance were "unverified" until a person could look. Exercise 06 leaves one checkbox open because no shader mode reads real erosion data. One lesson test (Lesson 02 frontmatter) already failed before the voxel work and is recorded as such instead of being hidden.

**Hardware had loose connections.** The first breadboard prototype showed intermittent I²C `OSError` and "No pull up found" faults. They went away after reseating wires, but the cause was never isolated. The slide potentiometer passed its test on temporary clip leads and was not yet in the combined firmware when the notes were last updated ([physical-console.md](../tiny-dent/docs/hardware/physical-console.md)).

## 5. Where it ended up

Tiny Dent is a procedural sandbox: a seed fixes a planet's shape, material and resources; robots dig, plant, level and build by visible rules; five clay residents answer with satisfaction; planets that reply to a broadcast become persistent sites linked by trains. The player can also walk the surface as the Drifter, and a physical console of joystick, rotary encoder, buttons and a slide potentiometer can drive it. The root [README](../README.md#current-state) lists what is built and what is not.

Not finished: the end-of-run audit and the planet endings, cosmic ending visuals, supply-and-demand prices, simulation of planets other than the active one, and a playtest on low-end hardware.

## 6. In the author's own words


The name *Tiny Dent* comes from a quote by Steve Jobs: “We’re here to put a dent in the universe.” This idea resonates deeply with me. I'm fascinated by how even the smallest actions can leave a mark. A single decision can trigger a chain of reactions, some intended, others unexpected.

I began to see procedural world building as a reflection of our own society. Games offer a way to explore this idea. Through designing rules, state machines, and individual behaviors, I learned how these interactions shape a larger system.

I learned a lot of technical concepts throughout this course, but our approach was more about understanding than memorizing. I explored unfamiliar concepts through conversations with AI, learning why they exist, how they work, and when to use them. I didn't feel pressured to remember every technical detail. What mattered was knowing what was possible and understanding the logic behind it.

What I particularly appreciated about this course was the creative freedom. Few courses have given me this much room to explore my imagination. Ideas that once seemed too ambitious or unrealistic gradually became things I could actually build.

The hardest part, however, was managing the development process alongside AI. As my technical understanding grew, so did my ambitions. AI made it easy to pursue new ideas, but the roadmap quickly became messy. Building more was no longer the problem. Knowing what to build, what to keep, and what to let go of was.

In the age of vibe coding, I believe the ability to make critical decisions is becoming increasingly important. Otherwise, even good ideas can become a tangled mess.