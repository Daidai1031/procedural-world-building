# Credits and Disclosure

This page lists everything in the repository that was **not** made from scratch by the author: downloaded or licensed assets, reference material, third-party software, and generated content, including the AI tools used to build the project. Each section says what was taken, where it is used, and where the full licence text lives.

| Section | What it covers |
| --- | --- |
| [1. Music](#1-music) | Eleven downloaded tracks, with artists and licences |
| [2. Resident sound effects](#2-resident-sound-effects) | CC0 library clips and AI-generated sounds |
| [3. Reference images](#3-reference-images) | Images used only as visual reference |
| [4. Fonts](#4-fonts) | Typefaces installed from npm |
| [5. Software libraries](#5-software-libraries) | Runtime libraries of the game and the guidebook |
| [6. Assets made for this project](#6-assets-made-for-this-project) | Original models, art and sounds |
| [7. AI assistance](#7-ai-assistance) | Where Claude and ElevenLabs were used |
| [8. Still to confirm](#8-still-to-confirm) | Gaps in this record |

## 1. Music

Full attributions, original file names, source URLs and notes on how each licence was checked are in [tiny-dent/public/audio/CREDITS.md](../tiny-dent/public/audio/CREDITS.md). The game also shows them on screen at `/game/?audio-credits`. Files live under `tiny-dent/public/audio/music/`.

| Track | Artist | Used for | Licence |
| --- | --- | --- | --- |
| Tranquility Base | Kevin MacLeod (incompetech.com) | Title and planet setup | CC BY 4.0 |
| Infinite Perspective | Kevin MacLeod | Departure | CC BY 4.0 |
| Kalimba Relaxation Music | Kevin MacLeod | Ice planets | CC BY 4.0 |
| Calm Piano 1 (Vaporware) | The Cynic Project | Space overview | CC0 |
| Icy Realm (Seven and Eight) | The Cynic Project | Ice planets, alternate | CC0 |
| KitFit Theme | Julie Damsgaard / Spring Spring (forest ambience by Ren Fuchsfein) | Rock planets | see CREDITS.md |
| Tetra | Ketsa (Free Music Archive) | Metal planets | CC BY 4.0 |
| Curious Critters | Matthew Pablo | Plastic planets | CC BY 3.0 |
| Lazy Day | FoxSynergy | Fur planets | CC BY 3.0 |
| Exploration Theme | Cleyton Kauffman | Reserve, not played | CC0 |
| Forget Me Not | Kistol | Reserve, not played | CC0 |

The two reserve tracks are shipped in the build but never autoplay.

## 2. Resident sound effects

Files live under `tiny-dent/public/audio/sfx/creatures/`.

- **Shared resident calls, Cap Cairn and Nut Sentinel sounds.** From the [2D Digital Sound Library](https://2d.digital/sounds), CC0. The source was confirmed by matching local SHA-256 digests to the library's catalogue.
- **Facet Pebble stone contacts, Fluff wool and knitting, Crystal Crown chimes.** Ten files **generated with ElevenLabs Sound Effects** on the Free plan. The distribution-rights note, including what the free plan allows, is in the audio CREDITS file.
- **Digging sounds.** Synthesized live in the browser, one voice per material. Nothing downloaded.

## 3. Reference images

Used for visual study only, in the root [README](../README.md#references) and in `docs/media/reference/`. None is part of the game.

| Image | Owner |
| --- | --- |
| *Astroneer* screenshots | System Era Softworks |
| *Slipways* screenshot | Beau Jarrett / Kitfox Games |
| *The Little Prince*, Starcatcher edition | Succession de Antoine de Saint-Exupéry (POMASE), licensed through LPP612 and Medialink, 2024 |
| Rock-creature sheet | Signed "KEDO" |

The *Pikmin*-style rock creatures that inspired the residents are cited in the [design document](../tiny-dent/docs/design.md); the resident bodies themselves are original.

## 4. Fonts

All installed from npm through [Fontsource](https://fontsource.org/) and served from the site's own files. They are open-source families published under the SIL Open Font License.

| Font | Used in |
| --- | --- |
| Bricolage Grotesque, Outfit, JetBrains Mono, Audiowide, Black Ops One | Game (`tiny-dent/package.json`) |
| IBM Plex Sans, IBM Plex Serif, IBM Plex Mono | Guidebook (`worldbuilding-guidebook/package.json`) |

## 5. Software libraries

Versions are those in each `package.json`.

| Library | Role | Used in |
| --- | --- | --- |
| three, @react-three/fiber | 3D rendering | Game, guidebook |
| @react-three/drei | R3F helpers | Guidebook |
| React 19 | Interface | Game, guidebook |
| Zustand | State | Game |
| GSAP | Cinematic timing | Game (cinematic mode) |
| @theatre/core, @theatre/studio | Camera and shot sequencing | Game (cinematic mode, studio in dev only) |
| mp4-muxer | Exporting recorded shots | Game (cinematic mode) |
| Vite, TypeScript | Build and language | Game, guidebook |
| Firebase | Hosting, accounts, saved settings | Guidebook, deployment |
| CodeMirror, Shiki, acorn | Code editor and highlighting in lessons | Guidebook |
| MDX, remark | Lesson text | Guidebook |
| MiniSearch, @xenova/transformers, @anthropic-ai/sdk, Upstash | Search and the lesson tutor, currently switched off | Guidebook |

The game does not share code with the guidebook. The techniques were learned there and re-implemented in the game.

## 6. Assets made for this project

- **The Quiet Drifter.** Original character, built from an original turnaround sheet and rigged at its joints. Source in `tiny-dent/docs/drifter/`; the rig viewer is `tiny-dent/docs/boards/drifter-rig-nodes.html`.
- **Planets, plants, robots and the five clay residents.** Generated or modelled in code from seeds and parameters; no imported meshes.
- **Hand-drawn system sketch.** `docs/media/design/system_sketch.jpg`.
- **Interface art, icons and the paper-and-stamp style.** Drawn in code and CSS.
- **Hardware photographs.** `docs/media/hardware/`, taken by the author.
- **Screenshots and recordings in `docs/media/`.** Captured from the running game and guidebook.

## 7. AI assistance

- **Claude (Anthropic), through Claude Code.** Used throughout the project as a coding and documentation assistant, including drafting and editing source code, tests and Markdown, and checking claims against the code. The author set the design direction and accepted or rejected the results; the decision log ([decisions.md](../tiny-dent/docs/decisions.md)) records those choices.
- **ElevenLabs Sound Effects.** Ten creature sounds, listed in section 2.
- **Concept explorations.** `design.md` mentions six generated rock-creature studies that were explored and not selected for the game.
- **The guidebook's lesson tutor** calls the Anthropic API. It is hidden and switched off until all lessons are written.

## 8. Still to confirm

- The exact origin of the images and videos in `deployment/home/` (for example `planet-still.png`, `voxel-planet.png`, `breakdown.mp4`, `planets.mp4`). They appear to be captures of the game, which would make them original; this should be stated here once checked.
- The tool used for the six unselected rock-creature studies mentioned in section 7.
- The licence of the KitFit Theme track. The audio CREDITS file records its artists but this page does not repeat a licence for it.
