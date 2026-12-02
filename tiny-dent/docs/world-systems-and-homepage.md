# Tiny Dent — World Systems and Homepage Redesign

Design draft and implementation notes for Codex · 2026-11-18

## 1. The question World Systems answers

**Once a planet has been generated from a seed, how do the robots' actions change the terrain, and how does that change affect the plants and the residents?**

The existing homepage's System Atlas becomes the deep-reading entry point for this chapter. The chapter opens by letting the reader rotate one small planet and drag a timeline, to see how a mineral deposit becomes a pit, how the pit is graded, where plants take root, and how one kind of resident moves over the changed surface. The first version is a replayable observation experiment on one planet with one species. The end state is the last observation moment of that experiment.

**Suggested article title** · From Seed to Habitat  
**Homepage card copy** · Watch a single planet change as robots mine, reshape the terrain, and make room for new life.

## 2. Page layout

| Area | Desktop | Phone |
|---|---|---|
| Title | A link back to the development story, the title, and a one-line introduction | Same order |
| Scene setup | Left column with the Seed and four sliders, collapsible | Setup above the planet, expandable |
| Observation window | A large 3D planet in the middle; drag to rotate; the view can be reset | The planet at full width, so the picture comes first |
| Layers and notes | Right column with layer switches, the legend for the current stage, and details for the selected area | Notes and expandable layers placed below the timeline |
| Replay | Always shown under the planet: play/pause, a scrub bar, stage markers, previous/next step | The same controls, with the stage labels scrollable |
| Deeper reading | After the experiment, the system explanation and the System Atlas entry | Same order |

The first time the page opens it shows **Seed**. The reader can press next or **Play Timeline**. When watching the same pit, switching stage keeps the camera direction by default. When a pit or a vegetation sample is selected, a marker ring shows its position and measured value. On mobile, tapping is supported; the key stage information, legend and selected values are also given as text. The homepage's game button says **Play DENT**, and the article's replay button says **Play Timeline**.

## 3. Initial-state setup

| Control | How it works | What it changes |
|---|---|---|
| **Seed** | An integer input and New Seed; the default seed is picked from scenes that actually demonstrate well | Sets the base noise, the deposit layout and the replayable random process of this generation |
| **Size** | A continuous slider; shows the actual relative radius or the repository's existing unit | Changes the planet's size. The generation range and the detection sampling adapt to the real scale |
| **Shape** | A discrete, notched slider; shows the names of the repository's existing shape presets | Chooses the base terrain form, so the same Seed can be compared across forms |
| **Material** | A discrete, notched slider; shows the names of the repository's existing surface materials | Changes the base surface material. The effect of a material on planting or mining follows the existing rules |
| **Resources** | From few to many; shows how rich the resources are and the actual number of deposits generated | Adjusts the density or number of underground resources; at the lowest setting it shows what the algorithm actually produces |

When a setting changes, the page returns to the Seed stage and keeps the layer preferences. While dragging, only the slider reading updates; a new scene is generated on release or keyboard confirmation, and a status is shown while it generates. Replaying with the same configuration reproduces the terrain, the order of events and the resident sampling. Material and Resources control the surface type and the underground resource amount; how fine they are depends on what the repository can do. Slider ranges are fixed from the current code and measurement.

## 4. The seven stages of a planet

| Stage | What the reader should see | How it is explained and observed in the page |
|---|---|---|
| **1 · Seed / initial state** | A sphere not yet worked on, whose size, shape and material can be read | Rotate the planet; the current Seed and configuration are shown |
| **2 · Scan / detection** | The scanned area, the underground deposits, and the target the Miner finally chose | Click a deposit to see whether it was detected, its resource type and the reason it was chosen. Map coordinates sit on the sphere; underground deposits can be shown with perspective markers |
| **3 · Mine / digging** | The Miner reaches its target and digs several pits step by step; the original deposits correspond to the new pits | Drag through this part to watch the order of digging, and tell deposits, the spot being dug and finished pits apart. The actual number of deposits and pits is shown |
| **4 · Grade / fill and level** | A roughness map and candidate outlines appear first, then the Builder picks the roughest workable area to fill and level | Pause before the work and click a candidate to see its score. Filling shows low spots rising; levelling shows local heights drawing together. Pits that were not chosen stay visible |
| **5 · Plant / choosing planting spots** | On the levelled terrain, compare candidate spots, excluded spots and the places where vegetation actually grew | Click two neighbouring spots to compare why one can be planted and the other cannot. Flat native terrain can also be a candidate |
| **6 · Inhabit / resident activity** | One kind of resident appears, moves and leaves footprints; satisfaction builds up gradually from samples of the tiles passed over | A resident dot is its current position, and footprints record where it has walked. Click a grid cell on the sphere to see the steps, the average satisfaction and the number of samples |
| **7 · End State** | The remaining pits, levelled areas, vegetation and resident activity on the same planet | Use **Compare to Seed** to switch between the initial and the end state with the camera held still. The comparison shows the pits, levelled areas, vegetation spots and activity data that were actually generated |

The default demo seed must produce several digs, at least one worked area where the difference before and after filling can be seen, plantable spots, resident activity and satisfaction samples. With zero resources, no valid planting spot or no visiting samples, the matching empty state is shown. Stages are joined by cached real states or events, and dragging back returns to the complete earlier state. The reader can pause in any part, and screenshots or short videos can serve as illustrations.

## 5. Independently switchable layers

