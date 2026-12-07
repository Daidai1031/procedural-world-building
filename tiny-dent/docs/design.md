# Tiny Dent — Design

> “We’re here to put a dent in the universe.”

| | |
| --- | --- |
| **Status** | Concept v0.7 — multi-planet procedural sandbox (D-034) |
| **Last updated** | 2026-11-30 |
| **Answers the question** | *What is this game, why does it exist, and how should it feel?* |
| **Not in this file** | Exact rules, numbers, data formats → [`spec.md`](spec.md). Tunable values → [`tuning.md`](tuning.md). Player-facing text → [`content.md`](content.md). |

> **How this file changes.** Edit it when the *vision* changes, not when a number changes. Any change to a pillar, the ending structure, or the tone gets a dated entry in [`decisions.md`](decisions.md) first. Anything marked **(open)** is a question the design has not settled yet.

---

## 1. Pitch

*Tiny Dent* is a browser-based procedural sandbox where players freely reshape different planets, using manual tools and autonomous robots.

**Planet starting conditions → player choices and robot work → environmental change → resident responses → different planetary outcomes.**

A seed establishes a planet's initial terrain, resources and, in the planned system, its size and residents. The player decides where and how to intervene. Robots repeat rule-based work; changes to terrain and disturbance affect habitats; residents respond by hiding, gathering or moving. The resulting planet records these choices.

Players may pursue resources, ecological flourishing, unusual planetary forms, or combinations of these. Resident departure is feedback, not an automatic failure condition. Free choice still has consistent, visible consequences.

**Implemented foundation:** editable terrain, three robot roles, operating feedback, surface exploration, an atlas and broadcast-triggered travel. **Next target:** one resident species responding to habitat change. Persistent revisitable planets and the live 3D system overview are planned. Documentation does not implement them.

| | |
| --- | --- |
| Platform | Desktop web browser |
| Player role | The operator, shaping worlds and directing a robot crew (D-062) |
| Main view | Orbital observation, manual intervention and task assignment |
| Next playable goal | Observe a cave resident react to work and choose a new home |
| First planet / setting | Ares-9, 21 October 2079 |
| Subtitle | We’re here to put a dent in the universe. |

The subtitle is the Steve Jobs line selected by the user. Company satire, buried history and cosmic contact remain a narrative layer; they do not require a single prescribed sandbox outcome.

---

## 2. Design pillars

Each pillar is a test. If a feature does not serve at least one, it does not belong in the game.

### 2.0 Rules keep the world moving
One instruction starts an ongoing process. Robots choose their next action from discovered targets and current terrain rather than replaying a scripted animation. The player directs and adjusts; the simulation performs the individual edits. Keep controls small and behavior understandable.

### 2.1 The planet remembers everything
Deformation is never just a visual effect. Every decision stays on the planet as geometry: tunnels, hollowed-out mines, terraces, exposed underground ecosystems, antennas, monuments, voids, broken fragments. The final result is the physical sum of what the player did, not a score invented by the system.

Where a planet heals, memory moves from geometry to surface (D-061): jelly springs back and fur grows over a pit, but the color of the scar stays.

### 2.2 Freedom with legible consequences

A player may mine, cultivate, reshape, pause or explore. The same world rules apply regardless of intent. Excavation can remove a home and create a new cavity; work can make a suitable home temporarily too noisy. Habitat quality is species-specific, not equivalent to flatness or money.

Residents “vote with their feet.” Their hiding, return and migration make environmental consequences visible. Do not label all extraction bad or all planting good, and do not treat every resident departure as failure.

### 2.2a Different beginnings, different outcomes

Planet size, terrain and resource abundance should vary independently within feasible limits. Shared rules interact with different starting conditions and choices. Preserve outcomes so players can revisit and compare them; a different seed alone is not yet a persistent multi-planet system.

### 2.2b A material is a personality
A planet's material changes how it plays, not only how it looks (D-060). Metal is loud and conducts signals, plastic never forgets its dust, fur is quiet and hides residents until it is shaved, jelly refuses to stay dug, ice breaks further than you meant. See [surface-brief.md](briefs/surface-brief.md).

### 2.3 Funny first, then frightening
The final result is never "good planet / evil planet". It is an object the player can picture immediately. The player laughs at their green pineapple or corporate meatball, and only then realizes that something else in the universe has finished auditing the planet too.

### 2.4 Cosmic dread comes from scale and the unknown
The alien presence is never fully shown or explained. Only hints: a black dot crossing a star, an object that stops without slowing down, a trajectory that breaks physics, a thin beam from no source, one very short message. The implication is that the other side is technologically far beyond humans and the company.

### 2.5 The satire targets a system, not a person
The opening tech-billionaire may recall real space entrepreneurs, but stays a fictional character. The targets are corporate colonization, quarterly KPIs, "engineering solves everything" thinking, obsession with historical status, and treating every unknown world as an asset to develop.

---

## 3. Player experience

The player encounters a gray, tactile planet with its own terrain and resource pattern. They experiment with Dig/Add/Flatten or assign bounded robot work. Visible targets, movement and edits explain what the robots are doing.

In the next slice, small rock residents inhabit snug cavities. Brief vibration makes them retreat; sustained disturbance may make them relocate. After work ends, a newly created suitable cavity may attract residents. Small groups and repeated peeking make the changing settlement readable without a large dashboard.

