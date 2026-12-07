# Tiny Dent — 3:30 Final Review Storyboard and Live Script

Version: production script v5 (the technical parts are all moving 3D animation; hand drawing is only the UI style). 1920 × 1080, 16:9, 210 seconds in total. The background music is fixed as Exploration Theme — Cleyton Kauffman, repo file `music/reserve/exploration-theme.ogg`.

## Structure of the film

Reshape planets with a robot crew, and gradually get to know the lives that live there.

| Module | Film time | Content | Material |
| --- | --- | --- | --- |
| A01 | 00:00–00:10 | Floating in space, finding a planet, calling the robots | Cinematic arranged from game assets |
| A02 | 00:10–00:30 | Exploring the surface, meeting a resident, asking the Gardener for help | Cinematic arranged from game assets; growth is compressed |
| B01 | 00:30–01:00 | Initial planet generation | Parameter-driven moving 3D planet generation + hand-drawn-style UI |
| B02 | 01:00–01:40 | The principles of the four robots: Miner / Leveler / Gardener / Rigger | Moving 3D detection, site choice and work + hand-drawn-style UI |
| B03 | 01:40–02:10 | Resident response | Moving 3D environmental change and resident response + hand-drawn-style UI |
| B04 | 02:10–02:30 | Starting variants and before-and-after results | Moving 3D instances of five real seeds and a 3D state comparison |
| C01 | 02:30–03:20 | The full play experience | Pure screen recording of real gameplay |
| C02 | 03:20–03:30 | From floating to staying, closing credits | A separately arranged closing camera move + title / credits |

The two middle minutes revolve around three main systems: initial planet generation, the player and robots reshaping, and the residents. B04 is a comparison of results and is not a fourth main system. The video is played and explained live; by default no English narration is burned into the video.

## Cinematography conventions for the whole film

The values below are production suggestions, not parameters that have been measured in the scene. Characters and planets are described mainly by their share of the screen, so they can be reused across world sizes.

- Screen coordinates: top left is (0%, 0%), bottom right is (100%, 100%). The near side of a planet is the side facing the camera.
- The space background keeps the game's pale paper-coloured star field. Stars, lighting, characters and materials come from the game assets.
- General direction in A01: the robots are on the left of the frame / behind the Drifter, and the planet is on the right. The Drifter is always the one who leads. Robots generally fly from left to right and never go round in front of the traveller to block him.
- Movement on the surface is generally from left to right. The camera works along one axis of action; reverse shots stay on the same side of the axis as far as possible. "Vertical" follows the local surface normal of the planet, and the camera neither passes through the ground nor sits inside a pit wall.
- Ordinary perspective shots can start from a 40–45° FOV. Pushes and pulls move the camera and keep the FOV; a large zoom is not layered on top of a big orbit.
- A01 reveals at a fast pace, and each camera move serves only one new object. A02 is mainly tracking pans and short cuts. When the technical UI appears the camera is steady while the world and the characters keep moving; a steady camera does not mean a frozen scene. C01 keeps the real game camera and normal UI directly; only C02 has its own designed closing camera.
- Explanatory arrows: a solid line means what directly decides an action / an execution step; a dashed line means a factor's influence on an evaluation or a behaviour. The scan boundary and the work-area boundary are labelled separately and must not be mistaken for causal arrows.
- Let a key action be seen clearly before cutting. The end of a camera move slows slightly; the UI appears in turn over a steady composition while the 3D action keeps playing. Not every shot gets a transition.

`/` marks a light pause in the script and `//` a slightly longer one; these symbols are not shown on screen. Below are eight independent scripts: rehearse them at natural speed first, then fine-tune the timings inside the shots.

## A01 — 00:00–00:10 | A meeting in space

**Narrative of this block**: the Drifter finds a small planet with life on it and calls the four robots behind him to go along. The four robots use the existing Miner, Leveler, Gardener and Rigger assets and character cards.