The layer switches only affect visibility. The default layers bring out the point of each stage, and the reader can choose **Stage defaults** to restore the recommended set. A manual choice is kept, and switching stage does not overwrite it. A switched-on layer that has no data at the current moment shows "No data at this stage".

| Toggle | What it shows | Emphasised by default in |
|---|---|---|
| Terrain | The sphere's mesh, material and current terrain; when off, an outline sphere helps orientation | Throughout |
| Scan & Resources | The scan range, detected deposits and the target deposit marker | Scan |
| Mining & Craters | Digging paths, pit outlines and traces of work | Mine, End State |
| Roughness | The roughness of the workable surface and the chosen work area | Grade |
| Fill & Flatten | Where fill went, the levelled range, and the height difference before and after | Grade, End State |
| Planting Candidates | Valid and excluded spots, and the reasons for filtering | Plant |
| Vegetation | The spots actually planted and the plants that grew | Plant to End State |
| Creatures | The current positions of the single species of resident | Inhabit, End State |
| Footprints | The distribution or count of actual footfalls up to the current moment | Inhabit, End State |
| Satisfaction | The actual average satisfaction on surface cells that have visiting samples | Can be viewed by hand |

When several area layers are on, the switches stay independent. Dots, outlines and hatching tell road cues apart from detection results. When Roughness and Satisfaction are on together, roughness uses outlines or hatching and satisfaction uses translucent colour patches, each with its own legend. Footprints can show direction marks when zoomed in and aggregated dot density when zoomed out. Satisfaction uses a colour-blind-friendly gradient, grey hatching stands for no data, and low scores have their own colour.

## 6. Data and causes for each layer

These are design rules. When implementing, check the current game code first, and name the source when using an existing rule. A mechanism that is missing can be given a separate, explainable demonstration model inside the chapter and marked on the page as an **Illustrative model**.

- **Scanning and mining.** The same underground deposit data drives detection and target selection. A scan only reveals deposits inside its coverage, and the Miner works on targets that are detected and reachable. Deposit IDs link the scan markers, the digging events and the pit positions, so that what the user sees is the same place throughout.
- **Finding the roughest area.** Roughness is computed on the local tangent plane of the surface after mining. If the repository has no equivalent score, roughness can be computed from height residuals against a locally fitted plane, and neighbouring high-scoring samples are grouped into workable areas. Roughness comes first; among candidates that are reachable and fit the range and the fill conditions, the highest score is chosen. After levelling, it is recomputed over the same area and the same sampling range for comparison. Planting spots also check slope, so a surface that is level but steep is not taken as suitable.
- **Filling and levelling.** Low and high spots before the work are marked first; low spots are filled and high spots cut by the applicable rules, and then the height difference and the change in roughness are shown. If the game source has an earthwork constraint, it is followed. When the available material is not enough, the part actually finished is shown and some pits may remain.
- **Choosing planting spots.** Candidates are ranked first by slope and roughness after the ground work. If the game also has material, spacing or obstacle limits, the same data explains why spots were dropped. Three states are shown: candidate, chosen and final vegetation. Workable terrain, plantable terrain and terrain suited to residents each have their own definition.
- **Resident positions, footprints and satisfaction.** A position is a resident's state at one replay moment. Each valid footfall records a position, a time and a resident ID, and footprint density is the cumulative count up to the current moment. The heat map groups the satisfaction actually felt at visits by grid cell and shows the average and the number of samples; when the replay is dragged back to an early moment, later samples are subtracted at the same time. The preferences and states in the implementation are used first. If the existing game only computes habitat suitability, the demonstration model can follow the same species' preferences and estimate satisfaction from local vegetation and construction disturbance when activity is sampled. The page shows the factors actually used, and areas never visited have no samples. The reader can thus see the spatial distribution of "often passed" and of "more content when passing".

Trajectories, deposits, vegetation spots and overlays should share one set of sphere coordinates and timestamps. Stage snapshots and event timestamps are cached, so that dragging the timeline does not re-simulate the whole planet on every frame. Scene resources are released when the article is left. Layer switches need no regeneration or replay.

## 7. Homepage redesign record

| From top to bottom | Content and entry |
|---|---|
| **Hero · DENT** | On the left the logo, a one-line game introduction and the most prominent **Play DENT**, linked to the existing /game/. A **Behind the Game** anchor sits beside it. On the right, the existing loop of robots reshaping a planet stays. The top bar keeps a prominent Play. |
| **What You Do** | Real game footage or short animations that string together orbital observation, landing, deploying the robots and the surface's reaction. |
| **Behind the Game** | First the introduction "Why I wanted to make DENT", then chapter cards for gameplay, World Systems, characters and creatures, data structures, sound, hardware, performance and the AI workflow. Each has a question, a one-line summary and the material available. World Systems is the chapter finished first in this round and can be opened as its own article. |
| **Other Projects & Resources** | The footer holds the Worldbuilding Guidebook, the course materials and GitHub. /guidebook/ and the old course links are kept. The old homepage's course-to-game technical mapping can still be cited in the resources or in the matching article. |

**Draft English copy for the first screen**

> Land on small procedural planets, reshape them with a crew of robots, and see how the creatures that live there respond.

The World Systems card can use small before-and-after pictures of the same planet. The other chapters are recorded here as a content plan for now, and a card goes live when it has something readable, so that the homepage never offers an article entry that leads nowhere. The look follows the grey-white voxel planet and low-saturation materials, and the main button can take the three-dimensional mechanical key style already being explored. The article's layer colours help tell the data apart.
