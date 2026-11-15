# Tiny Dent — System Overview redesign

Planned web experiment for [D-079–D-081](decisions.md#d-079--prototype-a-precision-instrument-system-overview). Use the live 3D overview as the baseline. The [original System view brief](system-view-brief.md) provides design history and the [decision log](decisions.md#d-074--layered-space-behind-the-planet-and-finer-distant-worlds) records the current paper palette.

## First pass

1. Capture the same game seed, camera angle and focused planet for each comparison.
2. On the paper background, try thin orbital arcs and target brackets. Use line weight and spacing to distinguish inactive routes, the active world and the focused destination. Keep the planet name and travel cue readable at a glance.
3. Apply the same layout to a near-black background. Retune line and text contrast first so the background comparison uses the same information hierarchy.
4. Run the existing focus and hold-to-travel flow on each version. Check that route lines and selection marks remain distinguishable when several planets are visible.

## Creature fit

Review the overview at normal scale and check actual creature models in the existing views where they are visible. Use the same specimens and framing for both palettes. Include a land resident such as Drillhead and an aquatic resident such as Glassfin where available.

| Check | What to look for |
| --- | --- |
| Silhouette | The creature is recognizable at ordinary viewing size and reads against terrain or water. |
| Contrast | Terrain, orbital lines and status indicators do not obscure the creature or its marker. |
| Interaction | Hover, focus and status remain legible where the current view exposes them. |
| Fit | The models, cards and readouts feel like parts of the same world. |

Record screenshots and any changes to silhouette, material, lighting or UI contrast that would help. Add model changes to [P4](roadmap.md#p4--creature-redesign). A species that the overview does not render can be reviewed in the closest existing view with a comparable background.

## Choose a direction

| Result | Next step |
| --- | --- |
| Dark fits alongside paper | Try the dark palette as a night state. Test the timed transition for continuity and readability. |
| Dark works on its own, but the two looks clash | Review dark as a distinct visual direction before expanding its scope. |
| Dark weakens navigation, creature readability or the world's identity overall | Drop the dark pass. Keep any linework that improved the paper version. |

Save the comparison screenshots and the rationale in the next decision entry. The first session ends with a paper-linework pass, a dark comparison and a creature fit review.
