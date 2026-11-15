# Tiny Dent — Console interaction spec

Planned behavior for [D-076–D-078](decisions.md#d-076--an-optional-physical-command-console). See [physical-console.md](physical-console.md) for the panel and parts.

| Knob | Manual | Autopilot |
| --- | --- | --- |
| M · Miner | Miner work-area size | Target Miner count |
| B · Builder | Builder work-area size | Target Builder count |
| G · Gardener | Gardener work-area size | Target Gardener count |
| R · Rigger | Rigger work-area size | Target Rigger count |

## Input behavior

- Mode toggle chooses the Manual or Autopilot control mapping. Show the mode and the active value type on the TFT and in the web prototype.
- In Manual, a turn adjusts only the matching role's work area and updates its preview when available. For the prototype, store a size per role and show the preview for the role being adjusted. Use the current work-area geometry and decide bounds and step size during the web test.
- In Autopilot, a turn adjusts only the matching role's target count for the current planet. Show requested counts separately from the running crew. Use the existing web workflow to apply a crew configuration in the first prototype. A dedicated Execute / Hold button and any pause semantics are follow-up design questions.
- For the prototype, keep each set of values when switching modes. Refresh the displayed values from the game when changing planets or reconnecting. A mode switch selects the mapping and does not submit a crew configuration or perform a terrain action.
- Try joystick focus between planets in System Overview and orbit camera movement in Orbit. Leave precise Manual aiming open until those two mappings have been tested.
- Route physical and on-screen inputs through the same game actions. On disconnect, stop taking console input and keep the web controls usable. On reconnect, synchronize mode and displayed values before forwarding new knob turns.

## Prototype checks

- Turn each knob once in each mode and verify that only the corresponding role and parameter change.
- Switch modes twice and verify both sets of values are preserved. Navigate to a different planet and check that the displayed configuration matches the active planet.
- Check that Manual size changes are visible in the work-area preview and that Autopilot target edits are visible before applying them.
- Disconnect and reconnect the console while turning a knob. Verify that the web controls remain usable and that reconnecting does not replay stale turns.