Later, the player discovers planets with different starting conditions, returns to previous sites, and compares their edited shapes and resident distributions in a 3D system view. Residents and that persistent system view are planned, not implemented.

### 3.1 Other people's worlds (D-107) — planned

A visit already opens someone else's last save. The planned visit also says whether that owner is in the world, and where they are. On a shared landing the two can sit and look at the stars, and walk together. A friend list opens a friend's home directly. Photos are taken after the angle is set, and kept in an album. Robots and the world clock run only while the owner is in the world; they wait until the owner comes back. A guest does not start that clock. Presence, friends and photos are kept beside the save, so a visit can show a person without rewriting their planet.

---

## 4. Setting and story

### 4.1 Premise
In 2079 a fictional tech billionaire reaches Ares-9 and declares: *"Humanity has officially become multiplanetary."* The company publicly calls Ares-9 empty, inefficient, and waiting for development. The player arrives as an operator at the **Silent Shore Terraforming Facility**.

The company gives one vague order: **MAKE ARES-9 VALUABLE.** It never defines "valuable". The player answers that through play.

### 4.2 Why 2079
Retired in part by D-062. The game no longer numbers its player or the operator before them, so the date stands on its own. The earlier reasoning is kept in the [archive](archive/gdd-v0.5.md).

### 4.3 The base: Silent Shore
The base is the narrative hub and the player's control center.

| Base system | Player function | Narrative function |
| --- | --- | --- |
| **Extraction Terminal** | Converts mined matter into money | Encourages treating the planet as inventory |
| **Terraform Console** | Controls digging, filling, flattening | Lets the player directly change the voxel world |
| **Deep Echo Array** | Sends ever stronger signals into space | Converts communication into fame and cosmic exposure |

### 4.4 The predecessor
Retired by D-062 together with the numbered-contractor identity. The archive storyline stays in [archive/gdd-v0.5.md](archive/gdd-v0.5.md), and the #1379 requirements in the spec are deferred legacy rows.

---

## 5. Structure of a run

Inspect a planet → choose an intervention → work manually or assign robots → observe environmental change → observe resident responses → adjust, continue or pause.

Across the planned system: discover → visit → develop → leave → revisit and compare. Discovery, visiting and continued simulation are separate concerns. Background simulation and reload persistence remain open; state must at least survive switching between planets in one session.

The current prototype includes bankruptcy and reset-style travel. Those are existing rules, not proof that a persistent sandbox or revised economy has shipped. Narrative audits and contact endings remain later work.

---

## 6. Core loop

1. Inspect starting terrain, resources and, once implemented, resident settlements.
2. Choose where to mine, reshape or cultivate; manual and robot work are both valid.
3. Assign a work area and Start/Pause, or use a manual terrain tool.
4. Terrain and resources change; planned habitat and vibration systems read those changes.
5. Residents hide, return, gather or move according to their preferences.
6. Observe the result and choose the next intervention.
7. Later, discover another planet, preserve the current site, and return to compare outcomes.

Robots act without repeated dig clicks. Residents choose automatically from current environmental conditions rather than following scripted outcomes. Their responses can change the player's next choice, but never require optimizing a universal happiness score.

### 6.1 The multi-planet loop (D-065) — planned, built phase by phase

Dig a planet and it gives you *its own* stuff: plastic from a plastic world, scrap from a metal one. That stuff is physical. It sits in that planet's store, it is counted, and the only ways it leaves are building with it or putting it on a train. A train carries cargo and, if they choose to come, creatures. A creature that lands somewhere strange looks around, and what it finds decides whether it settles, asks for help or goes home. Where creatures keep walking, the ground remembers: a faint path, then a worn one, then a road, with no one paying for it. Creatures that start a walk near a road take it.

**Discover → extract → stock → ship → arrive → judge the habitat → settle or leave → cluster into colonies → walk the same ways → desire path → road → terrain and roads change the next choice.**

What the player can do is shape the ground and the supply lines. What the player cannot do is make a creature content or keep it somewhere. A planet may end up with two species and an imported strip of foreign material; another may stay empty. Neither is the right result.

Each stage is designed so the player can *see why*: a stock count that matches what was dug, a manifest that matches what left, a creature whose card says why it stayed, a road whose card says how many trips made it. Dashboards are avoided; causes are shown where the effect is.

Status: the material stock (Phase 1), trains (Phase 2), creature passports with migration (Phase 3), Builder habitat patches (Phase 4) and emergent roads (Phase 5) are built. The land half of ecology expansion (species as data) is built; none of the phases has had a long playtest. The Water planet was built (D-073) and later removed (D-115).

---

## 7. Player toolkit (design intent)

### 7.1 Immediate controls
Select robot, set a circular work area, start/pause, and reassign. The first goal is simply “mine discovered minerals in this area.” Goal menus, questionnaires, and strategy presets remain undecided and deferred.

### 7.2 Three robot roles and discovery

| Role | Current implementation | Design relationship |
| --- | --- | --- |
| Miner | Scans, excavates and collects minerals repeatedly | Changes terrain and, once implemented, local disturbance/habitat |
| Builder | Repairs local holes before trimming isolated bumps; prepared sites inform Gardener | Changes surfaces, cavities and routes without erasing broad natural slopes |
| Gardener | Plants/spreads vegetation and currently also places antennas | Cultivation is its core role; separating antenna construction is proposed (D-038) |
| Signal facility | Explicit broadcast reveals distant planet entries (D-032) | Discovery is a separate causal function from planting |

