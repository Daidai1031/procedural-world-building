[Tiny Dent](../README.md) · [Play DENT](https://worldbuilding-guidebook.web.app/game/) · [Project site](https://worldbuilding-guidebook.web.app/)

# Documentation

[Project](#project) · [Systems](#systems) · [Controller](#controller) · [Guidebook](#guidebook) · [Exercises](#exercises) · [Tutorials](#tutorials) · [Media](#media) · [Deployment](#deployment)

## Project

| Page | Inside |
| --- | --- |
| [Learning journey](learning-journey.md) | Early experiments, mistakes and changes in direction |
| [Development journal](development-journal.md) | Week 2–14 builds, screenshots and console tests |
| [Design process](design-process.md) | Character studies, interface, music and visual references |
| [Field guide](field-guide.md) | Gameplay, system map, source files and current limits |
| [Debug layers](debug-layers.md) | Simulation overlays, performance tools and test scenes |
| [Credits & AI disclosure](credits.md) | Assets, references, licenses and AI assistance |

## Systems

[Technical breakdown](https://worldbuilding-guidebook.web.app/#behind) · [From Seed to Habitat](https://worldbuilding-guidebook.web.app/world-systems/) · [Game documentation](../tiny-dent/docs/README.md)

| Page | Inside |
| --- | --- |
| [Replay notes](../tiny-dent/docs/briefs/world-systems-implementation.md) | Model assumptions and reproducible experiments |
| [Game README](../tiny-dent/README.md) | Controls, commands, and the current design direction |
| [Procedural systems](procedural-systems.md) | Generation settings, crew decisions, plant growth and resident comfort |
| [Original system brief](../tiny-dent/docs/procedural-system.md) | Early design goals and proposed rules |
| [Specification](../tiny-dent/docs/spec.md) | Requirement IDs with algorithms and acceptance checks, including density fields, Marching Cubes, chunking, LOD and the debug tools |
| [Tuning](../tiny-dent/docs/tuning.md) | Parameter snapshots, frame times and plant spread tests |
| [Design](../tiny-dent/docs/design.md) | Why the game exists, the player's experience, and the design pillars |
| [Decisions](../tiny-dent/docs/decisions.md) | Design decisions, tradeoffs and reversals |
| [Roadmap](../tiny-dent/docs/roadmap.md) | What is built, what is next, and the development history |
| [Content](../tiny-dent/docs/content.md) | Player-facing text and tone |
| [Feature briefs](../tiny-dent/docs/README.md#briefs-feature-briefs-and-implementation-notes) | One brief per larger feature: planet materials, the system view, the Star Poacher, the multi-planet ecology |
| [Design boards](../tiny-dent/docs/README.md#boards-visual-boards-and-previews-open-in-a-browser) | Browser pages that compare robot, resident, station and warehouse options at game scale |
| [Sound design](../tiny-dent/docs/README.md#audio-sound-design) | Music by scene and planet, and the residents' sounds |
| [Crit response, 20 October](../tiny-dent/docs/reviews/2026-10-20-crit.md) | Feedback from the mid-semester crit and the design changes that followed |
| [Archived first design](../tiny-dent/docs/archive/gdd-v0.5.md) | The original *Terraforming Contractor #1380* design, kept to show where the project began |

## Controller

| Page | Inside |
| --- | --- |
| [Physical console](../tiny-dent/docs/hardware/physical-console.md) | Parts, wiring, firmware, bench tests and photographs of the ESP32-S3 controller |
| [Console interaction](../tiny-dent/docs/hardware/interaction-spec.md) | What each control does in the game |
| [Firmware](../tiny-dent/hardware/circuitpython/dent-console-v1/) | CircuitPython code running on the board |

## Guidebook

[Open the interactive guidebook](https://worldbuilding-guidebook.web.app/guidebook/)

| Page | Inside |
| --- | --- |
| [Guidebook README](../worldbuilding-guidebook/README.md) | How each lesson is made, from class notes to a step-by-step interactive page, and how to run the site |
| [Guidebook weekly log](../worldbuilding-guidebook/LOG.md) | Weeks 2 to 8, lesson by lesson, with demos |
| [Lesson content](../worldbuilding-guidebook/content/lessons/) | Lesson text, one folder per lesson: scene anatomy, procedural maps, voxels, shaders, distributions, paths, particles, branching systems |
| [Guidebook specification](../worldbuilding-guidebook/spec/SPEC.md) | Requirements for the course site itself |

| Lesson | Technique | Used in the game for |
| --- | --- | --- |
| 02 Procedural maps | noise, erosion | planet shape |
| 03 Voxels | density fields, Marching Cubes, chunks, LOD | terrain and editing |
| 04 Shaders | height, slope, Fresnel, MatCap | planet look |
| 05 Distributions | seeded placement, slope filtering | Gardener planting rules |
| 06 Paths | splines, route validation | robot and resident movement |
| 07 Particles | emitters, forces | atmosphere |
| 08 Branching systems | L-systems, response experiments | plants, resident response |

## Exercises

[Exercise index](exercise/README.md)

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

## Tutorials

[Tutorial index](tutorials/README.md)

| Tutorial | Topic |
| --- | --- |
| [React basics](tutorials/react-basics.md) | JSX, components, props and state |
| [Three.js with React](tutorials/threejs-react-scene.md) | Camera, geometry, lights, materials and a world grid |
| [Firebase setup](tutorials/firebase-setup.md) | Accounts, Firestore and Hosting for the guidebook |

## Media

| Folder | What it holds |
| --- | --- |
| [media/weekly/](media/weekly/) | Screenshots and recordings from each week, named `weekNN_topic` |
| [media/design/](media/design/) | The hand-drawn system sketch and the Drifter rig viewer |
| [media/reference/](media/reference/) | Reference images; `source/` keeps the originals (see [credits](credits.md#3-reference-images)) |
| [media/hardware/](media/hardware/) | Photographs of the physical console |

## Deployment

| Page | Inside |
| --- | --- |
| [Deployment README](../deployment/README.md) | How the homepage, guidebook and game are built into one Firebase Hosting site |
| [Homepage design decisions](../deployment/home/DESIGN_DECISIONS.md) | Choices made for the project homepage |
| [Midterm submission](midterm-submission.txt) | Links handed in at the midterm |
