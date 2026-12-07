# Tiny Dent — Physical Command Console

> **Current status (2026-12-01):** the Joystick, Rotary Encoder and Grove Dual Button have passed an integrated CircuitPython bench test. The 45 mm B10K slide potentiometer has also passed a separate ADC bench test on GPIO4 using temporary clip leads; it is not yet included in the combined firmware loop. Browser/game integration, status light and enclosure remain to be built.

This is the hardware record for the Tiny Dent physical console: current parts, wiring, firmware, test evidence and the next design questions. The [interaction spec](interaction-spec.md) separates verified electrical input from proposed in-game mappings.

## 1. Current prototype V1

The current bench prototype uses one controller board and three input modules:

| Qty | Part | Current status |
| --- | --- | --- |
| 1 | YD-ESP32-S3 N16R8 development board | Running CircuitPython 10.3.2; board ID: `yd_esp32_s3_n16r8` |
| 1 | GPIO T-type breakout / extension board | Used to fan out the ESP32-S3 pins to the breadboard |
| 1 | Breadboard and jumper wires | Used for the prototype wiring |
| 1 | Qwiic I²C Joystick module | Bench-tested at I²C address `0x20`; X, Y and push input read successfully |
| 1 | STEMMA QT / seesaw Rotary Encoder | Bench-tested at I²C address `0x36`; rotation and push input read successfully |
| 1 | Seeed Grove Dual Button v1.2 | Both buttons bench-tested on separate GPIO inputs |
| 1 | 45 mm B10K slide potentiometer | Separately bench-tested on GPIO4 ADC with temporary clip leads; not yet included in the combined firmware loop |
| 1 | Qwiic-to-breadboard jumper cable | Used for the shared I²C/power connection |
| 1 | Grove four-wire-to-Dupont connection | Used to connect the Dual Button to the breadboard |

The first working prototype is intentionally smaller than the earlier four-role-knob concept. It proves the basic input hardware before committing to a panel layout or final interaction mapping.

![Parts laid out before assembly: ESP32-S3 on its extension board, Grove Dual Button, Qwiic Joystick, slide potentiometer and Rotary Encoder](../../../docs/media/hardware/console_parts.jpg)

*Parts preparation: the ESP32-S3 on its GPIO extension board and breadboard, with the Dual Button, Joystick, slide potentiometer and Rotary Encoder before they are fixed in place.*

### 1.1 Browser input-stream prototype

Two additional prototype files have been added:

- [`hardware/circuitpython/dent-console-v1/code_serial.py`](../../hardware/circuitpython/dent-console-v1/code_serial.py) — combined input firmware that emits newline-delimited JSON packets over USB serial at a target interval of 50 ms (20 Hz). It includes the Joystick, Rotary Encoder, both Grove buttons and the GPIO4 slide potentiometer.
- [`public/console-monitor.html`](../../public/console-monitor.html) — standalone browser monitor for checking the JSON stream with Web Serial in a supported Chromium browser.

**Important:** `code_serial.py` is a new, unbench-tested integration candidate. Keep the existing `code.py` unchanged as the known-good hardware test. Do not replace it until the new script has been copied to the board as `code.py` and all channels have been checked. The monitor is a diagnostic page only; it does not yet send inputs into Three.js gameplay.

## 2. Wiring reference

### 2.1 Shared I²C bus: Joystick + Rotary Encoder

The Joystick and Rotary Encoder share the same I²C bus. The successful scan returned both addresses, `0x20` and `0x36`.

| Signal | ESP32-S3 pin | Wire colour in the Qwiic-to-breadboard harness |
| --- | --- | --- |
| SCL | GPIO 9 | Yellow |
| SDA | GPIO 8 | Blue |
| 3.3 V | 3V3 | Red |
| Ground | GND | Black |

Use the board names that work with this firmware: `board.GPIO8` and `board.GPIO9`. Do not substitute `board.IO8` / `board.IO9` on this board; those names produced an AttributeError.

### 2.2 Grove Dual Button

The Grove Dual Button uses two ordinary digital GPIO inputs. It is not an I²C device and does not appear in the I²C scan.

| Grove signal | ESP32-S3 connection | Wire colour in the Grove harness |
| --- | --- | --- |
| SIG1 | GPIO 5 | Yellow |
| SIG2 | GPIO 6 | White |
| VCC | 3V3 | Red |
| GND | GND | Black |

**Wire colours are specific to each cable.** Yellow means SCL in the Qwiic-to-breadboard harness, but SIG1 in the Grove harness. Identify the printed signal labels and the cable, not colour alone.

Power the Grove module from 3V3 for this prototype. All modules must share a common GND. Disconnect USB power before moving wires. Avoid shorting adjacent GPIO pins.

### 2.3 B10K Slide Potentiometer

The 45 mm B10K slide potentiometer was checked with the multimeter before power was applied. The resistance between terminals 1 and 3 stayed approximately 10 kΩ while the slider moved; the resistance from terminal 1 to 2 and from 2 to 3 changed with slider position. The bench test then used this connection:

