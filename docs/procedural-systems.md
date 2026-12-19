[Tiny Dent](../README.md) · [Contents](README.md) · [Debug layers](debug-layers.md)

# Procedural systems

A Miner opens a pit. A Leveler changes the slope. Can the Gardener plant there now? Follow one patch of ground from the first seed to a resident’s response.

[Planet](#01-planet) · [Terrain](#02-terrain) · [Crew](#03-crew) · [Plants](#04-plants) · [Residents](#05-residents) · [Worlds](#06-worlds)

## 01 Planet

[Watch generation](https://worldbuilding-guidebook.web.app/game/cinematic/?view=planet) · [Generator](../tiny-dent/src/world/planet.ts) · [Parameters](../tiny-dent/src/config/tuning.ts)

<p>
  <img src="media/weekly/week09_materials_plastic.jpg" alt="Plastic planet in Week 9" width="49%">
  <img src="media/weekly/week09_materials_ice.jpg" alt="Ice planet in Week 9" width="49%">
</p>

*Plastic and ice studies from Week 9.*

The home planet starts with a fixed profile. A new seed changes the noise and burrows within that profile. For planets discovered by signal, I use different bytes of a seed hash for size, relief and abundance. Shape and material each get a separate weighted draw.

| Parameter | Home | Signal planets |
| --- | --- | --- |
| Radius / world width | 0.34 | 0.17–0.38 |
| Relief | 0.16 | 0–0.20 on spheres. Values below 0.04 become zero. Other shapes stay smooth. |
| Mineral multiplier | 1× | 0.4–2× |
| Resident multiplier | 1× | 0.3–2× |
| Shape | Sphere | Sphere 25%. Cube, tetrahedron, donut, apple and nail 15% each. |
| Material | Rock | Rock, metal, plastic, fur and ice 20% each. |

## 02 Terrain

I add four layers of 3D noise to the shape’s signed distance. Each finer layer has half the previous amplitude. Negative values mean solid ground. Marching Cubes draws the surface where the field crosses zero.

[![Voxel terrain experiment from the guidebook](media/weekly/week04_voxel_terrain.gif)](exercise/05-voxel-terrain.md)

*Week 4 · [Voxel experiments](exercise/05-voxel-terrain.md) · [Chunk meshing](../tiny-dent/src/world/voxels/chunks.js)*

The field holds **64³ samples**. A chunk size of 16 divides it into **4³ = 64 chunks**. A brush marks intersecting chunks and accounts for a two-sample border. A dig near a boundary can therefore update both sides. Three levels of detail change the displayed mesh while edits still use the original grid.

[Read a real frame](debug-layers.md#01-terrain) · [Inspect the terrain code](../tiny-dent/src/world/planet.ts)

## 03 Crew

[Watch the crew](https://worldbuilding-guidebook.web.app/game/cinematic/?view=crew) · [Autopilot](../tiny-dent/src/systems/autopilot.ts)

The work area limits where a robot can act. Each robot ranks the remaining options differently. Distances below use game world units.

| Robot | Local decision | Key settings |
| --- | --- | --- |
| [Miner](../tiny-dent/src/systems/miner.ts) | Pick the nearest known, uncollected mineral in range of the work area. Break ties by ID. | Scan range 2.6 · Base dig radius 0.20 |
| [Leveler](../tiny-dent/src/systems/builder.ts) | Sort eight heights around a point. Use the fifth as the local reference and rank eligible deviations. | Level above 0.06 deviation · Fill above 0.09 depth |
| [Gardener](../tiny-dent/src/systems/gardener.ts) | In planting mode, choose the lowest slope. | Maximum 0.35 rad ≈ 20° |
| [Rigger](../tiny-dent/src/systems/rigger.ts) | Place an antenna on the highest suitable site, measured from the planet center. | Maximum 0.60 rad ≈ 34° |

The Gardener and Rigger first inspect ground prepared by the Leveler. If no site qualifies, they sample the center and a spiral rotated by a seeded angle. Successive points turn by the golden angle (about 137.5°). The spiral has 30 points for planting and 40 for antennas.

```mermaid
flowchart TD
  A["Survey prepared ground"] --> B{"Any valid sites?"}
  B -->|Yes| C["Rank prepared sites"]
  B -->|No| D["Sample center and spiral"]
  D --> E{"Any valid sites?"}
  E -->|Yes| F["Rank fallback sites"]
  E -->|No| G["No site this scan"]
  C --> H["Choose the best site"]
  F --> H
```

[Survey code](../tiny-dent/src/systems/placer.ts) · [Slope and clearance](../tiny-dent/src/systems/structures.ts)

## 04 Plants

[![Plant cover after a few robot-sown plants spread](media/weekly/week09_plant_spread.jpg)](../tiny-dent/src/systems/structures.ts)

*Week 9 · The Gardener leaves gaps. Later generations fill them.*

The Gardener leaves 0.60 units between plants. Seeds can grow as close as 0.20. A plant matures after two 375-tick intervals. Every 450 ticks after maturity it tries up to six nearby sites, stopping at the first success. The seed, parent ID and age determine the search.

| Automated home-planet test | Sown | 2 min | 4 min | About 5 min |
| --- | ---: | ---: | ---: | ---: |
| Seeds `1380` and `mars` | 11–12 | 100 | 353 | 400 |

The cap is 400. In the same study, one metal donut grew no plants. Slope was a possible explanation that I hadn’t verified. [PT-007 · Recorded tests](../tiny-dent/docs/tuning.md#pt-007---2026-11-01---plant-spread-automated-not-a-playtest)

## 05 Residents

[Watch a resident respond](https://worldbuilding-guidebook.web.app/game/cinematic/?view=residents) · [Species weights](../tiny-dent/src/content/species.ts) · [Comfort and migration](../tiny-dent/src/systems/migration.ts)

<p>
  <img src="media/weekly/week12_manual.jpg" alt="Facet Pebble handbook entry" width="49%">
  <img src="media/weekly/week13_resident_talk.jpg" alt="The Drifter asks a resident about its home" width="49%">
</p>

*The handbook describes a species. A conversation explains an individual’s current conditions.*

Each term runs from 0 to 1. The game adds a personal bias to the weighted sum and clamps the result to that range. A resident without a home gets a site score of zero.

| Facet Pebble | Ground | Home | Quiet | Company | Plants |
| --- | ---: | ---: | ---: | ---: | ---: |
| Weight | 50% | 10% | 15% | 15% | 10% |

**Example.** If plant cover rises from 0 to 1 with everything else fixed, the raw score rises by 0.10. Starting at equilibrium and away from the score limits, comfort rises by 0.05 on the first check. Every 15 habitat ticks, comfort moves halfway toward the score.

For visitors, belonging also changes over time. After a 900-tick trial, the threshold for becoming established is 0.85. Later transitions also have a 300-tick cooldown. Once established, it can stay that way down to 0.50. The gap keeps a small fluctuation from repeatedly reversing the decision.

## 06 Worlds

[Compare five worlds](https://worldbuilding-guidebook.web.app/game/cinematic/?view=planets) · [Run the interactive study](https://worldbuilding-guidebook.web.app/world-systems/)

The film varies crews and starting conditions together. To isolate one variable, open **From Seed to Habitat**. Keep seed `1380`, size `0.34`, sphere and rock. Change only Resources and run again.

| Resources | Deposits | Mined pits | What follows |
| --- | ---: | ---: | --- |
| 1.0 | 14 | 4 | Recovered material pays for grading. |
| 0 | 0 | 0 | Natural planting remains possible on suitable ground. |

At Resources 1.0, inspect `surface-50`. The slope fell from **36.0° to 5.1°**, crossing the planting threshold. It became the first planted site. Across the replay, mining recovered 812 terrain samples, filling used 165 and flattening returned 117, leaving **764 samples**.

These are [recorded replay results](../tiny-dent/docs/briefs/world-systems-implementation.md#reproducible-examples). The study uses game terrain and tools, with its own survey, repair ranking, planting schedule and visit sampling. Use the [live debug overlay](debug-layers.md) to inspect a game session.

During normal play, other planets with saved state can keep running. Their crews share the same account. The visible planet advances transport once for the system. [Background runner](../tiny-dent/src/views/BackgroundRunner.tsx) · [Simulation order](../tiny-dent/src/systems/simulation.ts)

[Original design brief](../tiny-dent/docs/procedural-system.md) · [Learning journey](learning-journey.md) · [Debug layers](debug-layers.md)