| Shot | Time | Framing, composition and camera move | Character / world action | Cutting and sound |
| --- | --- | --- | --- | --- |
| A01-01 | 0.0–2.2s | Close-up of the Drifter, head and upper body about 45% of the frame height, placed at x=43%, y=50%. The camera is almost still, with only a very light sideways drift, and the pale paper-coloured star field is left open. | The cape and body float gently; around 0.9s his attention turns to the right, the head first and the upper body following. Do not keep the whole body spinning. | 0–0.5s keep a little ambient sound; Exploration Theme fades in. DENT can sit in the open space on the right during 0.6–2.0s and then fade out. |
| A01-02 | 2.2–4.3s | A continuous pull-back to a medium shot, with a small pan to the right / a change of heading. The Drifter shrinks from about 45% to 25% of the frame height and lands left of centre at x≈35%; the Rock planet is revealed from the right edge by the camera and ends centred at x≈72%. The planet itself does not slide sideways. | The Drifter finishes turning toward the planet. The four robots follow in turn from the left and stop behind him in two layers, their outlines apart from each other. | Continues the previous shot; the robots enter the frame about 0.1–0.15s apart and do not crowd in all at once. The background stars give only a light parallax. |
| A01-03 | 4.3–5.9s | Push in along the direction of the planet, so the planet's near surface takes about 65% of the frame with a group of crater mouths in the middle. The push settles after about 4.7s, keeping a little of the planet's curve to read the scale. | Four Facet Pebbles pop up in turn at about 4.45, 4.65, 4.85 and 5.05s, each bouncing once and settling; then they look left and right at different moments, the last one a little slower. It is not four heads nodding in sync. | These four pit-dwelling residents carry the shot of finding life at the start. The resident who asks for planting can be a different one chosen in A02 that actually likes the vegetation. A few very light pebble / bottle-cap sounds at low volume. |
| A01-04 | 5.9–7.5s | Cut back to a medium shot of the Drifter and the robots, from one side of the same axis of action. The Drifter is right of centre and the robots are at the back left; the planet's right edge stays in the background to keep the spatial relation. The camera arcs lightly, about 5–8°, then settles. | At 6.0s the Drifter turns his head to the back left and waves. The robots light up in turn and hop in reply. The Drifter greets only once; at 7.3s the front robot leans forward to gather itself and the others follow. | The overlap with the "reply" during 7.3–7.5s is the preparation for take-off, not yet flying out of frame. The wave and the lights need no big sound effect. |
| A01-05 | 7.3–8.9s (action layer) | At 7.5s cut properly to a slightly high medium-wide shot; the camera follows the robots lightly to the right, and the four flight paths are separate with all four landing spots on the near side of the planet visible. | The four robots go from the reply hop into take-off, fan out, and set off about 0.1s apart. The fan opens from behind the traveller toward the planet; it does not cross through the Drifter or the Pebbles. The ends slow, hover or touch down. | 7.3–7.5s is only the wind-up overlay on the previous shot; the real flight shot is 7.5–8.9s. Use a light, short rush of air. |
| A01-06 | 8.9–10.0s | Choose one landing spot on the near side and drop to an oblique high view of the ground, with the end of the shot lined up to A02's landing area. The other robots stay at different depths, the foreground robot sharpest. | After touching down, the robot begins its existing work action; showing the first real terrain change or tool contact is enough, and the whole reshaping need not finish in 1.1 seconds. The Drifter starts to descend toward the surface. | Use a light touchdown / tool sound to follow the flight; at 10.0s a match cut to the Drifter landing, with no extra black. |

**Live script**

> This is DENT. / You travel with a robot crew, / reshape small planets, / and meet the creatures living there.

**Key frames to deliver**: 0.0s the Drifter close-up; 4.3s the Drifter + four robots at the back left + the planet on the right; 5.9s four pits / four Pebbles; 7.5s the robots preparing to take off; 8.9s four landing spots; 10.0s the landing area that joins A02.

## A02 — 00:10–00:30 | Exploring, finding a need, asking the Gardener for help

The story the user proposed is kept whole. During 00:10–00:16 quick observation shots show the exploring; 00:16–00:30 unfolds the observation of the environment and the request for help. Pit and vegetation information show only one line of type / feature in this stretch; long reading is left to C01.