One of each robot exists in the prototype. Multiple Miners with shared target reservations remain planned. Robot types being implemented does not mean their feel, habitat effects or all performance targets are validated.

### 7.3 Movement and excavation
Robots hover through empty space to a work site. A Miner enters solid ground by progressively excavating a tunnel, not by flying through intact rock. Movement and target choice must respond to changed terrain.

### 7.4 Scanning and knowledge
Robots learn targets through bounded scans; they do not start knowing the whole underground map. The player can also scan manually with the existing Detector. The first robot scan may reuse its local discovery queries without requiring a separate scanner robot.

### 7.5 Manual intervention and exploration

Dig/Add/Flatten and Detector remain useful forms of player choice, not temporary substitutes for automation. Outer-surface exploration and an atlas are implemented (D-029); full cave traversal, emergency extraction, backpack/loadout gameplay and upgrades remain deferred.

**Planned (D-092), not in the game.** On the surface the top-right shows the whole planet, small. Hover grows it. Drag rotates the grown globe, and does not move the Drifter. The flat world map remains the survey.

**Implemented (D-108).** The orbit markers and the map's few landing pins are retired, and so is the confirm that follows them. Hovering a place asks "Landing here?" and holding for 0.8 s puts the Drifter there; a click alone does not. Ground that is missing or too steep refuses. The globe, once built, uses that same click.

### 7.6 Background accounting, compact feedback

Mineral sales, electricity billing, manual terrain charges and bankruptcy already exist. Keep their implementation distinct from the desired interface: money may be calculated internally, without listing every expense on screen. A compact operating status and contextual messages must explain any restriction or termination and the available next action.

Do not silently remove or soften the current debt threshold. Whether bankruptcy should remain a hard ending in the sandbox is open. Robot purchases and deployment expansion remain later ideas.

### 7.7 Residents and signals
Resident responses can prompt a player decision. Keep broadcasting an explicit player choice rather than an automatic mining side effect.

### 7.8 Materials, trains, passports, patches and roads (D-065–D-071) — planned

| Piece | Player's part | What the player never does |
| --- | --- | --- |
| Native material (D-066) | Choose where robots dig; read the stock | Create material from nothing |
| Space train (D-067) | Build a route between two spaceports; choose what rides | Make a train skip time or run without cost |
| Passport (D-068) | Offer a creature a seat; supply what it asks for; let it leave | Force a creature to stay or be happy |
| Patch (D-069) | Aim a Builder at a place and spend shipped stock | Make a patch from stock the planet does not hold |
| Road (D-070) | Dig, build and leave things where creatures walk | Draw a road; roads are made by use |
| Ecology (D-071) | Visit planets of other materials | Find a creature with no home material |

In this slice Plastic's traveller is the Cairn and Metal's is the Cyclops Sentinel; the brief's "Rubber Duck" and "Drillhead" are roles, not new bodies (D-065).

**D-091 status (2026-11-16):** The whistle and surface step-down are implemented over the shared shipment system, with a shared mute and delivery committed before animation. Visual/audio playtest pending. Automatic travel, per-planet caps and three-person tours are also implemented. Letters, cuttings and quarters below remain planned. The same paper/graphite locomotive and two carriages appear on system routes and at a surface arrival; cargo cars carry ribs instead of passenger windows. The player stops choosing who rides. Each planet has an openness cap for foreign residents and an outward cap for its own residents away, both starting at 0. Residents under their travel line leave by themselves, least satisfied first, and only toward somewhere better than home. Cap Cairns leave as a tour of three to meet new friends. Home material, then a cutting of a home plant, follows a visitor who stays. A quarter appears only when the people, the ground and the plant all hold. A passenger train sounds one whistle at the loaded planet. On the surface the Drifter sees the tourists step down at the spaceport; the camera stays with the Drifter.

---

### 7.9 Physical command console (D-076–D-078)

The earlier accepted console concept (D-076–D-078) uses four role knobs for work-area sizes in Manual and target crew counts in Autopilot. A smaller physical input prototype has now passed a CircuitPython bench test: Joystick, Rotary Encoder and two Grove buttons. Its game mapping is still proposed, and it does not yet supersede the earlier decision. See the [interaction spec](hardware/interaction-spec.md) and [hardware, wiring, tests and next steps](hardware/physical-console.md).

## 8. Metrics

The primary evidence is the world: edited geometry, robot actions and planned resident behavior. Readouts support that evidence; they do not define one best planet.

### 8.1 Current estimates and intended presentation

Current site indicators estimate ecology from terrain loss and plants, stability from remaining mass, and prepared ground from Builder edits. These are implemented approximations, not a habitat model or a structural-connectivity simulation.

Prefer concise context: robot phase/stop reason, relevant material shortage, operating warning, and planet state. Detailed financial entries may stay internal. Later resident movement should make habitat changes understandable without adding a compulsory happiness score.

### 8.2 Descriptive planet comparison

The planned overview shows the actual edited shape and a few descriptive values, such as terrain changed, active work and resident distribution. The exact “development progress” measure is open. It must not imply a universal completion percentage.

Planet Remaining can remain a neutral description of retained material. Development Readiness, ecological estimates, resident suitability and money are separate concepts.

