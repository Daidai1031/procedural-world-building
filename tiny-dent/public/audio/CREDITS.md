# DENT — Audio Credits

Third-party music used in DENT is credited below. All asset paths are relative to `tiny-dent/public/audio/`. Each work retains its own license, separate from DENT's source code license.

## Menu and Opening Music

### Tranquility Base

- Artist: Kevin MacLeod (incompetech.com)
- File: `music/menu/tranquility-base.mp3`
- Usage: Homepage and planet customization
- Source: https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100614
- License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### Infinite Perspective

- Artist: Kevin MacLeod (incompetech.com)
- File: `music/opening/infinite-perspective.mp3`
- Usage: DEPART cinematic and initial universe reveal
- Source: https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1500024
- License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Shared Exploration Music

### Calm Piano 1 (Vaporware)

- Attribution: The Cynic Project / cynicmusic.com / pixelsphere.org
- File: `music/shared/vaporware.mp3`
- Usage: Space overview and general exploration fallback
- Source: https://opengameart.org/content/calm-piano-1-vaporware
- License: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

## Planet Soundtracks

### KitFit Theme — Rock

- Collection: KitFit Soundtrack — Cozy Soft Atmospheric Music
- Produced by Julie Damsgaard / Spring Spring / Spring Enterprises
- Website: https://spring-enterprises.neocities.org
- Forest Ambiences: Ren Fuchsfein
- Original file: `snd_music_kitfittheme.ogg`
- File: `music/planets/rock/kitfittheme.ogg`
- Source: https://opengameart.org/content/kitfit-soundtrack-cozy-soft-atmospheric-music
- Selected license: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (one of the licenses offered by the creator)

### Tetra — Metal

- Artist: Ketsa
- Source platform: Free Music Archive
- File: `music/planets/metal/tetra.mp3`
- Source: https://freemusicarchive.org/music/Ketsa/lofi-downtempo/tetra/
- License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### Curious Critters — Plastic

- Artist: Matthew Pablo
- Website: https://www.matthewpablo.com/
- File: `music/planets/plastic/curious-critters.mp3`
- Source: https://opengameart.org/content/curious-critters
- License: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Additional attribution instructions: https://www.matthewpablo.com/services

### Lazy Day — Fur

- Artist: FoxSynergy
- Original file: `Lazy Day v0_9.mp3`
- File: `music/planets/fur/lazy-day.mp3`
- Source: https://opengameart.org/content/lazy-day
- License: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

### Kalimba Relaxation Music — Ice (Primary)

- Artist: Kevin MacLeod (incompetech.com)
- File: `music/planets/ice/kalimba-relaxation.mp3`
- Source: https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1900039
- License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### Icy Realm (Seven and Eight) — Ice (Alternative)

- Attribution: The Cynic Project / pixelsphere.org / cynicmusic.com
- Original file: `019_seven_and_eight_7-8_combined.mp3`
- File: `music/planets/ice/icy-realm.mp3`
- Source: https://opengameart.org/content/icy-realm-seven-and-eight
- License: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

## Reserve Music (Not Automatically Played)

### Exploration Theme

- Music by Cleyton Kauffman
- Artist website: https://soundcloud.com/cleytonkauffman
- File: `music/reserve/exploration-theme.ogg`
- Source: https://opengameart.org/content/exploration-theme
- License: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

### Forget Me Not

- Music by Kistol
- File: `music/reserve/forget-me-not.ogg`
- Original release: `forget_me_not_in_f_major.ogg` or `forget_me_not_in_f_major_looped.ogg` (exact downloaded variant not confirmed)
- Source: https://opengameart.org/content/forget-me-not
- License: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

## Modifications

Local filenames have been changed for organization. No other source-file modifications have been reported. Runtime playback may include gain adjustment, fades and looping. Document any subsequent edits, excerpts, conversions or remixes here.

Background-music implementation (2026-11-30): original MP3/OGG files remain unmodified. Playback applies measured static gain, sequential fade-out and fade-in at scene changes and menu loop boundaries, dialogue ducking, and user volume. A shared output safety compressor protects music/SFX overlap without makeup gain. Measurement and runtime details are in `docs/audio/background-music-implementation.md`; these operations are not source-file edits.

