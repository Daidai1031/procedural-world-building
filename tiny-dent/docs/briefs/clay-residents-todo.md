# Tiny Dent — Clay Residents: Events the Game Does Not Have Yet

Saved 2026-11-16 from D-096. The five clay residents ([creatures-clay.html](../boards/creatures-clay.html), [D-089 to D-096](../decisions.md)) list things that raise or lower their satisfaction. The ones the game already senses are wired; the rest need an event that does not exist. Nothing here is built. Each line says which species and which guide line it belongs to, and what it would change once built.

`content/residentMoods.ts` (`guideWiring`) holds the same list as data: every `todo` there is one item below.

## Shared by several species

| Event | Species | What it should do |
|---|---|---|
| Water near the home | Fluff (wet fur goes flat, the worst feeling), Nut Sentinel (rust) | Lowers satisfaction; the Fluff's *cold* or a flat-fur look; the Sentinel creaks as it moves |
| Ice near the home | Nut Sentinel (rust) | Same rust as water |
| Sunlight on the home (the star-facing side) | Fluff (up), Crystal Crown (direct sun is down) | Needs a day side and a night side on the planet |
| Night | Crystal Crown (up: starlight makes the crown sparkle) | Needs the world clock (D-082) to feed light |

## Facet Pebble

- **New things nearby** (a plant that has just sprouted, a robot that has just parked, watched from a distance): up.
- **Slag at the doorway**: a neighbour leaves it as a gift; up. Needs a gift event between residents.
- **A long walk to a new hole**: tired; slower to go out next time, sits at its doorway. The `tired` action exists and is not triggered.

## Nut Sentinel

- **Antennas on its beat**: up; it listens to broadcasts like a radio and the *tune* action plays. Antennas are not counted by `plantCoverAt` (by design); a separate count is needed.
- **Coil Grass as a sentry box**: up. The guide's plants weight for the Sentinel is 0, so this needs its own term.
- **Rust**: see water and ice above.
- **A leveled route**: the guide says ground the Leveler has flattened makes it happy; today only "its home still stands" is carried.

## Cap Cairn

- **Plastic chips from digging** (the Miner's scraps are treasure): up; digging makes it happy.
- **Climbing**: uneven ground to climb makes it feel taller.
- **A cap layer shaken off by vibration**: it cries, then stacks itself back up. The *sad* action exists and is triggered only by being alone.
- **The Leveler clearing the litter**: its collection is gone; down.
- **A party at 5 or more**: the company term saturates at 2 neighbours (`migration.companyFull`); the guide wants a distinction up to 5.

## Fluff

- **Too far from home**: too lazy to walk, rolls all the way back; down.
- **Company of 1 or 2 only**: more is too hot. The company term only rises with the count.
- **Shearing**: carried (a shorn home is not a valid home, SUR-08), so *cold* plays; the guide's "shorn nearby", not only at the home, is not.

## Crystal Crown

- **A robot parked too long**: the heat melts the ground and it melts into a puddle; down. Ice already melts under robots (SUR-10); the link to the Crown's mood is missing.
- **Prism Blooms nearby or shattered**: up and down. The guide's plants weight for the Crown is 0, so this needs its own term, and shattering needs a poke event on the plant.
- **Direct sunlight and night**: see above.

## Where each lands when built

- A new **term** (antennas, Prism Blooms, sunlight): add it to `siteTerms` and `ComfortWeights` in `systems/migration.ts` and `content/species.ts`, and re-check that the weights sum to 1.
- A new **feeling** (use an existing action): add a rule to `systems/moods.ts`.
- A new **event** (water, night, gifts, shaking): it first needs a system of its own, then a signal in the habitat state.
