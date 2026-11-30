# Tiny Dent — The Star Poacher and the prison cart

| | |
| --- | --- |
| **Status** | Written 2026-11-18 before any code. Decision: [D-113](decisions.md#d-113--the-star-poacher-and-the-prison-cart). Requirements: spec §4.33 (POA). Roadmap: P13. **Built the same day, phases 1–3 and the card, with placeholder shapes; automated tests pass; not yet seen in the game window.** Code: `systems/poacherLedger.ts`, `systems/poacher.ts`, `views/PoacherView.tsx`, `tests/poacher.test.ts`; starting numbers in `config/tuning.ts` (`poacher`). |
| **Testing it** | Steps to see him in the game window, and the debug handles: [poacher-debug.md](poacher-debug.md). |
| **Answers the question** | *What is the smallest version of a recurring thief who digs real ground, is caught by a patrolling metal creature or by the player, and is carried off by a cart, with a record that survives travel?* |

Three labels are used throughout. They are not interchangeable.

- **Decided:** the author has settled it. Build it as written.
- **Proposed:** a suggestion to confirm. Do not build it as if it were a rule; the first version may implement it behind a tuning value.
- **Confirmed 2026-11-18 (moved out of Proposed):** Q1, Q2, Q8 and Q12 below. They are now Decided and are listed in §1a.
- **Open:** undecided. The first version must not guess; it either leaves it out or uses the plain default named beside it.

## 1. Decided

**The character**

- The Star Poacher (working name) is interested only in resources on a planet that neither the player nor a robot has dug yet.
- He can appear on any planet. No material, terrain or planet type is required. That does not mean every planet has him.
- He looks for an undug resource site, goes there and digs, and **leaves real digging marks**.
- His digging goes through the existing resource and terrain systems. An animation that does not change world state is not acceptable.
- The tone stays Tiny Dent's: odd, a little funny.

**Two ways he is caught**

1. **Spotted on patrol.** He meets a patrolling metal creature on his way. The creature recognises him and calls a prison cart. The cart drives to the spot, takes him away, and the creature goes back to patrolling.
2. **Caught by the player.** The player meets him on a planet and catches him with an action in the existing interaction style, with a clear prompt. *Changed 2026-11-29: the action calls a Nut Sentinel, which comes and holds him (§1a).*

**His record**

The player can view the character's record. It must answer:

- where he came from;
- which planets he has been to;
- what he took on each planet, and how much;
- what he is carrying now.

The record must come from real game events and keep growing as he moves between planets. It is never regenerated at random each time he appears. **Cumulative history and currently carried goods are two separate things.**

**Engineering requirements**

- A stable unique id, so his record survives across planets.
- Reuse pathfinding, resource detection, digging, interaction and saving.
- One target must never send two carts or be caught twice, whoever finds him first or however many find him.
- A site the cart cannot reach directly needs a defined handling.
- First version proves one line only: **appears → finds a resource → digs and records it → is spotted by a patrol or caught by the player → the cart takes him.**

## 1a. Confirmed 2026-11-18

The author confirmed four items that §2 had only proposed. They are rules now.

- **Player catch calls the cart (was Q1).** A player catch uses the same cart routine as a patrol catch.
- **The player calls a Sentinel (2026-11-29).** The card's action is *Call a Sentinel*. The nearest Nut Sentinel that can walk to him comes, holds him for the cart, and walks home. Where none lives or none can get there, the cart brings one: it rides out, steps down to hold him while he is loaded, and rides back. The Drifter never catches him by hand.
- **Caught at it (Q14, 2026-11-29).** A Sentinel recognises him only once he has started digging on this stay.
- **The warehouse (D-114, 2026-11-29).** With undug ground left he goes for it (fewer eyes in the field); with none, he steals from the planet's warehouse, ore first, then material, waiting while a robot is near it. This replaces "only what nobody has dug" on a worked planet. His look and the rover are now the page's (`render/models/poacher.ts`).
- **Scenes are framed (2026-11-29).** Landing beside him, a called Sentinel coming and holding him, and the cart loading him are shot by a camera that keeps him, the Sentinel, the cart and the Drifter in view and none hidden (`views/stageFraming.ts`); the Drifter shrinks and turns to watch; walking hands the camera back. A called Sentinel that reaches him with no Drifter near holds him where he stands until the Drifter comes, as a patrol does.
- **One poacher per saved world (was Q2).** His id is fixed as `poacher-0`, created the first time he appears.
- **"Patrolling" in v1 (was Q12).** A Nut Sentinel's existing standing and wandering on the surface, plus a sight check, stands in for a real patrol route. A planet with no Sentinel has no patrol catch; only the player can catch him there. A real beat stays a later feature.
- **Goods after a catch (was Q8).** What he took on this planet during this stay goes back to this planet. Goods taken on other planets are confiscated and stay on his record as such.

- **Where he goes once caught (was Q7, confirmed later the same day).** The cart takes him to outer space. After a while in space he appears again on the planet that, across the whole world, has the most undug resources. "Most" counts clusters not yet in `collectedIds` on every planet the game knows; a tie goes to the smaller seed. If no planet has any, he stays in space and the game looks again later. How long he stays in space is a proposed number, not decided.

- **The capture is a scene for the Drifter (confirmed 2026-11-18).** If the Drifter is not on that planet's surface near him, the catch does not run in the background. A Sentinel that recognises him holds him where he stands, the planet board announces it ("a Nut Sentinel has caught the Star Poacher on X. Land there to watch him taken away"), and the orbit marker reads "Caught · land to watch". When the Drifter is on the surface within the witness distance, the cart comes and the whole scene plays. If he leaves mid-scene, the scene pauses where it is and resumes when he returns. Stealing and sailing away, before any catch, still go on in the background.
- **The side rail (confirmed 2026-11-18).** The world map is a small live map that is always showing; pressing it opens the large map in the middle of the screen, and "Shrink" closes it back. System overview, Return to orbit and Planet handbook are icon-only buttons.

## 2. Proposed (to confirm)

Each row gives a recommendation. None is a rule yet. Rows Q1, Q2, Q7, Q8 and Q12 were confirmed on 2026-11-18 (§1a); they stay here with their reasons.

| # | Question | Recommendation | Why |
| --- | --- | --- | --- |
| Q1 | **Confirmed.** Player catch also calls the cart? | **Yes, the same cart routine.** | One removal path, one set of tests, and the de-duplication in §6 covers both. This is the item the author asked to have marked for confirmation. |
| Q2 | **Confirmed.** How many poachers? | **Exactly one per saved world**, id `poacher-0`, created the first time he appears. | "A stable unique id" and "a record that accumulates" are easiest to verify with one. More are a later row, not a rewrite. |
| Q3 | Appearance chance | A seeded roll once per world day while he is free, at most one on all planets, never on an ocean planet. Start near 1 in 6 per day. | Rare enough to be an event. A seeded roll on the world clock makes it reproducible in tests. |
| Q4 | How he moves between planets | **His own small craft, on the world clock.** He is not a train passenger and needs no open route. | Routes are being redesigned (D-112); a thief who needs a purchased route would depend on that. |
| Q5 | Digging speed | A quarter of the Miner's dig step, no hover; he stands beside the hole, not in it. | He is a person with a spade next to a robot. Tune by playing. |
| Q6 | When he leaves by himself | After carrying a fixed load, after finding no undug site, or after a stay limit. | A stay must end for the "planets visited" list to grow. |
| Q7 | **Confirmed (see §1a).** Where he goes once caught | **Outer space, then the planet with the most undug resources.** He returns with empty hands. `arrests` goes up by one. The time in space is still a proposed number. | Ends the scene cleanly and keeps the character; no permanent removal and no jail simulation. |
| Q8 | **Confirmed.** Are the goods returned? | **What he took on this planet during this stay goes back to this planet.** Goods from other planets are confiscated and stay on his record as such. | Easy to explain and to check. Tracing goods to their old planet is a larger system. |
| Q9 | When can the record be read? | **Click him whenever he is on the screen you are on**, on the same card the game already opens for residents and plants. A caught poacher keeps a line in the planet's pit cards ("Dug by Poacher 1"). | The click-to-open card already exists. A standalone list panel is a later addition. |
| Q10 | "Where from" | The record's first line reads as real: first seen on planet X at time T, "arrived from beyond the charted system". After that, the previous planet in his visits. | No invented backstory that no event supports. |
| Q11 | What counts as "metal creature" | **The Nut Sentinel**, the resident whose home surface is metal. Any Sentinel on the planet patrols, wherever it lives. | It is the one species the lore already calls a patroller (its "beat"). |
| Q12 | **Confirmed.** What counts as "patrolling" in v1 | The Sentinel's existing standing and wandering on the surface, plus a sight check. A planet with no Sentinel has no patrol; only the player can catch him there. | The simulation has no beat today (see §4). A real route is a separate feature. |
| Q14 | **Confirmed 2026-11-29.** When can a Sentinel recognise him? (raised in PT-008) | **Only once he has started digging on this stay**, so he is caught red-handed and his record has something in it. | With the wider sight measured in PT-008, 4 of 9 patrol catches came about 44 ticks after he landed, before he took anything. Built 2026-11-29. |
| Q13 | Which planets | All land planets. A planet with an ocean over its ground is skipped. | The ground graph and digging assume land. |

## 3. Open (not decided; v1 does not guess)

- Final numbers: appearance chance, dig speed, carry limit, recognition range and delay, cart speed. Q3 and Q5 are starting points only.
- Whether the cart's depot becomes a station when D-112's arrival place is designed. v1 uses the existing seeded depot spot.
- His name, his look, what he says, and the cart's look. See §9.
- Whether he can be seen on the System overview, and whether the player is told when he arrives. v1 shows nothing there.
- Whether a Sentinel can be fooled, bribed or stand its ground against him. Not in v1; see §10.
- A real patrol route for the Sentinel (the "beat" in the clay guide). It is on [clay-residents-todo.md](clay-residents-todo.md) and is not part of this brief.
- Whether goods taken from a given planet can be traced back to it after he has left it (Q8's confiscated part).

## 4. What the game has today (read 2026-11-18)

Paths are relative to `tiny-dent/`.

| Need | Existing code | Fit |
| --- | --- | --- |
| Where the ore is | `world/resourceClusters.ts` (`generateResourceClusters`, ids `mineral-N`, positions in the ground), `RunState.resourceClusters` and `collectedIds` | Reuse as is. A site is **undug** when its id is not in `collectedIds` and no `Pit` lies near it. |
| Ore is taken when exposed | `tools/collector.ts` `collectExposedResources` | **Gap:** it also adds to `economy.mineralStock` and sells. A thief must mark the id as taken without crediting the planet. Split it into "mark taken" and "credit planet". |
| Real digging | `world.edit('dig', …)` as the Miner uses it in `systems/miner.ts` (`stepRobot`), followed by `notifyGroundChanged` (`systems/workSites.ts`), `recordDisturbance`, `recordDig` and `crackBurrows` | Reuse. The thief's dig must call the same chain so the mesh, residents, pit history and nav graph all see it. |
| Digging leaves a record | `systems/history.ts` `recordDig(store, centre, radius, by)`, `Pit.dugBy`, `actorName` | Reuse. With the actor id `poacher-0`, the pit card already reads "Poacher 1". |
| Material from digging | `systems/inventory.ts` (`unitsFor`, `nativeMaterial`, `deposit`) | The Miner deposits into the planet. The thief adds the same number to **his own** carried goods and deposits nothing. |
| Pathfinding on the ground | `graph/surfaceGraph.ts` (`buildNav`, `nearestNode`, `findPath`), `systems/traffic.ts` (`navGraph`, `edgeCost`, `roadRoute`, `serviceNodes`), `Trip` with re-routing in `stepTraffic` | Reuse for the cart and for the thief's reachability check. A trip that crosses an edge wears it (heat), which is a good side effect for a cart. |
| A seeded depot spot | `systems/trainArrival.ts` `spaceportSpot(world, seed)` | Pure and seeded; works whether or not a spaceport is built. The cart starts here. |
| Walking on the ground | `systems/exploration.ts` `walkingStep`, `groundRadius`; residents' `path` | Reuse for the last metres to the site and for walking to the cart. |
| Who is a Sentinel and where | `RunState.residents` (`species === 'sentinel'`, `state`, `position`), `content/species.ts`, `systems/residents.ts` | Reuse. Check distance and sight to the thief each habitat tick. |
| Interaction | `systems/fieldVisit.ts` `inspectVisit` → `FieldCard`, `ui/FieldCardPanel.tsx`, `App.tsx` `inspectSurface`; `FieldTarget` kinds are `resident`, `plant`, `antenna` | Extend: a `poacher` target kind. The card's `facts` and `history` lines already carry a record; a catch action is a new button on it. |
| A body to draw | `render/models/drifter.ts` (clips `walk`, `idle`, `kneel`, `look`, `sit`) | Re-tint the Drifter rig; `kneel` is already "hand to the soil". New model work only for the cart. |
| Saving | `systems/saveGame.ts` (`SaveFile`, `pack`, `unpack`), `state/planets.ts` (`PlanetRegistry`, `logistics` kept beside the planets) | Reuse the pattern: the ledger lives beside the planets like `logistics`; the body lives in the planet's `RunState`. |
| Ticking | `systems/simulation.ts` `stepSimulation` (also run for background planets), `views/ResidentsView.tsx` `ResidentRunner` | **Gotcha:** Manual mode does not call `stepSimulation`; `ResidentRunner` steps residents, migration, traffic, water and logistics itself. The poacher step must be wired into **both**, or he stops moving in Manual mode. |
| World clock | `systems/history.ts` `worldTick`, `advanceClock`, `formatClock` | Stamp every record line with it, like the passport (D-100). |

**Things the code does not have**

- **No patrol.** The Sentinel's "beat" appears only in the lore (`content/residentGuide.ts`) and the clay model's `patrol` action. `systems/residents.ts` has no route for it, and `clay-residents-todo.md` lists the beat as unbuilt. v1 therefore reads "patrolling" as in Q12.
- **No catch action.** A click on a creature opens a card and does nothing else.
- **No prison cart** and no ground vehicle. The only vehicles are trains in orbit and the arrival train at the spaceport.
- **No character that lives outside one planet.** A `Resident` is a creature of a planet's `RunState`; it travels only inside a `Shipment`. The poacher is not a `Resident` and must not be added to `residents` (that list drives homes, burrows, comfort and the diaspora).

## 5. Minimal model

Two records, kept apart on purpose.

**The ledger (about the person; beside the planets; saved).** Same place as `logistics`.

```ts
type Loot = 'ore' | MaterialId            // 'ore' is a mineral cluster; MaterialId is dug ground
interface PoacherVisit {
  planet: string                          // seed
  arrivedAt: number                       // world tick
  leftAt: number | null
  how: 'sailed' | 'caught-by-patrol' | 'caught-by-player' | 'slipped-away' | null
  taken: Partial<Record<Loot, number>>    // what he took on this stay
}
interface PoacherLedger {
  id: 'poacher-0'                         // stable, never changes
  firstSeen: { planet: string; at: number } | null
  place: { kind: 'planet'; seed: string } | { kind: 'sailing'; to: string; arriveAt: number } | { kind: 'away'; until: number } | { kind: 'unborn' }
  carried: Partial<Record<Loot, number>>  // right now
  visits: PoacherVisit[]                  // oldest first
  arrests: number
}
```

- **History is derived.** "Took 7 ore and 12 soil on planet X" is the sum of that visit's `taken`; the grand total is the sum over `visits`. There is no second counter to drift.
- **Carried is separate.** It goes up on each theft, is cleared on a return (Q8) and on confiscation, and is read as "currently carrying".
- Every line is written by the event that caused it (arrive, take, leave, caught). Nothing is filled in when the record is opened.

**The body (about being on a planet; in that planet's `RunState`; saved with it).**

```ts
interface PoacherBody {
  id: 'poacher-0'
  position: Vec3
  phase: 'landing' | 'seeking' | 'walking' | 'digging' | 'leaving' | 'seized'
  targetId: string | null                 // a resource cluster id
  path: Vec3[]
  phaseTicks: number
  seizedBy: 'patrol' | 'player' | null    // set once; see §6
}
```

A planet holds zero or one body. `RunState.poachers: PoacherBody[]` and `RunState.carts: PrisonCart[]` default to `[]`, so older saves load.

**The loop on a planet** (each habitat tick):

1. **Land.** He arrives at the seeded depot spot (`spaceportSpot`). Ledger: new visit, `place` becomes this planet.
2. **Seek.** Choose the nearest **undug and reachable** site: its cluster id is not in `collectedIds`, no `Pit` is within the pit merge distance, and `findPath` reaches a node near it. If none, go to leave.
3. **Walk**, then **dig** toward the cluster with the same carve step the Miner uses, slower (Q5). Each carve calls the chain in §4 with the actor id `poacher-0`.
4. **Take.** When the cluster is exposed, mark its id in `collectedIds` **without** crediting the planet, add one `ore` to `carried` and to this visit's `taken`. The dug soil adds `unitsFor(removedSamples)` of the planet's native material to his goods in the same way.
5. **Repeat or leave** (Q6). Leaving walks back to the depot and sails to the next planet picked from the registry list by a seeded roll. The ledger gains `leftAt` and `how: 'sailed'`.

If a Miner takes the same cluster first, he sees the id in `collectedIds` and picks another, the same way a Miner already handles a target that vanished (AUT-07).

**The cart.** A small ground vehicle that starts at the depot, drives the ground graph to the nearest reachable node by the thief, loads him (a short pause), drives back and leaves. Prefer to extend the existing `Trip` so it gets re-routing and road wear for free; fall back to its own list if a trip cannot carry a payload.

## 6. One target, one cart

`seizedBy` is the single gate.

- `seize(store, poacherId, by)` returns `false` and changes nothing if the body is already `seized` or a cart already holds that id. Otherwise it sets `seizedBy`, phase `seized`, creates one cart, and returns `true`.
- The thief stops where he is the moment `seized` is set. A second Sentinel or the player acting in the same tick or later gets `false`.
- A cart is tied to a `poacherId`; at most one cart exists per id.
- If the poacher leaves the planet in the same tick he was seized, the seize wins and the cart still comes. He cannot be both sailed and caught.
- Both routes (patrol and player) call `seize`. Only the `by` value and the ledger's `how` differ (Q1).

## 7. When the cart cannot reach him

Checked in this order; stop at the first that applies.

1. **Prevent.** The thief only picks sites that have a path to the ground graph (§5, step 2). Most cases never arise.
2. **Meet halfway.** If no path reaches his node, try the nearest nodes by distance within a meeting radius. The cart drives to the nearest reachable one; the **captor walks him there** (the patroller goes with him; with the player, he follows the Drifter). Walking uses `walkingStep`, so a pit too deep to climb still blocks.
3. **Re-route.** If an edge on the cart's way is dug away or filled in meanwhile, the existing re-route in `stepTraffic` finds another path.
4. **Give up cleanly.** If nothing is reachable, or the walk or the drive passes a patience limit, he **slips away**: `how: 'slipped-away'`, no cart, he sails off with what he carries. The planet has lost the ore and the player has seen a funny near miss; nothing is left stuck.

A cart never teleports. A thief is never left standing seized for ever.

## 7a. What the player sees

- On a planet: a figure kneeling at an unworked deposit, a fresh pit with a record, and, if a Sentinel passes, a short reaction (the Sentinel's existing `angry` action is the closest; there is no alert clip) before the cart appears.
- Clicking him opens the same card used for residents. Kicker: "Visitor · Poacher". The facts say what he is carrying; the history lines list his visits in order. When the Drifter is near enough, the card also shows the catch action. A hint line says what to press, in the style of `ui/LandHint.tsx` (this is the existing place for "do this to do that").
- After catching, the cart arrives, he is loaded, and the card's last line reads "taken away" with the world time.

## 8. Phases

Each phase ends with its tests and `npm run build` green before the next starts (repo rule for code changes). Run the app's own tests, not the guidebook's.

**Phase 1: identity and record (no world effect).** Types, the ledger store beside the planets, the appearance roll, visit lines, carried versus taken, tolerant save/load.
*Playable when:* a script can make him appear, move through three planets, and the record reads true. Tests: POA-T1, T2.

**Phase 2: stealing on one planet.** The body, site choice (undug and reachable), walking, digging with the real chain, the collector split, leaving. Wire into `stepSimulation` **and** `ResidentRunner`. Re-tinted Drifter with `kneel`. Pit cards read "Poacher 1".
*Playable when:* he appears, digs a visible pit, the planet's ore count drops, his record shows what he took, and he sails away. Tests: POA-T3, T4.

**Phase 3: seizure and the cart.** `seize` and its gate, the Sentinel sight check, the player's catch on the card, the cart, the unreachable handling of §7, goods returned (Q8), `arrests`, going away and returning.
*Playable when:* both catches work, and two Sentinels plus the player together cause one cart. Tests: POA-T5–T8.

**Phase 4: reading and finish.** The record card with per-planet totals, copy, sound, cart model, and a playtest log entry in [tuning.md](tuning.md) that separates a plan from what was seen.

## 9. Copy and look (draft only)

The tone line: a person who is entirely sure the planet will not mind. Draft lines go in [content.md](content.md) once Phase 4 starts, marked as drafts. Nothing in this brief is installed text.

## 10. Left out on purpose

Fines, bounties, reputation, a crime or law system, fights, a chase, hiding, bribery, more than one poacher, stealing from creatures or plants, taking built things, selling stolen goods, a station for the cart, and any use of interplanetary trains.

## 11. Files a build will touch (for estimating)

`systems/poacher.ts` (new), `systems/poacherLedger.ts` (new), `state/runState.ts` (two new arrays), `state/planets.ts` and `systems/saveGame.ts` (ledger beside `logistics`), `tools/collector.ts` (the split), `systems/simulation.ts` and `views/ResidentsView.tsx` (both tick paths), `systems/fieldVisit.ts` and `ui/FieldCardPanel.tsx` (target kind, catch action), `systems/traffic.ts` (cart as trip), `render/models/drifter.ts` or a new small model, `views/` (draw body and cart), `config/tuning.ts` (proposed numbers, marked), new `tests/poacher*.test.ts`.
