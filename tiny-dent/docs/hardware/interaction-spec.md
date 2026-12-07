# Tiny Dent — Console Interaction Spec

This file separates the earlier accepted console concept from the current minimal hardware prototype. See [physical-console.md](physical-console.md) for the hardware inventory, wiring, firmware, test record and physical layout direction.

## 1. Earlier accepted concept: four role knobs (D-076–D-078)

The accepted November concept uses a Manual / Autopilot mode switch and four role controls:

| Knob | Manual | Autopilot |
| --- | --- | --- |
| M · Miner | Miner work-area size | Target Miner count |
| B · Builder | Builder work-area size | Target Builder count |
| G · Gardener | Gardener work-area size | Target Gardener count |
| R · Rigger | Rigger work-area size | Target Rigger count |

The rules below describe that earlier four-knob concept. They remain in the decision history and are not yet replaced by the minimal V1 bench prototype.

- Mode toggle chooses the Manual or Autopilot control mapping. Show the mode and the active value type on the TFT and in the web prototype.
- In Manual, a turn adjusts only the matching role's work area and updates its preview when available. For the prototype, store a size per role and show the preview for the role being adjusted. Use the current work-area geometry and decide bounds and step size during the web test.
- In Autopilot, a turn adjusts only the matching role's target count for the current planet. Show requested counts separately from the running crew. Use the existing web workflow to apply a crew configuration in the first prototype. A dedicated Execute / Hold button and any pause semantics are follow-up design questions.
- For the prototype, keep each set of values when switching modes. Refresh the displayed values from the game when changing planets or reconnecting. A mode switch selects the mapping and does not submit a crew configuration or perform a terrain action.
- Try joystick focus between planets in System Overview and orbit camera movement in Orbit. Leave precise Manual aiming open until those two mappings have been tested.
- Route physical and on-screen inputs through the same game actions. On disconnect, stop taking console input and keep the web controls usable. On reconnect, synchronize mode and displayed values before forwarding new knob turns.

## 2. Accepted interaction design: D-129

**Status:** the control behavior below is accepted. The physical inputs are bench-tested as noted below, but the browser-to-game mapping has not yet been implemented or playtested.

### 2.1 Default state and sidebar toggles

- **World Focus is the default.** Both sidebars are collapsed when the game starts and after leaving a sidebar.
- Grove Button 1 opens the left sidebar. Pressing Button 1 again while it is open closes it and returns to World Focus.
- Grove Button 2 opens the right sidebar. Pressing Button 2 again while it is open closes it and returns to World Focus.
- Only one sidebar can be open at once. If the left sidebar is open, Button 2 switches directly to the right sidebar; if the right sidebar is open, Button 1 switches directly to the left sidebar.
- No additional Back button is needed for the sidebar flow.

### 2.2 Joystick is the primary navigator

| Focus state | Joystick X/Y | Joystick push |
| --- | --- | --- |
| World Focus · surface | Move the Drifter | Contextual interaction with the world / resident / current prompt |
| World Focus · orbital | Navigate the orbital observation / camera direction | Contextual selection or interaction where supported |
| Left Sidebar Focus | Move a free virtual cursor inside the left sidebar | Activate the control under the cursor |
| Right Sidebar Focus | Move a free virtual cursor inside the right sidebar | Activate the control under the cursor |

The sidebar cursor is free-moving, not a sequential focus list. When either sidebar is open, the UI captures Joystick movement and push input; those inputs must not also move the Drifter or rotate the world. Closing the sidebar returns the Joystick to World Focus.

### 2.3 Rotary Encoder and Grove Button roles

| Input | Accepted role |
| --- | --- |
| Grove Button 1 | Toggle left sidebar open / closed; switch from right sidebar to left |
| Grove Button 2 | Toggle right sidebar open / closed; switch from left sidebar to right |
| Rotary turn | Secondary precision input: scroll or finely adjust the currently focused/selected value |
| Rotary push | Enter or confirm value adjustment where the active control supports it; exact per-screen behavior is to be playtested |