| Shot | Time | Framing, composition and camera move | Character / world action | Cutting, information and sound |
| --- | --- | --- | --- | --- |
| A02-01 | 10.0–12.0s | A match cut from the A01 landing spot to a medium shot on the ground; the camera sits about 30–40° behind the Drifter's left and keeps his whole body and the ground ahead visible. It follows the descent first, then pans along the tangent of the ground. The Drifter is at x≈38%, leaving room on the right for the direction of travel. | A light landing within 0.4s, then he walks to the right. After landing he does not stand waiting for the camera. | One light touchdown sound and two or three steps; the music stays light. |
| A02-02 | 12.0–13.6s | Cut to a side-on medium-wide shot, camera slightly low, so the pit edge can be made out. The pan speed is close to the Drifter's, keeping the pit mouth ahead of him. | The Drifter nears the pit edge, lowers his centre of gravity, jumps a small pit and lands on the far side. The jump arc is small and the landing cushion is clear. | Leave about 0.2s before take-off to see the pit and about 0.2s after landing before cutting. Do not cut away suddenly in mid-air. |
| A02-03 | 13.6–14.8s | An over-the-shoulder insert, a little shoulder kept in the foreground, the pit in the middle; a short push-in, then lock. | The Drifter looks back at the pit he has just crossed and selects its mouth. | Keep only one piece of information: the pit's type / structure, using the real information or a short post-production label. One selection sound. |
| A02-04 | 14.8–16.0s | A same-side cut to a close observation shot of the vegetation. The vegetation is at x≈60% and the Drifter's shoulder / hand on the left. The camera does not rotate, so the two looks read as one continuous action. | The gaze moves from the pit to the vegetation, which is selected and observed. | Show one vegetation name / state and turn the information off at the end. This is an observation sketch and does not ask the audience to read a whole card. |
| A02-05 | 16.0–18.5s | Cut back to a medium shot of the Drifter; the line of sight leads the camera to pan right, first seeing a working robot in the distance and then stopping on the vegetation in the foreground. Do not push and pull strongly at the same time. | The Drifter looks left and right; the distant robots keep working and an existing plant unfolds / grows, giving the feeling that the world runs by itself. | Growth can be shown compressed, without a whole forest bursting out suddenly. The last frame lets the resident appear in the direction of his gaze. |
| A02-06 | 18.5–22.0s | A medium-close two-person composition, the Drifter on the left and the resident on the right, a patch of sparse ground between them. The camera pushes in slowly about 10% and settles after 21s to be read. | The Drifter walks up; the resident expresses a need through existing actions / sound. The gaze and one short line of information lead to the sparse ground. | During 19.5–22s hold one core meaning, for example the real request "needs more plants". Real lines come first, and the live explanation fills in the meaning. Only one short exchange sound. |
| A02-07 | 22.0–24.0s | Cut to a same-side, slightly wider rule-of-thirds composition: the Drifter lower left, the resident on the right, the open ground in the middle; the camera is fixed. Room is left at the back left for the Gardener to enter. | The Drifter calls a Gardener; it enters from the back left and stops in front of the open ground between the two. The resident looks at it. | An echo of the wave in A01 but shorter. The calling cue is light and must not cover the explanation. |
| A02-08 | 24.0–27.5s | A low oblique-high medium shot with the Gardener and the target ground in frame together and the resident kept in the background. Follow one sowing / planting action first, then the camera stops. | The Gardener completes one existing planting action; a tree or existing plant asset grows from a seedling to a recognisable state. The growth is compressed in this shot. | Show only one clear planting process. If a time jump is used, use a light cross-dissolve or the small text "Time compressed"; do not let a tree appear from nowhere. |
| A02-09 | 27.5–30.0s | Cut back to a medium close-up of the resident, at an angle close to A02-06. See the reaction first, then pull back lightly so the new vegetation comes into the same frame. At the end the camera locks onto this area of the main planet. | With real rules to support it, show the satisfaction / state improving; the resident replies happily, then turns and heads for the vegetation or for its own place. The picture only needs to show it beginning to leave happily. | Add no made-up percentages. At 30s keep the world active, and the camera starts to pull back, joining B01's moving 3D generation demonstration. |

**Live script**

> Here, the traveller notices a resident needs more plants, / calls over a Gardener, / and watches the place begin to change. // I want these small encounters / to connect reshaping a planet / with getting to know the lives already there.

**Director's note**: A01 / A02 are concept cinematics. The planting request chooses a resident that really has a vegetation preference; the four Facet Pebbles in A01 are not automatically the one asking for help. If the current build does not support this kind of request / instant reply, the opening is arranged as a concept scene, and B03 / C01 use real conditions and real reactions, not taking the directed actions in the cinematic as evidence of runtime behaviour. If the 1.2s information shot proves hard to read when tested, keep only the selection highlight and one line of post-production keywords.

## Video UI and system focus

The technical parts are unified as: **a moving 3D scene made of existing game assets + animation driven by real parameters / rules + a hand-drawn-style UI**. Planets, terrain, resources, robots, residents and vegetation all keep their three-dimensional volume, materials, lighting and motion. Hand drawing is used only for sliders, labels, borders, icons, state bars and auxiliary indicators; the world is not redrawn as a pencil illustration, and no screenshot or whiteboard flowchart stands in for the technical animation.

The names, information structure, character icons and interaction feedback of the video UI correspond to the game's, with a light hand-drawn texture on that structure. Only the UI layer may have irregular strokes. This round updates the production script; it did not change the game UI or implement any new game control.

