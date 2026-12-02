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

## 2. Current minimal hardware prototype V1

**Bench status (2026-12-01):** Joystick, Rotary Encoder and Grove Dual Button have each been tested individually and then read together by one CircuitPython program on the YD-ESP32-S3 N16R8. The integrated test output confirmed all seven channels. The 45 mm B10K slide potentiometer has separately passed an ADC test on GPIO4 using `analogio.AnalogIn(board.GPIO4)`. A new combined JSON-stream firmware candidate now includes it, but that candidate has not yet been bench-tested on the board.

The following is a proposed game mapping for the next interaction test. It is not yet an accepted control specification:

| Input | Proposed game role | Open question |
| --- | --- | --- |
| Joystick X/Y | Surface: move the Drifter. Orbital view: rotate or navigate the planet/camera | Which axis controls which direction, and what sensitivity/dead zone feels right? |
| Joystick push | Context shortcut or focus action | Is this useful, or should the push be left unused? |
| Rotary turn | Move through the current menu/selection or adjust the focused parameter | How should selection and value-adjustment modes be distinguished? |
| Rotary push | Confirm the highlighted choice | Should confirmation also start a robot job, or should execution remain a separate action? |
| Grove Button 1 | Switch orbital / surface view | Should this be a tap action only, with no long-press variant? |
| Grove Button 2 | Contextual action: interact, land or execute depending on the current screen | Which contexts are safe and unambiguous? |
| 45 mm B10K slide potentiometer | Direct work-range adjustment for the selected robot | GPIO4 ADC test passed; calibrate endpoints and implement soft-takeover before controlling a selected robot |
| RGB status light | Ready, working, waiting, attention and error feedback | Confirm LED type, brightness and final meanings |

The first physical prototype should keep the input vocabulary small. The two Grove buttons and Rotary push already provide three discrete actions; add a third Back / Cancel button only if a usability test demonstrates that Back is otherwise difficult to reach.

### Suggested interaction principles

- Use context-sensitive controls, but keep each physical control's meaning stable within a screen.
- Avoid making the player memorize multi-click combinations.
- Treat a long press as a deliberate destructive or high-consequence action only when the game needs protection from accidental activation.
- A physical input must trigger the same game action as its on-screen equivalent; do not fork gameplay rules for hardware.
- On disconnect, ignore physical input while leaving keyboard/mouse controls usable. On reconnect, synchronize current mode, selected item and parameter values before accepting new input.
- For an absolute slider, use soft takeover or another explicit handoff so changing the selected robot does not cause its work range to jump unexpectedly.

## 3. USB serial JSON prototype

A first transport prototype has been committed:

- Firmware candidate: `tiny-dent/hardware/circuitpython/dent-console-v1/code_serial.py`
- Browser monitor: `tiny-dent/public/console-monitor.html`
- Packet format: one newline-delimited JSON object, with `type: "hello"` once at startup and `type: "input"` for subsequent samples. Input packets contain joystick axes/push, rotary position/delta/push, Grove view/action button states, slide-pot raw/normalized values, and basic I²C health flags.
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
