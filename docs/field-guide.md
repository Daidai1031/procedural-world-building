[Tiny Dent](../README.md) · [Contents](README.md)

# Field guide

## The idea

Every planet starts from a seed: a shape, a material, a mineral budget, a species of residents. You place robots, size their work areas, and let them carve, plant, and build. The planet changes; the residents react. They shelter underground, peek out, tremble near robot work, and move toward quieter ground. They “vote with their feet,” so the consequences of your work are visible without the game declaring one ideal outcome.

You may chase resources, grow flourishing habitats, or pursue strange planetary forms. Planets that answer your broadcasts become new, persistent sites to visit, so each run grows into a small system of different worlds.

## System overview

![Hand-drawn system overview of Tiny Dent: planet generation, robot action and resident feedback](media/design/system_sketch.jpg)

*Hand-drawn system overview. The full-resolution scan is [docs/media/design/system_sketch_full.png](media/design/system_sketch_full.png).*

The sketch reads in three rows, top to bottom:

1. **Planet generation.** A seed fixes the planet’s **shape** (size, holes), its **material** (rock, metal, …) and its **resource distribution**.
2. **Robot action.** Each robot reads the planet and changes it. The **Miner** goes to the resources and digs, which earns money and energy. The **Leveler** cuts the steepest ground. The **Rigger** raises antennas on the flattest high ground, and antennas lead to **discovery** of other planets. The **Gardener** plants, which changes the environment.
3. **Resident feedback.** Residents add it up into **satisfaction**: a hole to hide in helps, robot noise hurts, and vegetation that suits them helps. Satisfaction drives **behaviour**. A resident either **moves** on its planet, leaving steps and footprints that wear back into the terrain, or **leaves**, travels and migrates to another world, which feeds discovery again.

The strip at the bottom is the planet system: several small worlds, each with its robots and residents, joined by routes.

### What runs underneath

The game is five parts that feed each other:

| Part | What it does | Code |
| --- | --- | --- |
| **Planet** | A seed decides the shape, the material and where the ore is. The ground is a density field; an edit rebuilds only the chunks it touches. | [planet.ts](../tiny-dent/src/world/planet.ts), [voxels/](../tiny-dent/src/world/voxels/) |
| **Robots** | The Miner digs ore and carries it to the warehouse. The Leveler cuts high ground and fills low ground. The Rigger raises antennas, the station and the warehouse. The Gardener sows; plants then spread by themselves. | [miner.ts](../tiny-dent/src/systems/miner.ts), [builder.ts](../tiny-dent/src/systems/builder.ts), [rigger.ts](../tiny-dent/src/systems/rigger.ts), [gardener.ts](../tiny-dent/src/systems/gardener.ts) |
| **Residents** | Each resident scores its home: a hole to hide in, robot noise, the plants it likes. That score decides whether it stays, walks somewhere quieter, or leaves the planet. Its walks press footprints into the ground. | [residents.ts](../tiny-dent/src/systems/residents.ts), [satisfaction.ts](../tiny-dent/src/systems/satisfaction.ts), [footprints.ts](../tiny-dent/src/systems/footprints.ts) |
| **Planets and trains** | Broadcasts find new planets. Trains carry ore, materials and residents between them, and residents can settle elsewhere or go home. | [system.ts](../tiny-dent/src/systems/system.ts), [logistics.ts](../tiny-dent/src/systems/logistics.ts), [migration.ts](../tiny-dent/src/systems/migration.ts) |
| **Money** | Ore is sold through the warehouse; electricity and manual edits cost credits. All planets share one balance, and the run ends at −₡50. | [economy.ts](../tiny-dent/src/systems/economy.ts), [depot.ts](../tiny-dent/src/systems/depot.ts) |

Only the planet you are on runs its simulation. The others wait as saved snapshots that can still receive cargo and residents.

## How it plays

- **Auto and Autopilot.** Place a Miner, Gardener, Leveler, or Rigger, size its spherical work area, and it works by itself. Autopilot hands the whole planet to the crew, which sweeps the surface sector by sector.
- **Manual.** Dig, Add Terrain, Flatten, and a Detector that scans for Mineral, Life, and Memory signals. Manual mode pauses the simulation, so robots never dig unseen.
- **Surface visits.** Land as the Quiet Drifter and walk the planet in third person. Click a pit, a plant or a tower to read its record, or talk to a resident about what is bothering it.
- **Economy.** Minerals go to the warehouse and leave with the company freight, running robots draw billed electricity, manual edits cost credits, and a run ends in bankruptcy at −₡50.
- **Signal planets.** Once antennas stand, the player can broadcast. Answering planets become persistent sites with their own seed, shape and material, joined by train routes, and the run’s funds are shared among them.
- **Residents.** One species per planet, from five clay residents, each with its own character, moods and reasons to be satisfied.
- **The Star Poacher.** A thief who digs where nobody has, or steals from the warehouse, until a Sentinel holds him for the prison cart.

![The system overview shows the home planet and the planets that answered](media/weekly/week08_system.jpg)

## How it is made

The planet is a **density field** with one sign rule (negative inside). A seeded sphere-plus-noise function builds it, edits add or subtract from it, and **chunked Marching Cubes** turns it into a mesh. Only chunks an edit touches are rebuilt, and a three-level distance-based LOD with seam snapping keeps far terrain cheap while the full-resolution field stays the source of truth.

The techniques come from the course lessons in the [guidebook](../worldbuilding-guidebook/): noise and erosion, voxels, shaders, distributions, paths, particles, and branching systems. I reused [five guidebook files](../tiny-dent/README.md#copied-engine-code-spec-section-10) and adapted the terrain code to record edits.

**Technology stack:** TypeScript, React 19, Three.js / React Three Fiber, Zustand and Vite. Generation and simulation live mainly in `world/`, `graph/` and `systems/`; state lives in `state/`; rendering lives in `render/` and `views/`. The homepage plays pre-rendered footage of the game.

## Current state

Implemented: manual terrain editing, four robot roles, Autopilot, site accounting, surface exploration as the Drifter, persistent signal planets with six surface materials, per-planet material inventories and plants, habitat preferences, derived colonies, surface pathfinding with footprints where residents walk, habitat patches, interplanetary cargo and passenger routes, resident passports and migration states, five clay residents with talk and satisfaction, the Star Poacher, stations and the warehouse, music and creature audio. Prices do not follow supply and demand yet. [Background crews](../tiny-dent/src/systems/simulation.ts) on planets with saved state share the same account.

Not implemented, and marked as such in the [roadmap](../tiny-dent/docs/roadmap.md): the end-of-run audit, planet classifications and the Silent / Heard / Erased endings (M5), cosmic ending visuals, and ending audio. Bankruptcy is the only way a run ends today.