Joystick remains the primary way to point at and choose controls. Rotary is supplementary; it must not become a competing primary cursor.

### 2.4 Slide Pot: context-sensitive control

The B10K Slide Pot changes its function according to the active gameplay context:

| Active gameplay context | Slide Pot function | Direction |
| --- | --- | --- |
| Manual Work | Work Range of the currently selected robot | Left = smaller; right = larger |
| Auto / Orbital | Precise planet rotation | Slider position maps to the chosen rotation control range |
| Landed / Surface | Camera zoom, equivalent to mouse-wheel zoom | One end zooms in; the other zooms out; confirm direction during playtest |

Manual Work and Landed / Surface are mutually exclusive active contexts; the slider never has to control both at once. On a context change or robot selection change, use **soft takeover**: do not jump the in-game value to the physical slider's current position. Wait until the physical slider reaches or crosses the currently displayed target, then resume control.

**Calibration status:** the B10K was separately tested on GPIO4 and produces changing ADC values. Endpoint calibration was intentionally deferred. Use the current raw/normalized stream provisionally; filter small ADC noise and revisit endpoint calibration only if the game interaction needs more precision. Do not treat the current normalized value as a verified 0–100% mechanical calibration.

### 2.5 World focus and control priority

1. If a sidebar is open, sidebar focus has priority over world movement for the Joystick.
2. If no sidebar is open, the active game context determines the Joystick's world behavior.
3. The active gameplay context determines the Slide Pot assignment: Manual Work, Auto / Orbital, or Landed / Surface.
4. The mouse and keyboard remain available. Physical inputs and on-screen controls must call the same game actions rather than implementing separate gameplay rules.
5. On disconnect, ignore physical input and keep mouse/keyboard controls usable. On reconnect, synchronize the active context, open sidebar, cursor position, selected robot and current parameter values before forwarding new input.

### 2.6 Current hardware verification

**Bench status (2026-12-01):** Joystick, Rotary Encoder and Grove Dual Button were read together by one CircuitPython program on the YD-ESP32-S3 N16R8. The integrated output confirmed Joystick X/Y and push, Rotary position and push, and independent Grove Button 1 / Button 2 press-release events. The 45 mm B10K slide potentiometer separately passed an ADC test on GPIO4 using analogio.AnalogIn(board.GPIO4).

**Not yet verified:** the combined JSON-stream firmware, browser serial stream with all inputs, sidebar cursor behavior, actual game actions, context-sensitive Slide Pot mappings, soft takeover, and disconnect/reconnect behavior.

## 2.7 Gap fill and connection: D-130

