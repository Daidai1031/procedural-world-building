# Shared Firebase Hosting

| Path | Application | Source |
| --- | --- | --- |
| / | Project home | deployment/home |
| /world-systems/ | From Seed to Habitat | deployment/home/world-systems |
| /guidebook/ | Worldbuilding Guidebook | worldbuilding-guidebook |
| /game/ | Tiny Dent | tiny-dent |
| /game/cinematic/ | Tiny Dent Cinematic Mode (D-119); `/cinematic` redirects here | tiny-dent (second Vite entry) |

The home page is HTML/CSS (`home/index.html`, `home/home-v6.css`, `home/home-v7.css`).
The independent World Systems article uses `home/world-systems/` and the `home-scene/world-systems.js` entry.
Its deterministic replay model lives in `tiny-dent/src/chapters/habitatReplay.ts`; it never starts a game session.
See `tiny-dent/docs/briefs/world-systems-implementation.md` for source tracing, model boundaries and repeatable review configurations.
The script source is in `home-scene/`; the shared build bundles it into
`home/scene/home.js` using the game's installed Three.js and Vite dependencies, and copies
the game's fonts (Audiowide, Outfit, Bricolage Grotesque) into `home/scene/fonts/`.

The field crew section renders the game's actual Drifter model with orbit controls,
animation selection, pause/play and joint markers. It initializes near the viewport
and stops drawing offscreen; reduced motion starts paused. A link opens the full rig inspector.
The README keeps the static character reference image.
The build copies `docs/media/design/drifter_rig_viewer.webp` to `/images/roledesign.webp` and
`tiny-dent/docs/boards/drifter-rig-nodes.html` to `/design/drifter-rig-nodes.html`.
It also copies `tiny-dent/docs/boards/robot-design-choices.html` (the English robot design board, linked from the field crew section) to `/design/robot-design-choices.html`.
Edit the original assets; the assembled copies are regenerated on each build.

- `planet.js`: the hero loop. It imports the game's own `PlanetWorld`, terrain material,
  atmosphere, robots, surface models and residents. Each 32-second loop (sol 0 to 1380)
  the Miner, Builder and Gardener dig mineral deposits, level pads, raise antennas and plant
  lichen, while the planet's native species peeks out of its burrows; the next loop moves to
  another seed (`SEEDS`). As in the game the planet stays still and the camera orbits.
  Loading the next planet blocks for roughly 0.2-0.4 s while the canvas is faded out.
  `?t=<seconds>` renders a fast-forwarded still and `?seed=<seed>` pins one planet, for
  screenshots; reduced motion shows a still at 70% of a loop.
- `residents.js`: exactly five resident profile cards from `src/content/residentGuide.ts`,
  using the authored clay models, material habitats, personalities and signature actions.
  One shared renderer draws the visible portraits; hover, tap or keyboard focus plays each
  signature action. Retired species and legacy native-planet profiles are excluded.
- `page.js`: fade-in of sections as they enter the viewport and the current-section marker.

`home/images/planet-still.png` is the fallback when WebGL is unavailable. `home/favicon.svg`
(also the header logo) is the game's default Facet Pebble resident, rendered once with the
game's own renderer and lights, smoothly cropped and downsized (no pixelation) onto a dark
circle; the game keeps its own shovel favicon. Each Vite application builds independently.
`build.mjs` assembles all three into the generated `deployment/public/` directory.
Guidebook uses Vite base and BrowserRouter basename `/guidebook/`; Game uses
`/game/`. Old `/lesson/:lesson` and `/lesson/:lesson/:step` links redirect to
Guidebook. Both applications link back to the project home.

## Build and preview

Requires Node.js 22.12+ and npm. From the repository root:

```powershell
npm.cmd ci --prefix worldbuilding-guidebook
npm.cmd ci --prefix tiny-dent
npm.cmd --prefix deployment run build
npm.cmd --prefix deployment run preview
```

Open http://127.0.0.1:5002/. In a second terminal run:

```powershell
npm.cmd --prefix deployment run verify:hosting
```

Checks use the actual Firebase router: entry points, nested paths, legacy lesson
redirects, game query parameters and JS/CSS asset bytes. Set HOSTING_TEST_URL
to verify another origin against the local build.

## Publish

```powershell
npm.cmd --prefix deployment run deploy
```

This rebuilds and deploys Hosting only to the existing worldbuilding-guidebook
site. It requires an authorized Firebase CLI login. Firestore and Authentication
configuration remain unchanged. Local builds use Guidebook's existing .env.local;
GitHub Actions uses the existing VITE_FIREBASE_* secrets.

- https://worldbuilding-guidebook.web.app/
- https://worldbuilding-guidebook.web.app/guidebook/
- https://worldbuilding-guidebook.web.app/game/

Use this shared command. The old guidebook-only Firebase configuration would
overwrite the combined site. GitHub workflows use entryPoint: deployment and
include the homepage automatically in subsequent builds.

## Validation

Both production builds, nine game tests, desktop/mobile visual checks and browser
navigation between all three entry points passed. Browser checks also exercised
the detector toggle and guidebook deep-link reload. Existing application bundle
size and onnxruntime-web eval warnings remain.

## Home page videos

The home page plays two pre-rendered videos instead of running 3D, so it costs a video decode and no GPU work:
`home/videos/planets.*` (the hero: the five planets of the technical breakdown, 20 s each, 800 x 800) and
`home/videos/breakdown.*` (Behind the Game: the technical breakdown, 1280 x 720, muted). Both are rendered frame by
frame, so the result does not depend on the machine's speed.

- Planets: `HOME_CAPTURE=1 node tiny-dent/node_modules/vite/bin/vite.js build --config deployment/home-scene/vite.config.mjs`
  also builds `planet-capture.js`. A page with a `.planet-stage` on a white background that loads it with `?capture` calls
  `window.__planetCapture.advance(1/24)` and screenshots the stage, 2400 times; `ffmpeg` joins the frames (H.264 MP4 and
  WebM). `home-scene/hero-planet.js` names the planet from the video's time.
- Breakdown: open `/game/cinematic/?view=breakdown&clean`, call `__breakdown.setState({ t, playing: false })` for each of
  24 frames a second up to the end of the Game Demo title, and screenshot `.pg-frame`. The four parts' start times go in
  `data-start` on the buttons in `index.html` (they are in `window.__breakdownParts`).
- Render them again whenever the planets, the breakdown or the planet list changes.
