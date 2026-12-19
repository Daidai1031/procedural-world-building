# Tiny Dent

Reshape small planets with a crew of robots. See how the residents respond.

**Dingran Dai** · Cornell Tech · DESIGN 4197/6197 · Fall 2026

[**Play DENT**](https://worldbuilding-guidebook.web.app/game/) · [Project site](https://worldbuilding-guidebook.web.app/) · [Technical breakdown](https://worldbuilding-guidebook.web.app/#behind) · [Guidebook](https://worldbuilding-guidebook.web.app/guidebook/)

[![Tiny Dent on seed 1380. The crew mines, plants and builds while the debug panel tracks terrain and residents.](docs/media/weekly/week14_planet_screen.jpg)](https://worldbuilding-guidebook.web.app/game/)

> “We’re here to put a dent in the universe.” — Steve Jobs

## Contents

| Chapter | Inside |
| --- | --- |
| [01 · Learning journey](docs/learning-journey.md) | From my first terrain experiments to a world with residents. |
| [02 · Procedural systems](docs/procedural-systems.md) | How seeds, terrain and robot decisions shape a planet. |
| [03 · Debug layers](docs/debug-layers.md) | Tracking terrain edits, frame time and resident behavior. |
| [04 · Design process](docs/design-process.md) | Robot silhouettes, clay residents, the Drifter and sound. |
| [05 · Physical controller](tiny-dent/docs/hardware/physical-console.md) | ESP32-S3 wiring, input tests and prototypes. |
| [06 · Development journal](docs/development-journal.md) | Weekly builds and screenshots from Weeks 2–14. |
| [07 · Course experiments](docs/exercise/README.md) | Ten studies in terrain, shaders, motion and growth. |
| [08 · Credits & AI disclosure](docs/credits.md) | Downloaded assets, generated sounds and AI assistance. |

[Full documentation](docs/README.md) · [Controls](tiny-dent/README.md) · [Run locally](#run-locally)

## What I learned

I started by asking how to make a planet I could dig into. Once the residents arrived, I had a different question. What if the ground I wanted to flatten was someone’s home?

One of my first attempts at recording terrain changes compared the current surface with the original. Fill a pit and its history disappears. I learned to track what happened to the ground separately from what it looks like now.

[Read my learning journey](docs/learning-journey.md) · [See the first prototype](docs/development-journal.md#week-6-the-first-prototype)

## How the world works

[![Hand-drawn system map connecting planet generation, robot work and resident responses.](docs/media/design/system_sketch.jpg)](docs/media/design/system_sketch_full.png)

| Watch | What changes |
| --- | --- |
| [Planet generation](https://worldbuilding-guidebook.web.app/game/cinematic/?view=planet) | Hold the seed fixed. Vary size, relief, shape, material and resources. |
| [Robots at work](https://worldbuilding-guidebook.web.app/game/cinematic/?view=crew) | The Miner seeks ore. The Leveler reshapes slopes. The Gardener and Rigger look for suitable ground. |
| [Residents respond](https://worldbuilding-guidebook.web.app/game/cinematic/?view=residents) | Shelter, noise, neighbors and plants influence where residents settle. |
| [Five worlds](https://worldbuilding-guidebook.web.app/game/cinematic/?view=planets) | Different crews and starting conditions produce different landscapes. |

**Try it** · [From Seed to Habitat](https://worldbuilding-guidebook.web.app/world-systems/)  
Keep seed `1380` and change Resources from `1` to `0`. Compare the mining pits and planting sites in this [illustrative replay](tiny-dent/docs/briefs/world-systems-implementation.md#reproducible-examples).

## Physical controller

A friend struggled to rotate the planet with the mouse and move with WASD. I built a controller with a joystick, rotary encoder, slider and two buttons.

[![The ESP32-S3 controller in front of a laptop running Tiny Dent.](docs/media/hardware/console_demo.jpg)](tiny-dent/docs/hardware/physical-console.md)

[Build notes](tiny-dent/docs/hardware/physical-console.md) · [Controls](tiny-dent/docs/hardware/interaction-spec.md)

## Current state

Playable in the browser. Crews on other planets with saved state can keep working in the background. Bankruptcy ends a run. The planned endings remain on the [roadmap](tiny-dent/docs/roadmap.md).

[Gameplay & systems](docs/field-guide.md) · [Source](tiny-dent/src/) · [Credits & AI disclosure](docs/credits.md)

## Run locally

<details>
<summary>Build and preview the full site</summary>

From the repository root, with Node.js 22.12+ and npm installed.

```sh
npm ci --prefix worldbuilding-guidebook
npm ci --prefix tiny-dent
npm --prefix deployment run build
npm --prefix deployment run preview
```

Open <http://127.0.0.1:5002/>. Rebuild after edits. [Deployment notes](deployment/README.md)

</details>
