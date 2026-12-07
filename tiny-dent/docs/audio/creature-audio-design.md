# Tiny Dent — Creature Audio Design

## 1. Intent

Creature sounds are quiet details of a warm, caring, whimsical world. They should communicate emotion and physical character without demanding attention or competing with the ambient soundtrack. No intelligible speech, continuous chatter, loud alerts, or additional generated voices are needed.

This document supersedes previous creature-audio recommendations, including species-specific voice assignment and earlier, louder creature gain defaults. Preserve the existing background music design and procedural material/robot sounds except for the dialogue ducking refinement below.

## 2. Asset registry

Root: `tiny-dent/public/audio/sfx/creatures/`. Inspect the actual local directory before implementation. The following is the intended layout; retain existing formats and resolve any filename discrepancies explicitly rather than assuming a file exists. Resolve URLs with the existing Vite base-path helper or `import.meta.env.BASE_URL` (production base `/game/`).

### Shared nonverbal communication — confirmed mapping

All five species use the same six clips. Select by emotional or interaction context, never by species or planet material.

| Event / semantic state | File under `shared/` |
| --- | --- |
| Normal / satisfied | `cute_01.ogg` |
| Curious | `cute_02.ogg` |
| Happy | `cute_03.ogg` |
| Greeting | `cute_04.ogg` |
| Dissatisfied | `cute_07.ogg` |
| Sad | `cute_10.ogg` |

Thanks can reuse satisfied or happy according to context; do not add new assets. Do not randomize across unrelated emotional categories.

### Species-specific physical sounds

| ResidentKind | Resident | Directory | Intended files | Physical character |
| --- | --- | --- | --- | --- |
| `facet` | Facet Pebble | `facet/` | `pebble_01.mp3`, `pebble_03.mp3`, `pebble_04.wav` | Small stone contacts and short steps |
| `sentinel` | Nut Sentinel | `sentinel/` | `spring_01.ogg`, `spring_05.ogg`, `release_01.ogg`, `release_02.ogg`, `release_03.ogg` | Mechanical spring movement, patrol, release or settling |
| `cairn` | Cap Cairn | `cairn/` | `keys_01.ogg`, `keys_04.ogg`, `keys_05.ogg` | Light stacked-body clatter during hops or landing |
| `moss` | Fluff | `moss/` | `wool_01.wav`, `wool_02.wav`, `wool_04.wav`, `knitting_01.wav` | Gentle yarn movement, rolling and settling |
| `crystal` | Crystal Crown | `crystal/` | `crystalline_01.mp3`, `crystalline_02.mp3`, `crystalline_03.mp3` | Delicate crystalline resonance and movement |

The crystal filenames and shared emotional mapping are confirmed. Other names are the intended renamed layout from the asset organization discussion; verify them against disk, including the original `release (1).ogg`-style names if still present. Do not rename, convert, delete, or download assets without approval. The exact action assigned to each physical variant is provisional: audition where possible and choose based on its actual content. Select physical sounds using the resident's `species` / `ResidentKind`, not `world.surface`, because residents may migrate to other materials.

## 3. Playback rules

Use two independently mixed layers: shared communication and species-specific physical foley. They need not play together. Prefer one short clip per meaningful event; avoid turning every action into an audio cue.

| Context | Rule |
| --- | --- |
| First encounter / greeting | Play `cute_04` once when an actual greeting occurs. Optional quiet physical cue only if an associated movement occurs. |
| Resident dialogue | Play one context-appropriate shared clip when a new resident utterance begins; never on every character, frame, render, or player reply. A long utterance may have one additional short cue if necessary, with spacing. |
| Curiosity | `cute_02` on a meaningful curiosity event, if implemented. |
| Normal / satisfied | `cute_01` for a meaningful satisfied response, not a periodic idle loop. |
| Happy / thanks | `cute_03` for clear joy; `cute_01` for calm gratitude. |
| Dissatisfied / sad | `cute_07` for complaints or dissatisfaction; `cute_10` for sadness or homesickness when the context supports it. Do not conflate fear, anger and sadness automatically. |
| Daily movement | Occasional quiet species foley synchronized with actual motion/animation events. No cue on every step, roll or tick. |
| Idle / wandering | No random communication by default. Nearby resident-to-resident communication may be enabled sparsely only if a real event exists. |
| Resident handbook | Explicit user-triggered preview, if the existing guide interaction supports it. No autoplay on opening or hovering. |

