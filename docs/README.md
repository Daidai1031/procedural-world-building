# Documentation Index

This page is the map of the repository's documentation. It lists every page worth reading, in the order a new reader would want them, with one line on what each page contains. The project has two halves: **Tiny Dent**, the game, and the **guidebook**, the interactive course site where each technique was learned first.

**Suggested path for a first read:** the [project README](../README.md), then the [learning journey](learning-journey.md), then the game's [procedural system](../tiny-dent/docs/procedural-system.md). Everything else is reference.

## 1. Start here

| Page | What it contains |
| --- | --- |
| [Project README](../README.md) | What Tiny Dent is, how it plays, how it is made, the weekly development log with screenshots, and how to run it |
| [Learning journey](learning-journey.md) | Where the project started, what each lesson taught, what went wrong, and where it ended up |
| [Debug layers](debug-layers.md) | Every overlay, panel, console handle and test page used to watch the simulations, and how to open each |
| [Credits and disclosure](credits.md) | Downloaded music and sounds, reference images, fonts, libraries, and where AI tools were used |

## 2. The game: procedural content and its algorithms

The game's documents live in [tiny-dent/docs/](../tiny-dent/docs/README.md), which has its own full index. The pages below explain the procedural content: the algorithms, the parameters that shape a planet, and the values in use.

| Page | What it contains |
| --- | --- |
| [Game README](../tiny-dent/README.md) | Controls, commands, and the current design direction |
| [Procedural system](../tiny-dent/docs/procedural-system.md) | The causal chain in plain words: seed → planet → robot work → environmental change → resident response |
| [Specification](../tiny-dent/docs/spec.md) | Requirement IDs with algorithms and acceptance checks, including density fields, Marching Cubes, chunking, LOD and the debug tools |
| [Tuning](../tiny-dent/docs/tuning.md) | The parameter values in use, why they were chosen, and measured test results (frame times, plant spread) |
| [Design](../tiny-dent/docs/design.md) | Why the game exists, the player's experience, and the design pillars |
| [Decisions](../tiny-dent/docs/decisions.md) | Every design decision (D-001 onwards) with its reason, including the ones later reversed |
| [Roadmap](../tiny-dent/docs/roadmap.md) | What is built, what is next, and the development history |
| [Content](../tiny-dent/docs/content.md) | Player-facing text and tone |
| [Feature briefs](../tiny-dent/docs/README.md#briefs-feature-briefs-and-implementation-notes) | One brief per larger feature: planet materials, the system view, the Star Poacher, the multi-planet ecology |
| [Design boards](../tiny-dent/docs/README.md#boards-visual-boards-and-previews-open-in-a-browser) | Browser pages that compare robot, resident, station and warehouse options at game scale |
| [Sound design](../tiny-dent/docs/README.md#audio-sound-design) | Music by scene and planet, and the residents' sounds |
| [Crit response, 20 October](../tiny-dent/docs/reviews/2026-10-20-crit.md) | Feedback from the mid-semester crit and the design changes that followed |
| [Archived first design](../tiny-dent/docs/archive/gdd-v0.5.md) | The original *Terraforming Contractor #1380* design, kept to show where the project began |

## 3. The physical console

| Page | What it contains |
| --- | --- |
| [Physical console](../tiny-dent/docs/hardware/physical-console.md) | Parts, wiring, firmware, bench tests and photographs of the ESP32-S3 controller |
| [Console interaction](../tiny-dent/docs/hardware/interaction-spec.md) | What each control does in the game |
| [Firmware](../tiny-dent/hardware/circuitpython/dent-console-v1/) | CircuitPython code running on the board |

## 4. The guidebook: course lessons

| Page | What it contains |
| --- | --- |
| [Guidebook README](../worldbuilding-guidebook/README.md) | How each lesson is made, from class notes to a step-by-step interactive page, and how to run the site |
| [Guidebook weekly log](../worldbuilding-guidebook/LOG.md) | Weeks 2 to 8, lesson by lesson, with demos |
| [Lesson content](../worldbuilding-guidebook/content/lessons/) | Lesson text, one folder per lesson: scene anatomy, procedural maps, voxels, shaders, distributions, paths, particles, branching systems |
| [Guidebook specification](../worldbuilding-guidebook/spec/SPEC.md) | Requirements for the course site itself |

## 5. Exercise notes

Field notes written after each lesson was built: what was produced, the source files, exact parameters, observed behaviour and problems. The [exercise index](exercise/README.md) has the full table.

| Exercise | Topic |
| --- | --- |
| [01](exercise/01-r3f-baseline-scene.md) | React Three Fiber baseline scene: geometry, materials, light, shadows |
| [02](exercise/02-scene-learning-ui.md) | A DOM interface linked to the 3D scene through shared state |
| [03](exercise/03-interactive-terrain-playground.md) | Noise functions and height-field terrain |
| [04](exercise/04-simulation-driven-maps.md) | Hydraulic erosion on a grid |
| [05](exercise/05-voxel-terrain.md) | Density fields, Marching Cubes, Surface Nets, chunks and LOD |
| [06](exercise/06-shader-studies.md) | Shader studies and the composite material lab |
| [07](exercise/07-scattering-system.md) | Seeded scattering and populations |
| [08](exercise/08-spline-layer.md) | Spline paths projected onto terrain |
| [09](exercise/09-particle-system.md) | Particle emitters and forces |
| [10](exercise/10-branching-systems.md) | L-systems and branching structures |

## 6. Tutorials

Study material prepared before coding. Index: [tutorials/README.md](tutorials/README.md).

| Tutorial | Topic |
| --- | --- |
| [React basics](tutorials/react-basics.md) | JSX, components, props and state |
| [Three.js with React](tutorials/threejs-react-scene.md) | Camera, geometry, lights, materials and a world grid |
| [Firebase setup](tutorials/firebase-setup.md) | Accounts, Firestore and Hosting for the guidebook |

## 7. Images and media

All images used by the documentation are in [media/](media/):

| Folder | What it holds |
| --- | --- |
| [media/weekly/](media/weekly/) | Screenshots and recordings from each week, named `weekNN_topic` |
| [media/design/](media/design/) | The hand-drawn system sketch and the Drifter rig viewer |
| [media/reference/](media/reference/) | Reference images; `source/` keeps the originals (see [credits](credits.md#3-reference-images)) |
| [media/hardware/](media/hardware/) | Photographs of the physical console |

## 8. Building and deployment

| Page | What it contains |
| --- | --- |
| [Deployment README](../deployment/README.md) | How the homepage, guidebook and game are built into one Firebase Hosting site |
| [Homepage design decisions](../deployment/home/DESIGN_DECISIONS.md) | Choices made for the project homepage |
| [Midterm submission](midterm-submission.txt) | Links handed in at the midterm |
