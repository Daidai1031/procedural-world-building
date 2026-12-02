# Tiny Dent — Background Music Design Guide

## 1. Sound identity

Warm, caring, quiet, immersive, and slightly whimsical. The player should feel welcomed and quietly accompanied beneath a starry sky. Music supports the world rather than demanding attention. Leave space for resident voices, material sounds, robots, and silence.

## 2. Soundtrack mapping

Paths are relative to `tiny-dent/public/audio/`. Use existing files without renaming or converting them.

| Scene / surface | Track | Asset |
|---|---|---|
| Homepage and customization | Tranquility Base | `music/menu/tranquility-base.mp3` |
| DEPART cinematic | Infinite Perspective | `music/opening/infinite-perspective.mp3` |
| Space exploration / fallback | Vaporware | `music/shared/vaporware.mp3` |
| rock | KitFit Theme | `music/planets/rock/kitfittheme.ogg` |
| metal | Tetra | `music/planets/metal/tetra.mp3` |
| plastic | Curious Critters | `music/planets/plastic/curious-critters.mp3` |
| fur | Lazy Day | `music/planets/fur/lazy-day.mp3` |
| ice | Kalimba Relaxation Music | `music/planets/ice/kalimba-relaxation.mp3` |
| ice alternative | Icy Realm | `music/planets/ice/icy-realm.mp3` |
| Reserve only | Exploration Theme | `music/reserve/exploration-theme.ogg` |
| Reserve only | Forget Me Not | `music/reserve/forget-me-not.ogg` |

Use actual `SurfaceKind` values. No water planet. Calm Theme, Quiet Village and other rejected tracks are excluded. Reserve tracks must not autoplay.

## 3. Playback and transitions

- Homepage and customization share one continuous playback instance, with a smooth loop boundary.
- DEPART triggers Infinite Perspective and follows the existing cinematic duration.
- Genuine space travel uses Vaporware; landing selects the surface soundtrack. Camera changes on the same planet, ordinary UI actions, Settings and Credits must not restart or switch music.
- Ice alternates to Icy Realm after the primary track naturally completes.
- Preload the incoming track and confirm playback readiness before fading out the outgoing track. Start incoming audio at zero gain. Fade the outgoing music to silence before fading in the incoming track. Keep the handoff brief, with no added wait between the two fades. Apply the same handoff to the menu loop. If loading fails, retain the current music where appropriate or use Vaporware.
- Use configurable defaults below. Allow natural gameplay track endings and optional quiet intervals of 15–45 seconds; do not insert silence into required cinematic transitions. Avoid forcing non-loopable tracks into abrupt loops.

| Transition | Initial duration |
|---|---:|
| Homepage → customization | No switch |
| Menu → DEPART | 2 s |
| DEPART → gameplay | 2–3 s, synchronized to cinematic |
| Space → planet / planet → planet | 4 s |
| Natural fade-out / fade-in after silence | 3 s |
| Dialogue ducking / recovery | 0.8 s / 2 s |

During a resident conversation, ease music to 78% over 0.8 seconds and restore over 2 seconds without restarting the track. Greetings and incidental sounds use the normal music level. Handle overlapping dialogue and interrupted transitions.

## 4. Loudness and mixing

- Measure each active track using FFmpeg loudnorm/ebur128 or equivalent BS.1770 measurement. Record integrated LUFS, true peak, loudness range when available, and applied gain.
- Initial target: −23 LUFS-I, approximately ±1 LU where feasible; individual normalized true peak ceiling: −2 dBTP. Prioritize headroom over matching the target when they conflict.
- Apply static per-track gain compensation at runtime; preserve original files and natural dynamics. Do not use peak-only normalization or continuous automatic gain control.
- Effective gain combines track compensation, optional artistic trim, user volume, transition envelope, dialogue ducking and master mute/volume.
- Check summed music and SFX peaks; use a transparent safety limiter only if needed. Verify perceived consistency through listening as well as measurements.
- Suggested initial controls: music 25%, creature voices 70%, material SFX 50%, UI SFX 60%. Preserve existing preferences and avoid double scaling. Provide independent music and SFX controls.
- If measurement tools are unavailable, report the limitation rather than inventing measurements.

## 5. Credits

Use `tiny-dent/public/audio/CREDITS.md` as the authoritative attribution record. Place Audio credits on the game start screen and in the Sound section of the project details (Behind the Game). The start screen opens a scrollable dialog styled consistently with DENT. The project details link to the complete credits document. Include all distributed tracks, full creator notices, source and license links, and the complete credits document link. Preserve KitFit production and forest ambience credits, The Cynic Project website credits, and other required notices. Do not add gameplay overlays. Opening Credits must not affect playback. Keep third-party licenses separate from the code license; document actual audio edits separately from runtime fades and gain changes. Do not publicly distribute assets with unresolved permissions. Reserve assets inside Vite public/ are distributed even when inactive; report this and do not move or delete files without approval.

## 6. Implementation boundaries and acceptance

Inspect current code, especially `src/audio/surfaceAudio.ts`, `src/content/surfaces.ts`, scene/dialogue/settings logic and `vite.config.ts`. Preserve procedural material sounds, train whistle and existing settings. Implement a centralized music manager with two playback channels or equivalent, lazy loading, lifecycle cleanup, interrupted-transition handling and browser gesture unlocking. Resolve assets via `import.meta.env.BASE_URL` for `/game/`; support MP3 and OGG with graceful fallback. Preserve keyboard, mouse, gamepad and hardware console interactions. Prepare dialogue hooks only; do not create creature voices or change resident AI, gameplay or cinematic visuals.

Test all scene and surface mappings, continuity, looping, rapid transitions, ducking, mute/volume persistence, missing assets, formats, Credits access and production paths. Report measured loudness and compensation per track, test results, and any manual listening checks or unresolved issues. All numerical defaults are starting points for in-game tuning, not measured results.

## 7. Implementation record

See [background-music-implementation.md](background-music-implementation.md) for the implemented mappings, runtime behavior, measured loudness table, tests, and outstanding browser/listening and attribution checks. Reproduce source measurements with `python scripts/measure-music.py`.
