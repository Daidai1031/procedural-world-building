# Tiny Dent — Background Music Implementation and Verification

Implemented 2026-11-30. Design: [background-music-design.md](background-music-design.md). Attribution: [CREDITS.md](../../public/audio/CREDITS.md).

## Playback

- `musicTracks.ts` maps the five actual SurfaceKind values. Homepage/reveal/customization share menu playback. Existing landing/welcome/overview phases use Infinite Perspective; guide/done select the planet. Only diving/arriving travel phases select Vaporware. Orbit, surface camera, map, outfit editor, Settings and Credits do not change music.
- `MusicManager` streams at most two media elements through Web Audio. It survives the planet App remount. Sources use Vite BASE_URL (`/game/`). The floating Drifter intro requests menu playback as soon as it mounts. If the browser blocks autoplay, the first pointer, click, or keyboard gesture retries playback. Browser gesture restrictions still apply to synthetic hardware/gamepad input; no control bindings were changed.
- New audio loads at zero gain and must resolve play() before outgoing audio fades. The playback request has a 20 s timeout. Superseded loads are canceled. The outgoing track fades to zero and stops before the incoming track fades in. At the handoff, playback seeks back to the incoming track?s start position. If the scene changed during fade-out, the muted track is discarded and the outgoing track recovers while the latest request loads. At most two streams are allocated, with one audible at a time.
- The first menu fade is 0.8 s. Menu playback starts at 2.9 s to skip the quiet lead-in measured below ?45 dB for 2.96 s. Menu tail/head handoff takes 3 s across both fades. Menu-to-DEPART is 2 s; leaving opening is 2.5 s; planet/travel transitions are 4 s. Natural endings fade over 3 s, then wait a random 15?45 s before a 3 s fade-in. Ice alternates primary/alternative only after natural completion. Scene changes cancel quiet intervals; cinematic transitions never intentionally wait.
- Unavailable incoming MP3/OGG retains current audio. If nothing is playing, failure tries Vaporware once. Failure of the fallback leaves silence without a retry loop; changing scene permits retry. Autoplay denial waits for a subsequent gesture.
- `useDialogueMusic` supplies reference-counted hooks: ResidentEncounter ducks to 78% in 0.8 s. The final speaker restores the score over 2 s. See `creature-audio-design.md` for the separate resident mix.
- Singleton lifecycle lives above the keyed App and cleans up listeners, sources, timers and context on root teardown. The arrival-trace entry point is wired too.

## Loudness

Measured all original files with FFmpeg 8.1.2 loudnorm (BS.1770 integrated loudness and oversampled true peak). Reproduce from tiny-dent: `python scripts/measure-music.py`. Only input_i/input_tp/input_lra are used; loudnorm processed output is discarded. Runtime does **not** use dynamic loudnorm or automatic loudness matching.

Static gain dB = min(-23 ? input LUFS, -2 ? input dBTP). Target and normalized peaks below are calculated from measured input plus static gain, not a second measured render. No artistic trim is applied.

| Track / scene | Input LUFS-I | Input dBTP | LRA (LU) | Static gain (dB) | Result LUFS-I | Result dBTP |
|---|---:|---:|---:|---:|---:|---:|
| menu | -19.71 | 0.30 | 4.30 | -3.29 | -23.00 | -2.99 |
| opening | -16.92 | -3.88 | 3.00 | -6.08 | -23.00 | -9.96 |
| space | -18.48 | -2.54 | 6.50 | -4.52 | -23.00 | -7.06 |
| rock | -20.00 | -0.76 | 9.80 | -3.00 | -23.00 | -3.76 |
| metal | -10.50 | -0.11 | 5.00 | -12.50 | -23.00 | -12.61 |
| plastic | -13.73 | 0.12 | 4.30 | -9.27 | -23.00 | -9.15 |
| fur | -18.50 | -4.54 | 1.40 | -4.50 | -23.00 | -9.04 |
| ice | -15.80 | 0.08 | 6.10 | -7.20 | -23.00 | -7.12 |
| icy | -13.92 | 0.00 | 2.60 | -9.08 | -23.00 | -9.08 |
| reserve-exploration | -25.05 | -8.08 | 7.60 | +2.05 | -23.00 | -6.03 |
| reserve-forget | -22.23 | -4.58 | 10.40 | -0.77 | -23.00 | -5.35 |

Reserve compensation is recorded for reproducibility, but reserve tracks are excluded from the playback manifest.

Effective music gain = static track gain ? fade envelope ? dialogue gain ? independent user music volume ? 0.5 headroom ? master mute. Default music volume is 25%. Explicitly saved music levels are preserved. Existing `tiny-dent:sound` mute and `tiny-dent:volume` SFX preferences are preserved, with music stored separately in `tiny-dent:music-volume`. The legacy SFX designed level remains 50%; it is not applied to music. No creature/UI audio was invented to fill unused controls.

Worst measured normalized music peak is ?2.99 dBTP. With one audible track, the normalized music peak is about ?9.01 dBTP at full music volume and ?21.05 dBTP at the default 25%. Material partials, overlapping digs and train whistle can still exceed unity when summed at maximum SFX settings. A shared Web Audio DynamicsCompressor protects that sum: threshold ?3 dB, knee 0, ratio 20:1, attack 3 ms, release 150 ms, no makeup gain. This is a safety compressor, not a guaranteed brick-wall true-peak limiter. Actual mixed device output/transient peaks and perceived transparency still need browser capture/listening; no such measurements are claimed.

## Credits and distribution

The game start screen opens a scrollable native dialog from an Audio credits text button above the designer credit in the lower right. It renders all sections directly from the authoritative CREDITS.md and links the full document using BASE_URL. The project details link to the same document from Behind the Game ? Sound. The native dialog provides Escape, focus containment and focus restoration. Credits never calls scene-selection or restart APIs.

All 11 assets, including the two inactive reserves, remain in public/audio and therefore in a Vite build. No rename, conversion, deletion or public deployment was performed. The source-code license is not substituted for the individual audio licenses. See the dated verification notes in CREDITS.md for source access limitations and the unresolved historical Matthew Pablo instructions / exact Forget Me Not variant.

## Verification and remaining checks

- `npm.cmd test`: 353 tests passed, including six new music tests. Coverage includes mappings, existing files, /game/ URLs, reserve exclusion, compensation/peak math, gesture start, continuity, readiness, superseded loads, rapid queued transitions, missing/unsupported media fallback, overlapping dialogue, mute/volume persistence, menu handoff, natural ice ending, quiet interval and disposal during load.
- `npm.cmd run build`: TypeScript and production Vite build pass. Original MP3 and OGG files decode successfully in FFmpeg. Fake browser audio objects exercise playback state; they do not establish browser codec support or subjective audio quality.
- Browser UI verification was attempted, but the computer-use browser host returned ?The browser access host is unavailable?. Thus actual Credits interaction/layout, browser MP3/OGG decode, touch/keyboard/gamepad/hardware gestures, and manual listening were not completed.
- Before release: listen across every scene at default and full levels; check menu handoff near 18:29, both ice endings, slow-network transitions, Safari/mobile gesture behavior, conversation overlap, and summed digging/whistle and music peaks. Check Credits at narrow widths and with keyboard-only navigation. Resolve attribution notes before distributing publicly.