[D-130](../decisions.md#d-130--fill-the-consoles-mapping-gaps-show-the-connection-and-the-active-input-source-in-the-top-bar) adds what D-129 left unmapped. The mappings are proposals to playtest; none is verified on the hardware.

| Context | Joystick X/Y | Joystick push | Rotary turn | Rotary push | Slide Pot |
| --- | --- | --- | --- | --- | --- |
| System view | Flick: focus the nearest world in that direction | **Hold**: hold to travel (or return home) | Step the focus through the known worlds | Enter the view; clear the focus; leave it | Zoom |
| Orbit, Manual / Auto | Turn the planet | **Hold**: land on the middle of the view, or the nearest standable ground. **Two quick pushes**: go out to the System view. (No input yet for dig, add, flatten, scan or placing a robot.) | Brush size | To be decided | Turns the planet by how far it moves (Manual Work: see the naming note in D-130) |
| Surface | **Walks** the Drifter (direction = the way, push = the pace, all the way = hurry) | Contextual interaction; **two quick pushes** go back to orbit | Look around (to try) | Jump (to try) | Camera zoom |
| Sidebar, dialog or overlay | **Snaps** from control to control (held: keeps stepping) | Activate | Change the value under the cursor (a slider step, a crew count) or scroll | Confirm | In a sidebar: the work area of the robot under the cursor, (soft takeover). The Rotary also turns the pages of the resident manual, and sets a crew count. Button 2 closes a card in front |

- **Button 1 (white) is yes, Button 2 (black) is no (D-130).** With nothing open, Button 1 opens the left sidebar and Button 2 the right one. With a sidebar or a card open, Button 1 confirms the control under the cursor and Button 2 puts away the card, else closes the sidebar.
- Autopilot is reached with Button 1, the cursor and a push on the Mode switch and the Autopilot lever. The cursor must send pointer down, move and up, not only a click.
- **Top bar:** a console icon beside Settings shows the connection (unsupported, not connected, connecting, connected, no data, error) and connects on click. The active input source (mouse or console) is detected from the last device used and switches the cursor and the hint line; it is not a setting.
- **Connection:** a granted port reopens on page load; the firmware repeats `hello` every 2 s; no packet for 1 s is "no data"; every reconnect drops the first rotary delta, releases held buttons and restarts slider soft takeover.

## 3. USB serial JSON prototype

A first transport prototype has been committed:

- Firmware candidate: `tiny-dent/hardware/circuitpython/dent-console-v1/code_serial.py`
- Browser monitor: `tiny-dent/public/console-monitor.html`
- Packet format: one newline-delimited JSON object, with `type: "hello"` at startup and every 2 s after that (D-130), and `type: "input"` for subsequent samples. Input packets contain joystick axes/push, rotary position/delta/push, Grove view/action button states, slide-pot raw/normalized values, and basic I²C health flags.
- Target send interval: 50 ms (20 Hz).

This is a proposed transport implementation, not a verified hardware/browser connection. The next check is to run the candidate firmware on the ESP32-S3, open the monitor in Chrome/Edge on localhost or HTTPS, grant access to the USB serial port, and verify that every control updates. Do not overwrite the known-good `code.py`; copy the candidate to the board as `code.py` only for this test and keep a backup.

## 4. Hardware event vocabulary for the future bridge

These are suggested event names for the browser/device bridge, not implemented messages:

| Physical event | Suggested event |
| --- | --- |
| Joystick axes | `joystick.move` |
| Joystick push | `joystick.press` / `joystick.release` |
| Rotary change | `rotary.delta` |
| Rotary push | `rotary.press` / `rotary.release` |
| Grove Button 1 | `button.view` |
| Grove Button 2 | `button.action` |
| Slide Pot value | `slider.value` |
| Status-light command | `status.set` |

The bridge should normalize raw joystick values (0–1023) around the measured centre, apply a configurable dead zone and report direction/speed rather than forwarding noisy raw samples. Rotary input should be sent as deltas, not as an ever-growing absolute position. Button events should be debounced and include press/release transitions.

## 5. Prototype checks

### Hardware checks — passed on 2026-12-01

- [x] I²C scan finds Joystick `0x20` and Rotary Encoder `0x36` together.
- [x] Joystick X/Y move through the observed 0–1023 range and return near centre.
- [x] Joystick push reports `PRESSED` and `RELEASED`.
- [x] Rotary position changes in both directions.
- [x] Rotary push reports `PRESSED` and `RELEASED`.
- [x] Grove Button 1 reports independent press/release events.
- [x] Grove Button 2 reports independent press/release events.
- [ ] Run a 3–5 minute reliability test with repeated and overlapping inputs.
- [x] Test the B10K slide potentiometer separately on GPIO4 ADC; values changed with slider position.
- [ ] Bench-test the new `code_serial.py` JSON firmware with all inputs, including the slide pot.
- [ ] Select and test the RGB status light.

### Game integration checks — not yet done

- [ ] Choose and implement the USB/browser transport.
- [ ] Test surface movement and orbital control without keyboard/mouse.
- [ ] Test view switching and contextual action without ambiguous side effects.
- [ ] Test rotary selection, confirmation and parameter adjustment.
- [ ] Verify physical and on-screen controls call the same game actions.
- [ ] Disconnect/reconnect without stuck buttons, stale rotary deltas or unexpected parameter jumps.