Consult `src/content/residentGuide.ts`, `residentMoods.ts`, `species.ts`, `src/systems/residents.ts`, `residentEncounter.ts`, and `src/ui/ResidentEncounter.tsx` plus actual current render/animation and audio code. Some handbook behaviors are authored but not wired to runtime. Bind only to real events; do not introduce new AI, encounter behavior or animations merely to trigger sounds. Report missing hooks. Facet: small hops/steps; Sentinel: rim patrol and mechanical settling; Cairn: hops and stacked-body contacts; Fluff: rolls and yarn movement; Crystal: gliding or existing crystalline state changes. Do not simulate unsupported behaviors.

## 4. Quiet mix and spatial perspective

All numbers are initial tunable design values, not measured asset properties. Normalize individual clips first, then apply event gain, distance, camera perspective, existing user SFX volume and master mute. Avoid double volume scaling.

| Layer / event | Initial linear gain relative to normalized reference |
| --- | --- |
| Greeting | 0.25 |
| Dialogue | 0.20 |
| Emotional response | 0.20 |
| Ordinary physical foley | 0.08–0.12 |
| Distant residents | Attenuate toward zero (at most ~0.08 for distant events) |

- Ground view: smooth distance attenuation from the actual listener position, with a configurable near/far range appropriate to planet scale. Optional gentle spatial panning; avoid extreme stereo motion.
- Bird's-eye/planet overview: **keep creature audio audible at a very low level, initially 0.03–0.05 times its ground-view gain (3–5%, not an absolute volume setting).** Do not globally mute all creature audio or restart clips on camera changes. Use this multiplier for ordinary world-resident sounds, and smoothly interpolate over approximately 0.5–1 second. Explicit handbook previews use their own quiet UI gain; they are not distant world sources.
- True space travel or inactive planets: stop scheduling irrelevant world-resident sounds and clean up active voices smoothly. Do not confuse camera changes with planet transitions.
- Preserve the background score as the primary atmosphere. No ducking for ordinary foley, greeting or incidental emotion cues. During an actual resident conversation only, gently duck music to 75–80% of its normal gain, with approximately 0.8 s attack and 2 s release. This replaces the previous 40% ducking recommendation. Restore without restarting the track; preserve existing crossfades and music normalization.
- Analyze actual clips with available tools. For these very short one-shots, compare peak/true peak, active-region RMS and perceptual audition; integrated LUFS may be unreliable for sub-second clips. Store per-asset gain offsets; tame harsh keys/spring transients and preserve dynamics. Do not boost quiet clips aggressively or overwrite originals. Ensure summed audio has headroom and no clipping. Report unavailable measurements and manual listening needs; do not fabricate values.
- Use small variation only (e.g. playback rate 0.97–1.03 and gain ±5% on physical variants) where it improves naturalness; keep shared emotional identity recognizable. Avoid sharp pitch shifts, added speech, long reverb or excessive stereo effects.

## 5. Scheduling and attention budget

Centralize playback in the existing audio architecture or one dedicated creature audio manager. Use event edges, stable resident IDs, dialogue utterance IDs and animation markers where available. Avoid per-frame triggers and duplicate React effect playback.