- The parameter demos keep the layout and value ranges of the current parameter controls. Size and Resources can be shown as continuous dragging; Shape and Material are discrete choices and are shown with the game's original selector / notched track. Hand drawing can trace the track and the slider's motion, but does not draw discrete options as a continuous blend.
- Beside the planet the same hand-drawn-style parameter panel stays, with the current row in the game's matching selected colour. Each time only the current parameter changes and is then reset; the 3D mesh, material and resource data really update. While a control stays for reading, the planet can still turn very slowly and the scene keeps rendering.
- The robots' display names are unified as **Miner / Leveler / Gardener / Rigger**. `Leveler` corresponds to the code's `builder`; in the film the character cards and the script use the game's display name Leveler.
- Suggested system focus: the main system keeps its original colour / full contrast; inputs and results directly related to it keep about 65–75% visual strength; unrelated systems drop to about 35–45%. These are starting points for a mock-up and are not in-game settings.
- Fading is done preferably with post-production masks, lowered saturation / contrast and a thin pale paper overlay, not by making the whole terrain semi-transparent. Surface outlines, the horizon and the interaction UI that is needed stay clear.
- Robot parts: bring out the current robot, the work area, the candidate spots and the work result; the residents, unrelated vegetation, the other three robots and the auxiliary UI are slightly paler. When switching to the next robot, exchange the emphasised object smoothly over about 0.3s.
- Resident part: bring out the resident, its information card, the environmental factor now in focus and the reaction; the robots, resource spots and other UI are slightly paler. When the Gardener is the input in this example it stays second in emphasis, and fades again once the intervention is done.
- Resident factors use dashed lines for influence; the robots' execution steps use solid lines for direct choice / action. The boundary circle of a work area is a range marker and is labelled separately.
- In the end the gameplay recording restores the full original picture and normal UI; system fading is used only for the technical display and does not change the simulation state or any resident score.

## B01 — 00:30–01:00 | Moving 3D planet generation: four parameters, five seconds each

Chapter title: **01 / Generating a planet**. The planet is always a 3D mesh with real materials, and the parameter panel uses the matching hand-drawn-style UI. The camera stays steady while the parameters are demonstrated, and the scene keeps rendering. The four parameters take a full five seconds each.

| Shot | Time | 3D scene animation and camera move | Hand-drawn-style UI |
| --- | --- | --- | --- |
| B01-01 | 30–35s | Pull back from the A02 ground and let the scene fade into the initial 3D world of the same seed; use mesh visibility to unfold from a local patch to the whole, completing a moving reveal of one generation result. The appearing is presentation animation; the geometry comes from the real generator. | Show Seed and Initial state, and the matching parameter panel fades in on the right. The whole world is not turned into a paper illustration, nor frozen into a screenshot. |
| B01-Size | **35–40s** | Camera distance, FOV and proportion are fixed; as the slider moves, 3D planets of different radius are regenerated. Size goes from small to large and the result is held for about 1s at the end, still with a slight observing rotation. The other parameters are fixed. | The Size row is emphasised and the hand-drawn-style slider is dragged, with the value read from the real configuration. There is no hand-drawn planet outline. |
| B01-Shape | **40–45s** | Size is reset, and two or three 3D shapes are switched through the real notches, keeping the real bumps and shadows. The real regeneration results are used, and the options can be briefly cross-faded; a continuous blend of forms that does not exist is not simulated. | The game's matching selector / notched track for Shape moves, and each switch corresponds to a real shape name. |
| B01-Material | **45–50s** | The base geometry, camera and lighting stay unchanged, and the 3D planet switches between two or three real materials. A slight observing rotation makes the reflections, roughness, fur or transparency visible. | The Material row is emphasised and the option names use the real names Rock / Metal / Plastic / Fur / Ice. |
| B01-Resources | **50–55s** | The base material is reset and the resource configuration changes, with the 3D resource clusters updating with the parameter. A real 3D section / clipping volume shows the interior, and the deposits stay at their real 3D coordinates; the outline of the shell and the depth relations are kept. | The Resources slider goes from low to high; a switch / marker for the resource layer is shown. Only quantities that have a basis are shown, and zero resources may stay empty. |
| B01-06 | 55–60s | The 3D clipping opening widens briefly to reveal the editable volume; then the clipping closes, the full surface is restored, and the camera pushes slowly toward the work area. The planet keeps rendering throughout. | Only the short labels Editable terrain / 3D cutaway appear, after which the UI folds away and joins the robot animation. |

**Live script**

> Each planet starts from a seed. / Size sets its scale. / Shape changes its outline. / Material changes its surface and properties. / Resources controls the mineral distribution. // These controls update the three-dimensional world. / Its editable terrain field / allows the robots to reshape the ground.

**Key frames**: 35s the initial 3D world; 40s the Size result; 45s the Shape result; 50s the Material result; 55s the 3D resource layer; 60s the real work area. Key frames are for production positioning only; the body of the finished film is rendered in 3D throughout.

