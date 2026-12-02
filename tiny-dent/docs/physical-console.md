# Tiny Dent — Physical Command Console

Planned hardware prototype for [D-076–D-078](decisions.md#d-076--an-optional-physical-command-console). The [interaction spec](interaction-spec.md) defines the mode mapping.

## Panel layout

Place the TFT at left, a vertical stack of status LEDs and the Manual / Autopilot toggle to its right, and the M / B / G / R knobs along the bottom. Place the joystick at lower right. Start with an opaque glossy black enclosure and silver metal controls.

## Parts

| Qty | Part | Status |
| --- | --- | --- |
| 1 | Adafruit ESP32-S2 Reverse TFT | On hand |
| 1 each | Breadboard and Qwiic cable | On hand |
| 1 | [Adafruit #5752 quad encoder board](https://www.adafruit.com/product/5752) | Candidate for the fixed four-knob row |
| 4 | [Adafruit #377 rotary encoder](https://www.adafruit.com/product/377) | Candidate to pair with the board |
| 4 | [uxcell 21 × 17 mm aluminum knob](https://www.amazon.com/dp/B0DTYZPF99) or [Adafruit #5528](https://www.adafruit.com/product/5528) | Check the selected variant's bore and attachment on the encoder shaft |
| 1 | [Adafruit #3220 toggle](https://www.adafruit.com/product/3220) or equivalent two-position metal toggle | Candidate for the mode selector |
| 1 | Joystick | Verify the module, dimensions and ownership |
| TBD | Status LEDs and matching resistors | Set the LED count and meanings after display testing |
| Optional | Three black momentary panel buttons and one distinctive momentary button | Review after the basic mapping works |

## Prototype sequence

1. Bench-test the mode switch and one encoder with the TFT. Show the role, active mode and live value. Then verify all four encoders.
2. Measure encoder center spacing, knob clearance for fingers, exposed shaft length through the front plate, switch and joystick depth, and USB access. Try a cardboard or thin printed panel before cutting the final enclosure.
3. Validate the selected board's pinout and input levels and bench-test joystick centering and the LEDs. Set the enclosure openings from physical parts or verified drawings.
4. Connect the console to Tiny Dent and run the [interaction checks](interaction-spec.md#prototype-checks). Pick the browser-to-device transport during this prototype.