| Slide Pot terminal | ESP32-S3 connection | Function |
| --- | --- | --- |
| 1 | 3V3 | Potentiometer end |
| 2 | GPIO 4 | Wiper / analog input |
| 3 | GND | Potentiometer end |

CircuitPython `analogio.AnalogIn(board.GPIO4)` successfully read changing values as the slider moved. The exact ADC endpoints and noise range have not yet been recorded. The test used temporary clip leads; this is not the final mechanical connection. Keep all three clips insulated from one another and disconnect USB before changing wiring.

### 2.4 Pin map at a glance

| ESP32-S3 pin | Connected function |
| --- | --- |
| GPIO 8 | I²C SDA — Joystick and Rotary |
| GPIO 9 | I²C SCL — Joystick and Rotary |
| GPIO 5 | Grove Dual Button SIG1 |
| GPIO 6 | Grove Dual Button SIG2 |
| GPIO 4 | B10K Slide Pot wiper — ADC input |
| 3V3 | Shared module power |
| GND | Shared ground |

## 3. Firmware and setup

The tested firmware is stored at [`hardware/circuitpython/dent-console-v1/code.py`](../../hardware/circuitpython/dent-console-v1/code.py).

- Board: YD-ESP32-S3 N16R8 (`yd_esp32_s3_n16r8`).
- Firmware: CircuitPython 10.3.2.
- Use `board.GPIO8` for SDA and `board.GPIO9` for SCL.
- Install the `adafruit_seesaw` folder from the CircuitPython 10.x Library Bundle into `CIRCUITPY/lib/`.
- Save the script as `CIRCUITPY/code.py`. CircuitPython auto-reloads it after saving; use the serial REPL/Shell to read the output.
- The script scans for I²C addresses `0x20` and `0x36`, then reads the Joystick, Rotary Encoder and both Grove buttons in one loop. It includes a 40 ms debounce for the Grove buttons and catches transient I²C `OSError`s so one failed read does not immediately stop the whole loop.

The existing `code.py` is the known-good diagnostic bench-test program; it prints human-readable events and does not control the game. `code_serial.py` is the next integration candidate: it emits one JSON object per line and reads the slide potentiometer as well. This candidate has been committed but has not yet been run on the board. Keep `code.py` as a backup.

To test the browser stream after the firmware candidate passes its board test:

1. Open the game site's `/game/console-monitor.html` page in Chrome or Edge on localhost or HTTPS.
2. Connect the ESP32-S3 over USB and click **Connect Console**.
3. Select the ESP32-S3 USB serial port in the browser permission dialog.
4. Move the Joystick, turn and press the Rotary Encoder, press each Grove button, and move the Slide Pot. Confirm the values update and the connection remains stable.
5. Disconnect from the page before returning to the CircuitPython REPL or changing firmware.

Web Serial requires a supported secure context (localhost or HTTPS) and a Chromium-based browser. The monitor is only for diagnostics; no gameplay actions are wired yet.

## 4. Bench-test record

### 2026-12-01 — Individual module tests

| Module | Test | Observed result |
| --- | --- | --- |
| Joystick | Move X and Y through their ranges | Both axes reached 0–1023; resting centre was approximately X 509 / Y 516 |
| Joystick | Push switch | `PRESSED` and `RELEASED` events observed |
| Rotary Encoder | Turn in both directions | Position changed in both positive and negative directions |
| Rotary Encoder | Push switch | `PRESSED` and `RELEASED` events observed |
| Grove Dual Button | Press each button separately | Button 1 and Button 2 each produced their own `PRESSED` / `RELEASED` events |
| I²C bus | Scan with both I²C modules attached | `['0x20', '0x36']` |

### 2026-12-01 — Integrated test

The single `code.py` program started with all three modules reporting `READY`. The captured output showed:

- Joystick X/Y updates, including both axes reaching 0 and 1023.
- Joystick push events.
- Rotary position changes in both directions and rotary push events.
- Independent press/release events from Grove Button 1 and Grove Button 2.
- No exception in the final integrated output supplied for this test.

**Verification boundary:** this proves that all inputs can be read by one running program. It is not yet a long-duration reliability test, a simultaneous multi-button stress test, or proof that the browser game is controlled by the hardware.

### Troubleshooting notes

During breadboard changes, the prototype previously showed intermittent I²C `OSError: [Errno 5]` and `RuntimeError: No pull up found on SDA or SCL`. The I²C scan worked again after checking the wiring and reseating connections. The exact intermittent contact cause was not isolated. The latest integrated run completed without a reported exception.

## 5. Current console concept

### 5.1 Minimal physical layout direction

![Breadboard layout with all four inputs wired to the ESP32-S3, slide potentiometer on temporary clip leads](../../../docs/media/hardware/console_layout.jpg)

*Bench layout: the Dual Button sits beside the board, the Joystick in the middle, the Rotary Encoder at lower right and the slide potentiometer at lower left, still on temporary alligator-clip leads.*

Current layout proposal:

- Joystick on the left for continuous directional input.
- Rotary Encoder near the centre for selection and parameter adjustment.
- Grove Dual Button on the right for two dedicated actions.
- A 45 mm B10K slide potentiometer can sit along the lower edge for a direct continuous control.
- One RGB status light can sit near the top edge where it remains visible without competing with the game display.