## B02 — 01:00–01:40 | How the four robots work

Chapter title: **02 / Autonomous work**. Each of the four robots takes about 9 seconds: about 3 seconds of condition detection, about 3 seconds of target choice and about 3 seconds of execution and result. A moving 3D world is used throughout; candidate spots, the scan range and the actual targets are anchored to real 3D positions, and the hand-drawn style is used only for the character cards, state words and auxiliary UI. The three steps are a way of explaining and do not claim the full state machine has only three states.

| Shot | Time | Camera, emphasis and picture action | The principle / UI feedback to make clear |
| --- | --- | --- | --- |
| B02-Intro | 60–63s | A high oblique medium shot of the whole planet, with the game's four character cards in their original order and icons. First see the player set a work range once, then the Miner card becomes the focus. The other systems begin to fade lightly. | Common input: choose a role, limit a work area, start; each robot then works in a loop by its own rules. |
| B02-Miner | **63–72s** | 63–66s focus on the Miner and its work area, the scan layer revealing known resources; 66–69s the camera is steady, the candidate spots keep their 3D positions, and the UI distance indicator emphasises the nearest eligible known target; 69–72s the robot flies to the target and really digs / collects, and the volumetric terrain changes dynamically. | **Local scan → choose the nearest eligible known resource → dig / collect → detect again.** The work circle and the scan range are labelled separately; the loop-back arrow means it goes on choosing, and the line does not pose as a navigation algorithm. States such as unloading can keep their real state words and need not be covered in nine seconds. |
| B02-Leveler | **72–81s** | 72–75s a short same-side pan to a local dip, with the other roles faded. A steady high oblique view, with 3D sampling points on the ground lighting up one by one; 75–78s a UI height indicator that follows the real ground stresses the low pit / local bump; 78–81s the Leveler moves and really fills / trims, and the terrain surface updates step by step. | **Sample the surrounding ground → identify the local low pit / bump → repair and check again.** The local height reference is shown by auxiliary UI on the 3D ground, without replacing the terrain with a 2D cross-section and without an absolute horizontal plane through the whole planet. The area near protected residents / structures is not used as a work example; filling uses the real material stock. |
| B02-Gardener | **81–90s** | 81–84s the camera moves along the ground toward the planting area, with candidate spots appearing in pale grey; 84–87s the camera is steady, the UI marks for slope and spacing follow the real 3D candidate spots, and valid, gentle spots brighten; 87–90s the Gardener flies up and sows / plants, and the 3D plant unfolds and grows. | **Check the ground and spacing → choose a valid, gentler spot → plant and carry on.** The game's plant assets and real site-choice rules are used. The main example in this film is ordinary planting; Fur's shearing mode does not open a side branch within nine seconds. |
| B02-Rigger | **90–99s** | 90–93s the camera lifts to an oblique side view where heights can be compared, and a few candidate ground spots appear; 93–96s a height UI marker is shown along the local radial of each candidate, and the highest valid candidate lights up; 96–99s the Rigger moves to that spot and builds a 3D antenna, with the robot, the ground and the antenna in one frame. | **Check ground that can be built on → choose the high one among the valid candidates in the area → build an antenna.** The real height choice and buildability check are used. A finished build does not automatically mean a broadcast or the discovery of a new planet, and no automatic discovery event is played in the film out of nothing. |
| B02-Out | 99–100s | The four character cards light up together briefly and return to the shared planet picture; a light pan joins the resident area. | Closes on "the same world, different rules of judgement". No fifth robot is added. |

**Live script**

> Each robot follows its own rules. / The Miner scans for known resources, / chooses the nearest eligible target, / and excavates. // The Leveler compares nearby ground, / fills local holes, / and trims bumps. // The Gardener checks slope and spacing / before planting. // The Rigger selects suitable high ground / for an antenna. // I define their work areas, / and they repeat these decisions / as the world changes.

**Picture focus**: the four robots are brought out in turn, the other three only as a pale background. The lead's name, the operating state, the real target and the work result are always clear. The Leveler's display name follows `content/crew.ts`, and the code path is still `systems/builder.ts`.

## B03 — 01:40–02:10 | Resident response: let the other systems step back

Chapter title: **03 / Residents respond**. At the start the resident, its home and the condition card are restored to full contrast; the robots, the resource overlay and unrelated UI fade. The main example continues with the vegetation factor.

