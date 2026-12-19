[Tiny Dent](../README.md) · [Learning journey](learning-journey.md) · [Audio credits](../tiny-dent/public/audio/CREDITS.md)

# Credits & AI disclosure

I designed Tiny Dent, decided how the robots and residents behave, and built the physical controller. I drew the [system map](media/design/system_sketch.jpg) and took the [hardware photos](media/hardware/).

## How I used AI

| Tool | What I used it for |
| --- | --- |
| ChatGPT | Talking through algorithms, comparing design options and editing my reflections. |
| Claude Code and Codex | Writing much of the game code, tests, website and documentation. I chose the rules, reviewed the results and decided what to keep. |
| [ElevenLabs Sound Effects](https://elevenlabs.io/sound-effects) | Ten sounds in the game. Three stone taps for Facet Pebble, four wool and knitting sounds for Fluff, and three chimes for Crystal Crown. |

I also tried six [AI-generated rock creature concepts](../tiny-dent/docs/design.md). I didn’t use them in the game. The design notes don’t name the tool.

[Design decisions](../tiny-dent/docs/decisions.md) · [Controller tests](../tiny-dent/docs/hardware/physical-console.md)

## What you see

The game builds the terrain from a seed. Code defines how the robots move, how plants spread and how residents react. The two videos on the [project homepage](https://worldbuilding-guidebook.web.app/) are frame-by-frame recordings of those systems.

[How I recorded them](../deployment/README.md#home-page-videos) · [Character studies](design-process.md#visual-design)

## What you hear

- **Downloaded sounds.** The shared calls, Cap Cairn’s clatter and Nut Sentinel’s springs and releases come from rubberduck and [UI SFX](https://uisfx.com), via the [2D Digital Sound Library](https://2d.digital/sounds). The 14 clips are listed as CC0.
- **Generated sounds.** I used the ElevenLabs Free plan for the ten clips above. They’re for noncommercial use with attribution. [File list and terms](../tiny-dent/public/audio/CREDITS.md#generated-sound-distribution-rights)
- **In-game sounds.** The browser synthesizes digging, robot sounds and the train whistle.
- **Music.** Nine tracks play in the game. Two more are available in the [audio credits](https://worldbuilding-guidebook.web.app/game/?audio-credits). I used Cleyton Kauffman’s *Exploration Theme* in my final review film.

<details>
<summary>All 11 tracks and sources</summary>

| Track | Artist | Use | License |
| --- | --- | --- | --- |
| [Tranquility Base](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100614) | Kevin MacLeod (incompetech.com) | Title and planet setup | CC BY 4.0 |
| [Infinite Perspective](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1500024) | Kevin MacLeod | Departure | CC BY 4.0 |
| [Calm Piano 1 (Vaporware)](https://opengameart.org/content/calm-piano-1-vaporware) | The Cynic Project | Space overview | CC0 |
| [KitFit Theme](https://opengameart.org/content/kitfit-soundtrack-cozy-soft-atmospheric-music) | Julie Damsgaard / Spring Spring (forest ambience by Ren Fuchsfein) | Rock planets | CC BY 4.0 |
| [Tetra](https://freemusicarchive.org/music/Ketsa/lofi-downtempo/tetra/) | Ketsa (Free Music Archive) | Metal planets | CC BY 4.0 |
| [Curious Critters](https://opengameart.org/content/curious-critters) | Matthew Pablo | Plastic planets | CC BY 3.0 |
| [Lazy Day](https://opengameart.org/content/lazy-day) | FoxSynergy | Fur planets | CC BY 3.0 |
| [Kalimba Relaxation Music](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1900039) | Kevin MacLeod | Ice planets | CC BY 4.0 |
| [Icy Realm (Seven and Eight)](https://opengameart.org/content/icy-realm-seven-and-eight) | The Cynic Project | Ice planets, alternate | CC0 |
| [Exploration Theme](https://opengameart.org/content/exploration-theme) | Cleyton Kauffman | Final review film · Reserve | CC0 |
| [Forget Me Not](https://opengameart.org/content/forget-me-not) | Kistol | Reserve | CC0 |

[File names, attribution and verification notes](../tiny-dent/public/audio/CREDITS.md)

</details>

## Reference images

I used these images to study shapes, colors and scale. They appear in the [design notes](design-process.md#references), outside the playable game.

| Image | Credit |
| --- | --- |
| *Astroneer* screenshots | System Era Softworks |
| *Slipways* screenshot | Beau Jarrett / Kitfox Games |
| *The Little Prince*, Starcatcher edition | Succession de Antoine de Saint-Exupéry (POMASE), licensed through LPP612 and Medialink, 2024 |
| Rock-creature sheet | Signed "KEDO" |

Rock Pikmin inspired the residents’ silhouettes. [Early sketches and final designs](design-process.md#visual-design)

## Code and type

I reused five files from my [course guidebook](../worldbuilding-guidebook/src/scene/demos/). I adapted the chunk and Marching Cubes code to track marks left on the ground. [File list](../tiny-dent/README.md#copied-engine-code-spec-section-10)

| Project | Tools | Fonts |
| --- | --- | --- |
| [Game](../tiny-dent/package.json) | React, Three.js, React Three Fiber, Zustand, GSAP, Theatre.js, mp4-muxer | Black Ops One, Outfit, Bricolage Grotesque, Audiowide, JetBrains Mono |
| [Guidebook](../worldbuilding-guidebook/package.json) | React Three Fiber, Drei, Firebase, CodeMirror, Shiki, MDX | IBM Plex Sans, Serif and Mono |

The fonts come from [Fontsource](https://fontsource.org/) under the SIL Open Font License. The guidebook also includes an optional Anthropic-powered tutor, currently disabled.