## Licensing and Verification Notes

CC BY 3.0 and CC BY 4.0 permit commercial use subject to their attribution and other license conditions. CC0 assets are credited voluntarily to acknowledge their creators. Inclusion does not imply endorsement.

The licenses and attribution notices for KitFit Theme, Tetra, Tranquility Base, Infinite Perspective, Lazy Day, Icy Realm, Exploration Theme and Forget Me Not are based on creator-page screenshots or attribution text supplied by the project owner. Vaporware, Curious Critters and Kalimba Relaxation Music retain the previously recorded source-page information; these three were not independently rechecked in this revision. Verify any additional creator-specific attribution instructions before publication.

Implementation verification, 2026-11-30: the Curious Critters OpenGameArt page still lists Matthew Pablo and CC BY 3.0 and refers to his services page. That services page now describes professional services and does not expose the historical attribution wording. The Vaporware source returned HTTP 403 to the verification tool; the Kalimba page returned a dynamic track loader without track details. Existing attribution records are retained; these unavailable details have not been independently verified. Resolve any outstanding creator-specific requirements before public release.

Both reserve OGG files are included in `public/` and therefore copied into production builds even though neither autoplays. Forget Me Not's exact downloaded variant remains unidentified. No assets were moved or deleted by this implementation, and no public release was performed.

## Creature sound effects

Local paths below are relative to `audio/sfx/creatures/`. All offsets are applied during playback.

### Shared resident calls

Creature SFX I (CC0 Sound Packs), by rubberduck. Original pack: [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx). Original filenames match the local basenames.

`shared/cute_01.ogg`, `shared/cute_02.ogg`, `shared/cute_03.ogg`, `shared/cute_04.ogg`, `shared/cute_07.ogg`, `shared/cute_10.ogg`

Source and license verified by matching local SHA-256 digests to the [2D Digital Sound Library](https://2d.digital/sounds) catalog. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

### Cap Cairn

Wood + Metal (CC0 Sound Packs), by rubberduck. Original pack: [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx). Original filenames match the local basenames.

`cairn/keys_01.ogg`, `cairn/keys_04.ogg`, `cairn/keys_05.ogg`

Source and license verified by matching local SHA-256 digests to the [2D Digital Sound Library](https://2d.digital/sounds) catalog. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

### Nut Sentinel

The spring files retain their original basenames from Everyday SFX (CC0 Sound Packs), by rubberduck. Original pack: [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx). The three release files are by [UI SFX](https://uisfx.com). Each original is named `release.ogg`. Glass maps to `release_01.ogg`, Cinematic to `release_02.ogg`, and Dreamy to `release_03.ogg`.

`sentinel/release_01.ogg`, `sentinel/release_02.ogg`, `sentinel/release_03.ogg`, `sentinel/spring_01.ogg`, `sentinel/spring_05.ogg`

Source and license verified by matching local SHA-256 digests to the [2D Digital Sound Library](https://2d.digital/sounds) catalog. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

### Facet Pebble

Stone contacts generated with ElevenLabs Sound Effects.

`facet/pebble_01.mp3`, `facet/pebble_02.wav`, `facet/pebble_03.mp3`

### Fluff

Wool and knitting sounds generated with ElevenLabs Sound Effects.

`moss/knitting_01.wav`, `moss/wool_01.wav`, `moss/wool_02.wav`, `moss/wool_03.wav`

### Crystal Crown

Crystalline resonances generated with ElevenLabs Sound Effects.

`crystal/crystalline_01.mp3`, `crystal/crystalline_02.mp3`, `crystal/crystalline_03.mp3`

### Generated sound distribution rights

The ten Pebble, Wool, Knitting and Crystalline files were generated with [ElevenLabs Sound Effects](https://elevenlabs.io/sound-effects) on the Free plan, as confirmed by the project owner. ElevenLabs describes Free-plan output as limited to non-commercial use with attribution. [ElevenLabs licensing guidance](https://elevenlabs.io/docs/overview/administration/billing)