Initial configurable limits: ordinary physical sounds per resident at least 4–8 seconds apart; incidental shared emotional cues at least 8–15 seconds apart; use randomized cooldowns and a global budget. At most two simultaneous ordinary resident sounds across both layers; active dialogue takes priority and suppresses new incidental sounds. Skip rather than queue distant or stale cues. Greeting/dialogue events should not be blocked by ambient cooldowns, but deduplicate repeated utterances. Cancel outdated playback on encounter close, planet switch or unmount with a short fade where practical. Avoid loops and busy background chatter. Respect audio unlocking, mute and saved volume settings; lazy-load/cache clips as appropriate and fail silently on missing assets while logging actionable diagnostics.

## 6. Credits and provenance

Extend `tiny-dent/public/audio/CREDITS.md` and the existing shared Credits UI without duplicating the source of truth.

- Non-AI sounds (Cute, Spring, Release, Keys): downloaded from [2D Digital Sound Library](https://2d.digital/sounds). The library is presented as CC0; record the actual original pack, creator if available, source URL and CC0 license after verifying each asset's source. Cute is shown as Creature SFX I / CC0 Sound Packs. Do not invent pack names for other files. Keep original filename-to-local filename mapping when available.
- AI-generated Pebble, Wool, Knitting and Crystalline: ElevenLabs Sound Effects. Record AI-generated provenance and verify the applicable generation-time plan and distribution rights before public distribution. Do not label these CC0 or claim commercial rights without verification.
- Preserve all prior music credits and license notices. Flag unresolved licenses before publishing; do not silently distribute unverified assets. Do not delete user files.

## 7. Implementation and acceptance

1. Inspect actual assets, existing audio manager, camera state, resident events, animation markers, dialogue and settings. Report discrepancies.
2. Add a typed asset registry with the confirmed shared emotional mapping and species-specific variant sets; use actual verified paths.
3. Integrate quiet event-based playback, spatial attenuation, camera gain transitions, cooldowns, concurrency limits, and conversation-only ducking. Preserve existing controls and background music.
4. Update Credits and documentation. Do not change unrelated gameplay, UI layout, AI, or world generation.
5. Test every shared cue, all five species, a migrated resident, repeated renders, dialogue changes/closing, dense populations, camera switching, bird's-eye audibility, rapid planet changes, mute and volume persistence, missing assets, and production URLs. Verify no loud overlapping playback or music interruption. Build/test using the repository's existing commands.
6. Report implemented triggers, unsupported behaviors, measured or estimated gain adjustments (clearly distinguished), license gaps, and remaining manual listening checks. The final listening criterion is that creatures feel alive when noticed but never demand attention throughout exploration.

## Implementation notes

The runtime uses the files present on disk, including `facet/pebble_02.wav` and `moss/wool_03.wav` in place of the proposed 04 variants. World cues originate at the rendered resident, including passengers and residents living on foreign materials. Motion onset, joining the Drifter, watching the Drifter, a changed mood, a new encounter line, and a deliberate tap on a handbook figure are the playback triggers. The game exposes no individual footfall or landing markers. Opening a handbook page is silent.

Run `python scripts/measure-creatures.py` with FFmpeg on PATH to reproduce `src/audio/creatureLevels.json`. Each file is decoded to stereo at 192 kHz for a peak estimate and measured over active 20 ms windows within 30 dB of its highest-energy window. The reference is −23 dBFS active RMS. A −6 dBFS peak ceiling, +3 dB maximum boost and extra 2 dB cut on keys and mechanical cues take precedence. Measured trims span −12.10 to +3.00 dB. The soft wool recordings retain their low level. The six-second crystal recordings use their first 1.5 seconds with a 300 ms fade. These figures guide the mix; perceived loudness and timbre still need a listening pass on speakers and headphones.

Ground attenuation runs from 0.15 to 2 world units around the Drifter. Planet overview blends to 4% over roughly 0.7 seconds. Creature cues use the existing SFX slider and shared output compressor. The handbook has its own quiet gain. The asset-by-asset provenance and the confirmed ElevenLabs Free-plan attribution are in `public/audio/CREDITS.md`.