This is a layout direction, not a measured panel drawing. Confirm the physical dimensions, finger clearance, connector access and mounting method before cutting or printing an enclosure.

### 5.2 Accepted input roles — D-129

The interaction rules are accepted; game-side implementation and playtesting remain pending.

| Hardware input | Accepted role | Status |
| --- | --- | --- |
| Joystick X/Y | Primary navigator: move Drifter in surface World Focus; navigate orbital observation in orbital World Focus; move a free virtual cursor in the active sidebar | Hardware verified; game mapping pending |
| Joystick push | Contextual world interaction, or activate the control under the sidebar cursor | Hardware verified; game mapping pending |
| Grove Button 1 | Toggle left sidebar; switch from right sidebar to left | Hardware verified; new semantic mapping pending |
| Grove Button 2 | Toggle right sidebar; switch from left sidebar to right | Hardware verified; new semantic mapping pending |
| Rotary turn | Secondary scrolling / fine adjustment of the focused value | Hardware verified; game mapping pending |
| Rotary push | Enter / confirm value adjustment where supported | Hardware verified; exact per-screen behavior to playtest |
| 45 mm B10K slide potentiometer | Manual Work: selected robot Work Range; Auto / Orbital: precise planet rotation; Landed / Surface: camera zoom | GPIO4 ADC test passed; endpoint calibration deferred; game mapping pending |
| RGB status light | Show a small number of system states at a glance | Desired; LED type not selected or connected |
| Third Back / Cancel button | Not required for the accepted sidebar flow | Not planned unless playtesting reveals a gap |

Both sidebars start collapsed. Button 1 opens/closes the left sidebar; Button 2 opens/closes the right sidebar. If the other sidebar is open, pressing a button switches directly to that side. Only one sidebar can be open at a time. While a sidebar is open, Joystick X/Y move a free virtual cursor and Joystick push activates the control under it. Closing the sidebar returns control to World Focus.

The two Grove buttons own sidebar open/close and switching. Joystick push activates the current world interaction or the sidebar cursor target. Rotary push is reserved for value-edit/confirm behavior. Do not add more buttons until playtesting demonstrates a missing action.

### 5.3 RGB status-light concept

Start with one addressable RGB LED or one RGB module, not a large LED array. The following colour language is a proposal to test, not a final specification:

| Colour / pattern | Proposed meaning |
| --- | --- |
| Green, steady | Ready / connected |
| Blue, slow pulse | Robot or system working |
| Amber, slow blink | Waiting for player confirmation |
| Orange, double blink | Attention / blocked operation |
| Red, fast blink | Hardware or communication error |

Pair colour with a distinct blink pattern and, where possible, a short on-screen message. Do not rely on colour alone. Select the exact LED module only after checking its voltage, logic level, wiring and whether it needs a resistor or a separate driver.

## 6. Parts still to integrate

| Part / feature | Current status | Next action |
| --- | --- | --- |
| 45 mm B10K slide potentiometer | Connected temporarily and separately tested on GPIO4; calibration deferred | Verify JSON stream; implement context mapping and soft takeover in the game |
| RGB status LED | Not yet selected / acquired | Choose an electrically compatible module and define its driver |
| TFT / local display | Not part of the current tested input loop | Decide whether the ESP32-S3 console needs its own display or whether the browser remains the primary display |
| Third Back button | Optional | Add only if the interaction test shows that Back / Cancel is hard to reach |

## 7. Next build sequence

1. **Reliability pass:** run the integrated input test for 3–5 minutes; rotate and press controls while moving the joystick. Record any I²C errors or missed button events.
2. **Verify the combined JSON firmware and browser monitor:** confirm all four input groups reach the browser reliably; keep the known-good diagnostic firmware as backup.
3. **Implement World Focus and sidebar focus:** default both sidebars to collapsed; wire the two Grove buttons to open/close/switch; capture Joystick input for a free sidebar cursor while a panel is open.
4. **Implement world controls:** Joystick controls Drifter movement on the surface and orbital observation in the orbital view; Joystick push performs contextual interaction.
5. **Implement secondary controls:** Rotary fine adjustment and push-to-enter/confirm; Slide Pot context mapping and soft takeover. Keep physical and on-screen controls routed through the same game actions.
6. **Add the RGB light:** choose the actual LED/module, verify voltage and signal requirements, then test the proposed status patterns.
7. **Mock up the panel:** measure the actual parts and build a cardboard or temporary panel before designing the final enclosure.

## 8. Earlier console concept — retained for comparison

[D-076–D-078](../decisions.md#d-076--an-optional-physical-command-console) records the earlier accepted concept: a TFT, Manual / Autopilot mode switch, four role knobs (Miner, Builder, Gardener and Rigger), a status-LED column and a joystick. That concept remains in the decision history.

The current minimal V1 is a bench-tested input prototype, not a silent replacement of D-076–D-078. After the new controls have been tested in the actual game, decide whether to keep the four-role-knob concept, adapt it, or record a new decision that supersedes it.
