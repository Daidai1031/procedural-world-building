[Tiny Dent](../README.md) · [Contents](README.md)

# Design process

[Robot studies](https://worldbuilding-guidebook.web.app/design/robot-design-choices.html) · [Drifter rig](https://worldbuilding-guidebook.web.app/design/drifter-rig-nodes.html) · [All boards](../tiny-dent/docs/boards/)

## Visual design

<img src="media/weekly/week06_component_board.jpg" alt="Component board: five rounds of visual options at game scale" width="45%" align="right">

- **Robots, terrain, atmosphere.** Chosen on a [component board](../tiny-dent/docs/boards/component-board.html): five rounds of options, each a 3D model at game scale. Result: voxel-orb robots told apart by silhouette, contour-line terrain, a point-cloud sky, one palette file.
- **Residents.** Nine procedural body studies first, then five clay residents ([clay field guide](../tiny-dent/docs/boards/creatures-clay.html)).
- **The Drifter.** Built from an original turnaround sheet and rigged at its pivots ([rig viewer](../tiny-dent/docs/boards/drifter-rig-nodes.html), [online](https://worldbuilding-guidebook.web.app/design/drifter-rig-nodes.html)).
- **Interface.** Paper and stamps ([UI spec](../tiny-dent/docs/ui-spec/ui-spec.md)).

<br clear="right">

[![Drifter rig viewer: joint hierarchy, character preview and rotation controls](media/design/drifter_rig_viewer.webp)](https://worldbuilding-guidebook.web.app/design/drifter-rig-nodes.html)

## Sound design

Warm, quiet, a little whimsical. The music stays in the background and leaves room for the residents and for silence.

- **Music by scene and by planet.**

  | Where | Track |
  | --- | --- |
  | Title and setup | Tranquility Base |
  | Departure | Infinite Perspective |
  | Travelling in space | Vaporware |
  | Rock · Metal · Plastic · Fur · Ice planet | KitFit Theme · Tetra · Curious Critters · Lazy Day · Kalimba Relaxation (then Icy Realm) |

  Tracks fade out before the next fades in, and the music dips while a resident is talking.
- **Residents.** No words. All five species share six short clips for moods (content, curious, happy, greeting, unhappy, sad); each species adds its own body sound: pebble steps, springs, clattering caps, wool, crystal chimes.
- **Materials.** Digging sounds are synthesized live, one voice per material.

Details: [music design](../tiny-dent/docs/audio/background-music-design.md), [creature audio](../tiny-dent/docs/audio/creature-audio-design.md), [audio credits](../tiny-dent/public/audio/CREDITS.md).

## References

| Reference | What we took | Where we differ |
| --- | --- | --- |
| *Astroneer* | Small, fully editable volumetric planets that still read as toys | The player mostly delegates to robots instead of digging |
| *Slipways* | A star system read as a graph of planets and routes | Every node is a planet you can walk on and reshape |
| *The Little Prince* | A planet small enough to care for, one change visible from space | — |
| Rock creatures and stones | The residents’ personalities and the faceted ground | — |

<p>
  <img src="media/reference/ref_astroneer.jpg" alt="Astroneer: a base on a faceted, colourful planet" width="49%">
  <img src="media/reference/ref_slipways.jpg" alt="Slipways: planets joined by trade routes" width="49%">
</p>
<p>
  <img src="media/reference/ref_little_prince.jpg" alt="The Little Prince on his small planet" width="49%">
  <img src="media/reference/ref_rock_creatures.jpg" alt="A sheet of small rock creatures" width="49%">
</p>

*Images used for reference only: Astroneer © System Era Softworks; Slipways © Beau Jarrett / Kitfox Games; The Little Prince, Starcatcher edition, © Succession de Antoine de Saint-Exupéry (POMASE), licensed through LPP612 and Medialink, 2024; rock-creature sheet signed “KEDO”.*

## Game documents

[Design](../tiny-dent/docs/design.md) · [Specification](../tiny-dent/docs/spec.md) · [Procedural system](../tiny-dent/docs/procedural-system.md) · [Decisions](../tiny-dent/docs/decisions.md) · [Roadmap](../tiny-dent/docs/roadmap.md) · [Tuning](../tiny-dent/docs/tuning.md) · [Content](../tiny-dent/docs/content.md)
