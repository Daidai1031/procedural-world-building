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
the game's fonts (Black Ops One, Bricolage Grotesque, Audiowide, Outfit) into `home/scene/fonts/`.

The homepage links to the film, the playable game and three sections.

- **Systems** shows the four recorded chapters and links to the interactive study, algorithms and debug layers.
- **Design** shows five cover cards in one row (a sideways-scrolling row on phones) and opens five studies built by `assemble-design.mjs`. Each study page has a lead, the interactive stage, three design decisions, previous/next links and the other studies.
  The covers in `home/design/cards/` are rendered from the game's models by `render-posters.mjs` (see the comment at its top); re-run it after the models change. The first four use game models through `home-scene/board-engine.js`. The UI viewer uses gameplay captures from `docs/media/weekly`. The old prototypes stay in `tiny-dent/docs/boards` for reference.
- **Journey** compares Weeks 6 and 14 and links to the learning journal, weekly builds and guidebook.

The homepage only loads videos and stills for the previews. Edit source files rather than the generated copies under `public/`.

Each Vite application builds independently.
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