| Shot | Time | Composition, camera move and order of emphasis | Picture / information |
| --- | --- | --- | --- |
| B03-01 | 100–106s | One short pan along the ground to find the resident, a fixed medium-close shot, the resident right of centre and the condition card in the open space on the left. The dwelling and the surrounding plants keep normal contrast, and the distant robots fade. | Play the resident's current real behaviour; the card matches the game's resident information in structure, icons and state words. |
| B03-02 | 106–115s | The camera is steady while the resident keeps moving; Material, Shelter, Disturbance, Neighbours and Plants are emphasised in turn in the hand-drawn-style condition panel, the auxiliary dashed lines belonging to the UI. After that only Plants stays in focus and the other items turn paler. | After the overview of factors, only one variable is tracked. Hand-drawn-style labels and state bars explain the principle, and values, expressions and world changes stay matched in real time. |
| B03-03 | 115–122s | Keep the same camera; the Gardener, as a temporary second emphasis, completes the planting; the resident, the added plants and the condition card are the main focus. The other systems stay pale. | The plant change is connected by a dashed line to the matching evaluation item; show the actual state update, and mark the rate if the wait needs to be sped up. |
| B03-04 | 122–130s | The Gardener fades again, keeping the resident and plants at full contrast. Lock the shot to see the real response first, and pull wider lightly in the last three seconds. At the end all layers gradually return, as a transition into the comparison part. | Show real observable changes in comfort / mood / movement and so on, without pre-filling a satisfaction percentage. |

**Live script**

> Residents have their own preferences. / I bring their surroundings into focus: / material, shelter, disturbance, neighbours, and plants. // Here, more planting changes one condition. / The resident's actual response / shows how that change matters. / Different species give these conditions different importance, / so the same intervention can lead to different responses.

## B04 — 02:10–02:30 | Five planets from real seeds

Chapter title: **Different beginnings, different outcomes**. Five really generated 3D planets are laid out on a paper-white background, all five kept in real-time rendering with a very slow observing rotation in the same direction. The samples are picked from the game and cover differences in size, shape and material; the five actual surfaces Rock, Metal, Plastic, Fur and Ice are covered first. The five instances here are samples still to be recorded, and no invented seed numbers are filled in.

| Shot | Time | Composition, camera move and order of lines | Picture / information |
| --- | --- | --- | --- |
| B04-01 | **130–137s** | A fixed paper-white picture with five planets in a row, their centres suggested at x=12%, 31%, 50%, 69%, 88%, y≈48%. During 130–132s they appear in turn and are then held in full until 137s. Camera and lighting are the same baseline; the five 3D models rotate very slowly in sync, so materials and volume stay visible; the models do not turn into flat cards. | Use one common world scale and keep the size differences; the largest sample must fit its slot. Under each, show the real seed and the material name. The sample must include different sizes and several shapes, not just one sphere recoloured. |
| B04-02 | 137–145s | Bring out the main planet from the five 3D samples and cut to its real initial state and its state after reshaping, two 3D states side by side with the same scale, lighting and a synchronised slow rotation. The UI labels Before / After and about 2s is kept at the end for comparison. | Do not confuse a starting seed variant with the player's reshaping. The hand-drawn-style UI marks only one or two places that really changed; both sides keep rendering in 3D. |
| B04-03 | 145–150s | The comparison UI labels fade out and the moving 3D main planet is kept. A clean cut enters the normal gameplay recording, and from 150s the game's own camera and UI are kept. | No extra free-camera animation is designed for C01; the technical display ends here. |

**Live script**

> These five planets come from real seeds. / Their sizes, shapes, and materials differ. // Playing then creates another kind of variation. / Here is one planet before and after the robots' work. / Shared rules produce different worlds / and different results over time.

## C01 — 02:30–03:20 | The full play experience: a direct gameplay recording

This part uses real gameplay screen recordings throughout, with the normal game camera, UI, state feedback and existing sound effects. The hand-drawn-style UI overlays, the system fading and the parameter panel demos of the technical parts are all removed. The table below is a suggested rhythm for choosing material, and does not ask for shots to be redone or a cinematic to be arranged.

| Time | Real gameplay recording content | Cutting rhythm |
| --- | --- | --- |
| 150–158s | A normal landing, or exploring already on the ground; keep the normal view and control feedback. | Start with one clear movement, and do not record long loading / menu waits. |
| 158–166s | Look at the real information of a pit, a plant or a resident. | Once the information is open, operate steadily and leave key content at least 3s to read. |
| 166–177s | Choose a robot, set a work range, start the task. | Keep the full input and feedback; cut only repeated attempts and redundant waiting. |
| 177–190s | Watch the robot's real work, the plant changes and the resident activity. | Mark the rate when waiting is compressed; add no post-production directed action. |
| 190–200s | Keep walking, interacting or observing the result, ending on a frame of the traveller on the ground. | Keep the last 2s as steady as possible, to match the closing scene of C02. |

**Live script**