### 8.3 Hidden metrics

| Hidden metric | Meaning | Revealed |
| --- | --- | --- |
| **Cosmic Exposure** | Likelihood and severity of being noticed and attacked | Final audit or contact ending |
| **Fragmentation** | How many disconnected pieces the planet has become | Shape classification |
| **Morphology Features** | Flatness, elongation, spikiness, holes, regularity | Shape classification |

### 8.4 Why Development Readiness is not just "flat ground"
It combines three things:

```text
Development Readiness ≈ Buildable Area × Accessibility × Structural Stability
```

- **Buildable area:** surface with a reasonable slope and enough continuous size.
- **Accessibility:** connected to the base, roads, and entrances, not isolated on a cliff or fragment.
- **Structural stability:** enough support underneath, not a thin shell about to crack.

So one small flat patch barely matters, large disconnected flats are worth little, and flat ground on a collapsing shell is penalized. Only continuous ramps, roads, and platforms built from soil and rock raise it steadily.

It is deliberately separate from Capital: **Capital** is short-term money already earned; **Development Readiness** is the *potential* the company says it can still develop later. Together they create the direct conflict between "hollow it out for money now" and "keep room for the future".

---

## 9. Signals and cosmic exposure

**Scope note (D-034/036):** The current D-032 broadcast increments exposure by antenna count and reveals planet entries; it does not award money or implement contact endings. The rewards and escalation below are retained narrative proposals, not current rules. Antenna-role separation is only proposed (D-038).


### 9.1 What the company shows
The company never shows "Cosmic Exposure". It only shows the good news:

```text
FIRST TRANSMISSION FROM ARES-9
Historical Significance: +30
Corporate Value: +$900M
Shareholder Confidence: +18%
```

### 9.2 Irreversibility
The first broadcast sets `hasBroadcast = true` permanently. Removing the antenna later only stops exposure from *growing*; a signal that has left the planet cannot be recalled. Later broadcasts add to `exposureScore` according to power and duration.

### 9.3 Escalation

| Player behavior | Short-term result | Ending consequence |
| --- | --- | --- |
| Never broadcasts | No big historical reward | The universe stays quiet |
| Broadcasts once | Some money and fame | An object passes in the distance; "We heard you." |
| Broadcasts repeatedly | Valuation and fame rise sharply | The object stops suddenly and turns toward Ares-9 |
| Keeps broadcasting at high power | Historical Significance maxes out | The planet is destroyed or erased after classification |

On a first playthrough the exact thresholds are never shown. The underground archive is warning enough to make the choice meaningful without turning it into number optimization.

---

## 10. The world

### 10.1 Planet views and system overview

**Implemented:** orbital work view and returnable outer-surface exploration share the current world. A 2D atlas samples terrain and exposes resource projections; it is a survey exception to the local-only Detector.

**Implemented (D-108); planned (D-092).** A click on the map puts the Drifter on the clicked ground; the marked landing sites are gone. The surface view will keep a small live globe in the top-right. Hover enlarges it and drag rotates it. A click on the map, or on that globe once it exists, puts the Drifter on the clicked ground.

**Planned:** a 3D system overview contains every discovered planet, with actual edited silhouettes and concise hover information. Clicking selects/visits a planet; leaving preserves its site for return. D-032's current reset-style travel and screen-positioned icons are an initial discovery prototype, not this persistent system.

Planet size, terrain and resource abundance should vary independently. Same-session preservation is required; inactive-world simulation and persistence across browser reloads remain open. Orbit-like spatial organization does not require orbital physics.

### 10.2 Random clusters, not layers
The interior is not divided into collectible layers. Apart from base rock and soil, Mineral is the only resource and is scattered as seeded 3D targets.

| Category | Possible forms | Gameplay role |
| --- | --- | --- |
| **Rock** | Main structure of the planet, everywhere | Goes to the canister; used for filling, roads, escape ramps |
| **Soil** | Softer surface cover, pockets, cave sediment | Same use as rock; easier to dig, softer color |
| **Minerals** | Veins, crystal clusters, isolated high-value nodes | Sold for Capital; lures the player onward |
| **Core** | Small, near the center | High risk; damaging it sharply lowers Stability, but it does not fill the interior |

Generation principle: minerals may appear at any depth; deeper is not guaranteed to be better. One shallow target teaches the mechanic and the rest are buried. Robot scans and the manual Detector reveal nearby signals; the implemented survey atlas can show the full mineral projection (D-029). Each run has a new seed, while D-048 preserves mineral positions for every existing seed.

### 10.3 Terrain representation
The planet is a 3D scalar density field: solid density means planet, empty density means air or dug-out space. Procedural noise makes the initial surface and interior variation. Marching Cubes turns the field into a smooth mesh, brush operations edit local density, and only affected chunks are rebuilt. The result is a smooth Astroneer-like feel rather than Minecraft blocks.

Visually the planet is not one uniform solid. It uses three visual languages at once:

- **Surface:** intact, minable, walkable solid terrain.
- **Line:** outline, contours, structural stress, scan cross-sections, the wire skeleton about to be exposed.
- **Point:** scan echoes, floating debris, sparse resource readouts, matter breaking apart.