> This is the game as it is played. / I explore, inspect the world, / and give the robots a task. // Their work continues while I move around. / I can check the residents, / observe what has changed, / and decide what to do next.

The script can be finished while operating, leaving a few seconds to hear the game's sound. If the recorded order varies a little, the internal cutting follows the real content; no interaction that does not exist is added to fit the script.

## C02 — 03:20–03:30 | Ending: from floating to staying

An echo of the opening: at the start the Drifter floats in space, and at the end he is already standing on the planet he helped change, together with the residents and robots. Only the ending uses a small, separately arranged cinematic, and the pure-recording nature of C01 is unchanged.

| Shot | Time | Camera position, movement and goal | Character / scene and caption |
| --- | --- | --- | --- |
| C02-01 | **200–202.5s** | A cut matched to the character's heading in C01's last frame. The camera is a low medium shot behind the Drifter's left, his shoulders and back left of centre, with his line of sight passing over him to new plants, a resident and a robot still working. First a small tilt up. | The Drifter stops and lifts his head lightly to look at the stars; the resident keeps moving lightly and the robots keep their existing work. Existing standing / observing actions can be used, and no required sitting or special interaction is added. |
| C02-02 | **202.5–206.5s** | Rise first along the local surface normal, then back away outward, gradually revealing the full curve of the planet. FOV is kept and the look-at moves smoothly from near the traveller to the planet's centre; the camera does not pass through the ground and makes no 360° rotation. At the end the planet sits at x≈68%, y≈58% with open space on the left. | The traveller shrinks from a clear character to a small figure on the planet's surface; a few places of work or vegetation can be seen, and the paper-coloured star field opens out around. At 205s the DENT title slowly appears on the left. |
| C02-03 | **206.5–210s** | The pull-back slows to a stop. Keep the composition of the planet on the right with open space on the left; keep only the scene's own very light motion. It ends at 210s with no extra tail. | On the left, fixed: Dingran Dai · Cornell Tech · MSIS '27; below it Exploration Theme · Music by Cleyton Kauffman. From 207s the music fades out over three seconds. The full sources of material still go in the video description / project credits. |

**Live script**

> DENT is about shaping a world, / and finding your place among the lives within it.

**Ending key frames**: 200s the traveller on the ground matched in the same direction; 202.5s the traveller in the same frame as the resident / vegetation; 206.5s the full planet on the right and the title on the left; 210s the composition held to the end. The final picture stresses "staying here", and avoids the traveller leaving the planet again, which would weaken the link between the beginning and the end.

## Delivery of the moving 3D technical animation and the hand-drawn-style UI

- For each shot record separately: film time, camera start and end, look-at object, the main subject's share of the screen, key times of the action, and the end composition.
- Key-frame position and heading separately, and make the look-at target move smoothly too. When changing subject, use a cut or a smooth transition, never an instant jump of heading.
- For each shot output start / middle / end key frames, then do the action; several shots share A01's planet, landing spots, characters and plant positions.
- The scene keeps the game's 3D materials and the paper-coloured star field / background. Only the UI uses dark-grey hand-drawn outlines and low-saturation accent colours; at 1080p the line width is about 3–4 px. Chapter titles are about 44–52 px and labels about 30–36 px.
- While the UI explains, the technical camera stays steady and the moving 3D scene keeps running. Controls, labels and state bars appear in turn, leaving time to read. Arrows of UI influence use dashed lines and direct decision / execution uses solid lines; the scene as a whole is not frozen into a drawing canvas.
- The technical body reuses the game's generation, site-choice, work and resident systems, and the cinematography timeline arranges the shots, the parameter demos and the focus fading. Exact UI uses vector / interface components and key frames that read the real state; all planets, candidate spots, actions and results are still in the 3D scene.
- If a compressed World Systems replay is used, it is still marked Illustrative model; a 3D section is marked 3D cutaway. Rules and data sources must correspond to the real code. This document changes the animation script; it did not generate animation or run the game.

### Input template for block-by-block animation

For each segment give the production tool: character / world reference images, the start key frame, the end key frame, this table's row of time and action, and the shared constraints below. Do not squeeze a complex 30s shot into one generation with no reference.

> Use the supplied DENT scene assets and reference frames. Preserve the pale paper-coloured star field, existing character silhouettes, rock material, crater positions, and relative scale. Follow the shot's specified camera start, end, look-at target, screen composition, and timed actions. Animate only the actions specified for this shot. Keep screen direction and spatial continuity with the neighbouring shots. No extra robots or creatures, no new user interface, no invented statistics, no camera passing through terrain. Hold the specified end composition for editing. Add labels in post-production.

Additional constraints for all technical animation:

> Keep the world fully three-dimensional and animated throughout every technical segment. Use the existing DENT meshes, materials, lighting, procedural generation, robot logic, and resident behaviour. Hand-drawn styling applies only to UI: sliders, panel borders, icons, labels, state indicators, and auxiliary markers anchored to 3D objects. Parameter changes update actual 3D geometry, materials, and resource distributions. Keep camera motion restrained while UI is read, but never freeze the world into a screenshot, pencil illustration, whiteboard diagram, or 2D cross-section. Use actual 3D clipping for any cutaway. Five-seed comparisons remain live 3D renders. Preserve the game UI names and information structure. No invented statistics or decorative equations.

## Recording / arrangement preparation

1. Pick one main planet and save its real initial and reshaped world states / 3D mesh data for the moving comparison, without using screenshots as the body of the technical animation; pick four more real seeds and record their configurations, for the five 3D instances to compare.
2. In A01 set the Drifter, the four robots, the four pits and the four Pebbles; make sure the landing spots and flight paths do not block the residents or the traveller.
3. In A02 pick a requesting resident who really has a vegetation preference, and fix the open ground, the side the Gardener enters from and the plant positions. The information insert shows only one line.
4. Record each of the Miner, Leveler, Gardener and Rigger's real detection, choice and work result, and one resident's conditions before and after an intervention; the results of B03 and C01 follow what is recorded.
5. C01 uses real gameplay recordings and the normal UI throughout; leave card reading at least 3s, cut only repeated operations and waits, and mark any speed-up. System fading and the hand-drawn-style explanatory UI are used only in the B parts.
6. Rehearse the English script in eight blocks. If it needs compressing, cut decorative pauses and repeated actions first, and do not squeeze out the card-reading time or the cause between planting and reaction.

## Music and mix

**Chosen track: Exploration Theme — Cleyton Kauffman**

- Use the file already in the repo: `music/reserve/exploration-theme.ogg`.
- Artist website: https://soundcloud.com/cleytonkauffman
- The whole film keeps this music, letting real footsteps and the sounds of the robots and residents carry the characters' personality.
- Cut it to 210 seconds from the real audio length and its phrases; if it must be lengthened, cross-fade at a suitable phrase boundary. This script has not listened to the source file and names no song time points that have not been checked.

| Video time | Music arrangement |
| --- | --- |
| 00:00–00:30 | Fade in slowly over the first 3–4 seconds, keep the volume light, and build the atmosphere of the world first. |
| 00:30–02:30 | The same track continues; take the opening loudness as the reference and lower it about 4–6 dB as a starting point, to leave room for the technical explanation. |
| 02:30–03:20 | Rise slowly back to near the opening loudness; keep the footsteps and the sounds of the robots and residents, leaving moments where nobody speaks. |
| 03:20–03:30 | The ending keeps a light volume, with a three-second fade-out from 03:27 and the end at 03:30. |

The relative volumes are only a starting point for cutting, to be adjusted to the original source and the live playback volume. If the screen recording already contains this game BGM, keep only one music track when cutting, to avoid layering; record the game sound effects separately where possible.

Video description / full credits:

> Exploration Theme
> Music by Cleyton Kauffman
> Artist website: https://soundcloud.com/cleytonkauffman

Short line for the end card: Exploration Theme · Music by Cleyton Kauffman.

The music credit uses the information the user provided; licence information follows the matching record already in the repo.

Other sounds keep the game's existing low-volume style: footsteps and the exchanges of robots and residents stand out only slightly in their own shots; the bird's-eye views stay very light. Library and AI-generated sounds are recorded in the existing Audio credits by their real source, and no tool names or licences are invented.

## Sources for the technical check

- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/world/planet.ts : seed hashing, independent configuration, shape field, fractal noise.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/miner.ts : local scanning, eligible known targets, nearest first, continuous state updates.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/migration.ts : species weights, material, home validity, disturbance, neighbours, plants and comfort updates.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/docs/briefs/world-systems-implementation.md : how World Systems really reuses the game and where the Illustrative model's arrangement ends.

- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/content/crew.ts : the four display names in the game; Leveler corresponds to builder.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/builder.ts : local ground sampling, protection checks, filling / trimming.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/gardener.ts : the planting robot's duties.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/rigger.ts : the antenna robot's duties, choosing valid high ground.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/placer.ts : the Gardener's slope choice and the Rigger's height choice, sharing the buildability check.
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/content/surfaces.ts : the five actual surfaces Rock / Metal / Plastic / Fur / Ice.

The repository's design.md has some passages that mix old settings with new state. The theme of this film follows the confirmed "explore, reshape, get to know the residents", and does not take up the old corporate-satire or horror storyline again.