Their proportions shift as the planet is hollowed out: mostly solid surfaces at first; lines appear when structure thins; near exhaustion the whole planet decays into wireframe, isolated fragments, and dust. This is both an art effect and the player's gut feeling for how long the planet can hold.

---

## 11. Classification

**Later narrative scope:** classifications and audits below are retained proposals, not current sandbox acceptance requirements.


### 11.1 Principles
The system never says "you are a good person" or "you destroyed the planet". It describes the final world as a concrete, absurd object. Classification has three layers:

1. **Morphology:** what does the planet look like?
2. **Dominant value:** what did the player care about most?
3. **Fate:** unnoticed, being observed, or gone?

### 11.2 Geometry to object

| Geometric feature | Possible objects |
| --- | --- |
| High flatness | paper, parking lot, potato chip |
| High fragmentation | crumbs, debris swarm, diversified portfolio |
| High spikiness | pineapple, hedgehog, sea urchin |
| Central through-hole | doughnut, ring, tax haven |
| Many small holes | colander, Swiss cheese |
| Hollow thin shell | soap bubble, mooncake, empty mansion |
| High regularity | corporate cake, cube, pyramid scheme |
| Extremely elongated | baguette, needle, misplaced infrastructure |
| Near-spherical but unstable | meatball, ball, bruised fruit |

### 11.3 Main and rare outcomes
The full list, with conditions, is in [`content.md`](content.md#classifications). The **first version implements six**, chosen so the shape detection can be trusted before adding more names:

1. A Reinforced-Concrete Sheet of Paper
2. A Historically Significant Pile of Chip Crumbs
3. A Biodiverse Green Pineapple
4. A Treasure-Stuffed Hedgehog
5. A Luxury Tax-Haven Doughnut
6. A Very Expensive Soap Bubble

Rare outcomes reward extreme runs (for example *A Very Expensive Hole*, *An Underfunded Rock*, *A Museum Nobody Can Visit*).

---

## 12. Audit and endings

**Deferred narrative layer:** these endings do not prescribe one ideal sandbox result and are not prerequisites for the resident or multi-planet slices.


When the contract ends, the player loses control and the system runs a deliberately over-formal check: geometry, remaining mass, resident distribution, unauthorized transmissions, shareholder value, cosmic observers. Before naming the result it shows the detected shape data and a metric summary, so the classification never feels random.

```text
PLANET REMAINING: 18.2%
MARKET VALUE: $4.1 TRILLION
BIOSPHERE: ENDANGERED
HISTORICAL SIGNIFICANCE: ICONIC
SHAPE: SPINY / IRREGULAR

YOU CREATED:
A TREASURE-STUFFED HEDGEHOG
```

Fate status is one of **UNNOTICED**, **RECENTLY NOTICED**, **BEING OBSERVED**, **NO LONGER EXISTS**.

| Ending | Condition | What happens |
| --- | --- | --- |
| **Silent** | Never broadcast | Normal audit; stars unchanged. The game never says whether silence was necessary. |
| **Heard** | Broadcast once, or low total exposure | Classification, then a distant black dot crosses the star. The UI cannot compute its speed (*"Distance: calculating…"*). A faint line: *"We heard you, 1380."* Hard cut to black. Intent is never explained. |
| **Observed** | Broadcast several times | The distant object stops without slowing, changes direction, points at Ares-9. Arrival time is impossible or undefined. "We heard you" comes with heavy interference. |
| **Erased** | Keeps broadcasting at maximum power | The audit produces a funny classification, then a very thin line of light arrives from off-screen. The planet breaks apart, compresses to a bright point, or vanishes from the render. Final screen: *"Contractor #1380 successfully entered history."* The classification line can also be cut off mid-word. |

---

## 13. UI tone and company voice

The company describes destruction in neutral or cheerful business language.

| Reality | Company says |
| --- | --- |
| Ruins | Obsolete settlement material |
| Ecological damage | Site preparation |
| Planet mass dug away | Exported resources |
| Signal exposure | Historical reach |
| Planet destroyed | Asset connection lost |

Example notices, sponsor lines, and all other copy live in [`content.md`](content.md).

**Orbital UI (D-024):** warm off-white background, stationary gray planet and orbit camera. A top switch separates **Auto** (a Miner panel with work area, Start/Pause, phase track, target and stop reason) from **Manual** (Terrain and Detector). A right-hand Site report shows Planet Remaining and the warehouse in both modes. Type is Fraunces for display and Bricolage Grotesque for interface text. Later economy and narrative panels are deferred.

**First-person UI:** minimal crosshair and contextual prompts; bottom shows terrain mode, brush size, canister level, the two modules, and energy; screen edges hint at base direction, detected minerals and unstable terrain; metrics panel collapsed by default and opened at decision points.

---

## 14. Visual direction

**Style:** editorial sci-fi that mixes a vintage scientific archive, mineral-specimen photography, and rough print. Restrained, cold, precise, with the imperfection of graphite, photocopies, and old geology plates.

- **Opening image:** white or warm-white background with generous empty space; a single gray, rough, nearly colorless planet in the middle.
- Smooth voxel silhouette, but the surface is not plastic: it keeps rock, dust, and erosion.
- The silhouette must read clearly from far away so a pineapple, hedgehog, doughnut, or sheet of paper is recognizable.
- "Premium" feels come from few colors, white space, material layering, and typographic order, not glow, reflection, or ornament.
- The company UI stays strict and clean. The planet itself gradually becomes a torn technical drawing as it is mined.

Rules distilled from the reference images:

1. Objects sit on a white studio or archive-scan table with no extra background.
2. Rock is told apart by gray value, roughness, and grain, not saturated color.
3. Planet edges may carry slight hand-drawn line or scan offset; it does not have to be perfectly digital.
4. Fragments should have rhythm, dense here and sparse there, not uniform particle spray.
5. The image can feel like a page of an old geology report, but UI text stays clear, modern, and readable.

### Color
Roughly **80% grayscale, 15% low-saturation material color, 5% status accent.** Resources never turn neon candy; they look like specimens in an old mineral atlas.

| Use | Suggested color | Note |
| --- | --- | --- |
| Main background | Warm white `#F3F1EB` / white `#FFFFFF` | Bright and open for most of the game |
| Planet body | Limestone `#B8B5AE`, mid gray `#77746F`, charcoal `#383838` | Volume through value and roughness |
| Rock and soil | Cool gray, gray-brown, pink-gray | Same function, different feel and dig speed |
| Minerals | Old gold, muted mustard yellow `#cfa726` | Slightly more noticeable than surroundings; the glow reads as gold ore, not a lamp |
| Danger and signal | Dark rust red or low-saturation amber | Key warnings only, tightly limited in area |
| Wireframe | Graphite gray, gray-brown, near black | Never default debug green; opacity rises with danger |

The contact ending may briefly flip to a deep cosmic background, treated as a strong event rather than the default look, so the white world losing its light hits harder.

### Material and texture
Fine grain, graphite scratches, dust, hairline cracks, subtle bump, uneven roughness. Rock and soil share one low-saturation family but differ in grain size, edge softness, and roughness. A very light paper-fiber or halftone layer can add a print feel, but rough texture stays on the planet, debris, and archives and never covers UI text. Ambient occlusion is low-intensity, no pure-black shadows. Lighting resembles a soft photo studio: broad diffuse key light, restrained contact shadows, almost no colored glow.

**Avoid:** candy colors, plastic toy highlights, heavy bloom, neon outlines, realistic cinematic starfields, over-clean untextured low-poly, and film grain across the whole screen.

### Point / line / surface rules

| Element | Use | Rule |
| --- | --- | --- |
| Point | Scan echoes, far debris, mineral readouts, decaying particles | Few, unequal sizes, specimen-plate rhythm |
| Line | Outline, contours, scan rays, structural stress, wireframe | Thin, low contrast, slightly broken or offset; stronger only when dangerous |
| Surface | Walkable terrain, mineral bodies, plants and remaining structure | Mostly gray solid; content told apart by texture and value |

Scanning does not paint a bright translucent color over targets. Dot grids, short lines, local contours, and small value changes appear along the signal direction so it looks like an instrument drawing.

### Component styles (D-027)
Chosen on the component board (`docs/boards/component-board.html`). Exact colors live in `src/config/palette.ts`, numbers in [`tuning.md`](tuning.md#visual-style-d-027).

| Component | Chosen style | Look |
| --- | --- | --- |
| Miner | E · voxel orb | Hollow 0.02-cell orb, tilted ring of cubes, stepped drill; graphite band |
| Gardener | G3 · pannier worker | Same orb, seed pannier behind, two voxel arms; moss band |
| Builder | B1 · roller | Same orb on two brackets carrying a voxel roller; ochre band |
| Status light | One 2 × 2 light per robot | Scan white pulse, amber move / fast-blink work, gold collect, green plant, rust stop |
| Plant | Vegetation A + D | Lichen discs with an L-system branch; grows by level |
| Antenna | A · lattice mast | 0.45 three-leg truss, small dish, blinking amber lamp |
| Mineral | B · crystal cluster | Gold octahedra; visual only while targets stay points |
| Terrain | C · contours | Height and slope value, graphite contour every 0.045 |
| Work area | D · denser contours | Contours double inside the area; edge is one contour line |
| Atmosphere | C4 · terrain-hugging dust | Cool gray points, clumped, never absent; faint irregular halo |
| Rendering | Solid | No outlines; one soft key light and a warm fill |

Robots are told apart by silhouette (ring, pannier, roller), not by color: in orbit a robot is about 28 px tall.

### The wireframe transition
Wireframe is not a debug overlay or a sudden effect. It shows the planet degrading from *matter* into *computable structure*. Triggered by three inputs: global **Planet Remaining**, **local shell thickness**, and **structural stability** (including the number of isolated fragments).

| State | Rough condition | Look |
| --- | --- | --- |
| Solid | High mass, thick shell | Textured gray solid, outline only |
| Structure exposed | About <45% left, or a local thin spot | Sparse structural lines, cross-sections, a few nodes near openings and thin walls |
| Nearly hollow | About <25% left, or a wall about to break through | Surface fades out locally, graphite-brown wireframe reveals the inner topology, broken dot grids at void edges |
| Critical wreck | About <10% left or the main body has split | Mostly wireframe, isolated patches, floating points, a thin "skin" of solid |

Percentages are tuned after playtests. **Local thickness beats the global percentage:** even on a mostly intact planet, a tunnel about to break through should show brief structural lines ahead as a wordless warning. Wireframe rules: no default green, thin lines, simplified large-scale mesh and stress direction rather than every triangle, slight offset from the solid surface but no flicker or Z-fighting. The final audit can show solid, wireframe, and measurement marks together, like an engineering inspection of a corpse.

### The unknown observer
Not a classic alien ship. Options: a star that starts to move by itself; a small black dot that hides several stars; a point that changes direction with no acceleration; a straight "missing" strip in the starfield; a beam whose source is always off-screen. The unknown matters more than model detail.

---

### System Overview visual experiment (D-079–D-081)

The [first visual pass](briefs/interface-redesign.md) explores a precision-instrument treatment of the orbital view. Compare the paper palette and a dark variant with existing creatures in the review before changing the visual direction.

## 15. Audio direction

- Digging, moving grains, and filling must feel satisfying.
- Each underground zone has subtle ambient sound.
- Company notifications use calm, friendly chimes.
- Old archives contain noise, dropouts, and incomplete speech.
- On cosmic contact, strip out most ambience first, then add very low frequencies.
- *"We heard you"* is quiet and faint, never a jump scare.
- A passenger train (D-091) sounds one station whistle when it arrives at the planet the player is on. Cargo trains stay silent. The same mute covers it.

---

## 16. Scope

**D-034–037 override:** current work follows [roadmap.md](roadmap.md): one resident feedback loop, persistent travel between two planets, then a live system view. The older release list below is historical narrative scope, not the active backlog.


**Next prototype:** one autonomous Miner, local discovery, nearest known target selection, hovering in empty space, progressive tunnel excavation, collection, repeat, Start/Pause/reassignment, and readable state feedback. Reuse existing seeded terrain, editable density, local remeshing, Detector and LOD.

**After validation:** multiple Miners with target reservation; one second procedural behavior (Builder or Gardener, to be selected).

**Retained later direction:** limited deployment, robot purchases and electricity costs, near-bankruptcy departure, resident responses, corporate audit and signal endings.

**Deferred:** first person, backpack, loadouts, detailed transport, complex economy, collapse simulation, questionnaires, and full metric optimization. No robot code is delivered by this document revision.

---

## 17. Risks

| Risk | Response |
| --- | --- |
| Robot is just a random brush or scripted animation | Require discovered targets, incremental movement, genuine excavation and re-selection |
| Robot passes through solid terrain | Query current density and excavate before advancing |
| Robot stalls or endlessly retries | Report no-target/blocked reason and stop; use a bounded progress check |
| Excavation hurts frame rate | Reuse dirty-chunk remeshing; cap edits per simulation step and measure |
| Too many controls hide the process | Start with one goal, one area, Start/Pause |
| Multiple robots duplicate work | Reserve targets in the multi-robot milestone |
| Mechanics balloon before automation works | Validate each procedural behavior before adding economy or narrative layers |

---

## 18. Success criteria

**Active sandbox criteria (D-034–037):**

1. A player can pursue a self-chosen terraforming aim using manual tools and/or robot work.
2. The player can explain a visible resident reaction by a preceding environmental change.
3. Brief disturbance and sustained disturbance produce distinct, understandable responses.
4. A suitable new cavity can be occupied after quiet returns; exposed flat ground is not automatically preferred.
5. Switching away and back preserves the same planet's terrain, work and residents once that slice is implemented.
6. The overview shows current edited shapes; no universal success/failure label is assigned to resident departure.
7. Essential operating restrictions remain understandable without detailed financial accounting.

**Historical narrative criteria:** the earlier list below is deferred and is not the current acceptance checklist.


1. Assigning an area and starting once produces at least two automatic target cycles when targets are available.
2. The player can explain the current robot state and target.
3. Excavation leaves persistent tunnels in the actual density field.
4. The robot never flies through intact solid terrain.
5. Changing the work area or seed changes the resulting work pattern.
6. Pause halts robot movement and edits; reassignment abandons the previous task safely.
7. No target or no progress ends with a readable reason.
8. Replaying the same seed, simulation steps and commands reproduces the same decisions.
9. The process remains responsive during remeshing.

Later audit/story acceptance checks are scheduled after this prototype.

---

## 19. References and inspiration

**Resident direction:** the user selected rock Pikmin as a reference for the charm and readable silhouette of living stone. Create an original body; six generated rock studies remain unselected explorations. “Voting with their feet” supplies the migration-as-feedback concept; no full urban-economics simulation is implied.


- Reference images: grayscale planetoids with floating rock. White background, specimen feel, rough surfaces, irregular silhouettes, fragment rhythm.
- Sebastian Lague, *Coding Adventure: Terraforming* ([video](https://www.youtube.com/watch?v=vTMEdHcKgM4), [source](https://github.com/SebLague/Terraforming)).
- [Astroneer controls](https://astroneer.wiki.gg/wiki/Controls) (Add Terrain, Flatten, backpack hotkeys) and [Astroneer on Steam](https://store.steampowered.com/app/361420/ASTRONEER/) for digging, gathering, shaping, and building interaction.
- Astroneer's systemic terrain deformation and toy-like readable planets.
- Liu Cixin's *Remembrance of Earth's Past* trilogy: the philosophical tension of cosmic communication, unknown civilizations, and differences of scale.

These are references for interaction, mood, and philosophical structure only. Characters, company, planet history, classification names, dialogue, and ending presentation are original.

---

## Open design questions

### Current sandbox questions (D-034–038)

- Which original rock silhouette should the first species use?
- Which cave detector and reachable-motion approximation are sufficient for the first slice?
- How should inactive planets simulate, and should saves survive browser reloads?
- Is funding shared across sites, and should the existing bankruptcy ending change?
- Should antennas be separated from Gardener work? D-038 remains proposed.
- Which concise descriptors best communicate development without prescribing a goal?

### Retained earlier questions


Tracked in detail in [`decisions.md`](decisions.md#open-questions). Design-level ones:

- **OQ-01** Superseded by D-022: later funds pay operating costs; fixed cycles/energy are not the run budget.
- **OQ-02** Deferred: Emergency Extraction only matters if first person returns.
- **OQ-04** How much of the Erased ending is shown in first person versus orbit?
- **OQ-05** Is the game English-only, or bilingual in the UI (the Chinese GDD drafted bilingual text)?

---

## Change log

- **2026-11-30 / D-115:** Removed the Water planet from the status and the §7.8 table.
- **2026-11-16 / D-108:** Recorded a click on the map that stands the Drifter on that spot, without marked landing sites or a confirm. Built.
- **2026-11-16 / D-107:** Recorded visits that show whether the owner is home and where, sitting and walking together, a friend list, a photo album, and a world clock that waits until the owner returns. Not built.
- **2026-11-16 / D-092:** Recorded the surface corner globe: hover to enlarge, rotate to choose another landing. Not built.
- **2026-11-15 / D-091:** Recorded self-started travel from satisfaction, the two per-planet caps, the Cap Cairn tour of three, and the passenger train's whistle and surface step-down. Not built.
- **2026-11-15 / D-076–D-081:** Recorded the optional console, mode-dependent knob controls, and the System Overview visual experiment with creature fit checks. See [interaction-spec.md](hardware/interaction-spec.md) and [interface-redesign.md](briefs/interface-redesign.md).

- **2026-10-30 / D-060–062:** Added material personalities and surface memory; renamed the game Tiny Dent and retired the numbered-contractor identity.
- **2026-10-21 / D-044, D-048:** Made Mineral the only resource and preserved every existing seed's mineral positions.
- **2026-10-20 / D-034:** Reframed the project as a freely directed multi-planet procedural sandbox; added the action–environment–resident consequence chain and distinguished implemented foundations from planned features.


| Date | Version | Change |
| --- | --- | --- |
| 2026-09-29 | v0.5-en | English edition created from the Chinese GDD v0.5. `habitability` renamed to `developmentReadiness` throughout. |
| 2026-09-30 | v0.5-en / Detector | D-018 adds a local Detector beside the coarse Scanner. |
| 2026-09-30 | v0.5-en / Flatten planes | D-019 makes planet-relative Flatten the default and keeps world-level Horizontal as an option. |

| 2026-10-14 | v0.6 / components | D-027: component styles chosen on the component board (robots, plants, antennas, minerals, terrain, work area, atmosphere). |
| 2026-10-14 | v0.6 | D-022: robot-led procedural terraforming, simplified prototype, subtitle, and deferred management/navigation. |


### Opening parade (D-101, implemented 2026-11-16)

The title sits above a line of six left-facing performers: the basic Nut Sentinel, Facet Pebble and Cap Cairn, then Miner, Gardener and Builder. Their characteristic motion loops in place while three depths of paper-toned scenery scroll right. Start remains below the cast and hands off through dusk to customization. Reduced-motion mode holds the scene still. The standalone development preview is `docs/boards/opening-preview.html`; browser visual verification remains pending.


### Opening composition refinement (D-102, implemented 2026-11-16)

The larger Drifter now stands in the center and foreground, walking with the three basic residents on its left and Miner, Gardener and Builder on its right. The supporting figures are smaller and slightly farther back. Residents turn toward the camera far enough to show their faces, while still heading left. A faceted rocky planet with small boulders and craters rolls beneath the group. The same Drifter continues into the customization handoff after Start.


### Grounded opening cast (D-104, implemented 2026-11-16)

The seven opening figures now follow the actual rocky mesh beneath them. Their current soles or rolling/work contact points determine their height through each movement cycle. The caps take short alternating steps with a small wobble. The planet surface is clear of separate boulders, crater rims and particles; only the rocky material and the cast's contact shadows remain. The Drifter starts its customization handoff after the ground has faded.


### Dusk-lit title composition (D-105, implemented 2026-11-16)

The title copy and Start sit at the upper left. A partial planet enters from the lower right; the camera stands front-left of the Drifter, low enough to show the horizon's curve, the slope under its feet and a crater rolling past in front. The Drifter is the largest figure, right of center; the residents step down the left slope behind it and the robots work on the far arc. A low warm key from the upper left throws long shadows right and back, a pale-gold back light catches helmet and shoulder edges, and a soft neutral fill keeps the shadow side readable. The background stays warm white and the rock stays low-saturation greige. On narrow screens the cast drops lower and smaller so the title stays clear.


### The Drifter leads a loose wedge (D-106, implemented 2026-11-16)

The Drifter leads from the right-of-center foreground, walking toward the viewer and a little left. The three residents follow behind him on his left, down the planet's left slope; the robots work further back on the far arc to his right. Everyone is genuinely deeper than the Drifter, so size falls off with distance and the eye goes from him out to the party. Craters roll past in the gap between the Drifter and the residents.
