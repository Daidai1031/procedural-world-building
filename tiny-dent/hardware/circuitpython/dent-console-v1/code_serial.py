# DENT Console V1.1 — JSON input stream for browser integration
#
# Board: YD-ESP32-S3 N16R8
# CircuitPython: 10.3.2
#
# Inputs:
#   Qwiic Joystick          I2C 0x20
#   STEMMA QT Rotary        I2C 0x36 (seesaw button pin 24)
#   Grove Dual Button v1.2  GPIO5 / GPIO6
#   B10K Slide Pot          GPIO4 ADC
#
# Wiring:
#   I2C SDA = GPIO8, SCL = GPIO9
#   Grove SIG1 = GPIO5, SIG2 = GPIO6, VCC = 3V3, GND = GND
#   Slide Pot: terminal 1 = 3V3, terminal 2 (wiper) = GPIO4,
#              terminal 3 = GND
#
# Install adafruit_seesaw from the CircuitPython 10.x library bundle
# into CIRCUITPY/lib/ before running.
#
# Output: one newline-terminated JSON object every 50 ms (20 Hz).
# Keep this file as code_serial.py until the bench test passes.
# To run it on the board, copy its contents to CIRCUITPY/code.py.

import time
import json
import board
import busio
import digitalio
import analogio

from adafruit_seesaw import (
    seesaw,
    rotaryio,
    digitalio as seesaw_digitalio
)

SDA_PIN = board.GPIO8
SCL_PIN = board.GPIO9
GROVE_BUTTON_1_PIN = board.GPIO5
GROVE_BUTTON_2_PIN = board.GPIO6

JOYSTICK_ADDR = 0x20
ROTARY_ADDR = 0x36

SEND_INTERVAL = 0.05
DEBOUNCE_TIME = 0.04

# Shared I2C bus
i2c = busio.I2C(SCL_PIN, SDA_PIN)
while not i2c.try_lock():
    pass
try:
    devices = i2c.scan()
finally:
    i2c.unlock()

if JOYSTICK_ADDR not in devices:
    raise RuntimeError("Joystick not found at I2C 0x20")
if ROTARY_ADDR not in devices:
    raise RuntimeError("Rotary Encoder not found at I2C 0x36")

# Joystick
def read_joystick():
    axes = bytearray(4)
    button_data = bytearray(1)
    while not i2c.try_lock():
        pass
    try:
        i2c.writeto_then_readfrom(JOYSTICK_ADDR, bytes([0x03]), axes)
        i2c.writeto_then_readfrom(JOYSTICK_ADDR, bytes([0x07]), button_data)
    finally:
        i2c.unlock()
    x = ((axes[0] << 8) | axes[1]) >> 6
    y = ((axes[2] << 8) | axes[3]) >> 6
    return x, y, button_data[0] == 0

# Rotary Encoder (seesaw)
rotary_board = seesaw.Seesaw(i2c, addr=ROTARY_ADDR)
encoder = rotaryio.IncrementalEncoder(rotary_board)
rotary_board.pin_mode(24, rotary_board.INPUT_PULLUP)
rotary_button = seesaw_digitalio.DigitalIO(rotary_board, 24)

# Grove buttons (active low, internal pull-ups)
button1 = digitalio.DigitalInOut(GROVE_BUTTON_1_PIN)
button1.direction = digitalio.Direction.INPUT
button1.pull = digitalio.Pull.UP

button2 = digitalio.DigitalInOut(GROVE_BUTTON_2_PIN)
button2.direction = digitalio.Direction.INPUT
button2.pull = digitalio.Pull.UP

# Slide potentiometer ADC
slide_pot = analogio.AnalogIn(board.GPIO4)

# Debounce state for Grove buttons
now = time.monotonic()
grove1_candidate = not button1.value
grove1_state = grove1_candidate
grove1_changed_at = now
grove2_candidate = not button2.value
grove2_state = grove2_candidate
grove2_changed_at = now

last_rotary_position = encoder.position
last_joystick = {"x": 512, "y": 512, "pressed": False}
last_rotary_pressed = False
joystick_ok = True
rotary_ok = True

HELLO_INTERVAL = 2.0
HELLO = json.dumps({
    "type": "hello",
    "device": "DENT Console V1.1",
    "protocol": 1,
    "send_interval_ms": int(SEND_INTERVAL * 1000)
})
# Repeated every HELLO_INTERVAL so a browser that connects after boot still sees the handshake.
print(HELLO)
last_hello = time.monotonic()

while True:
    loop_start = time.monotonic()
    now = loop_start

    # Read joystick; retain last values if a transient I2C error occurs.
    try:
        x, y, joy_pressed = read_joystick()
        last_joystick = {"x": x, "y": y, "pressed": joy_pressed}
        joystick_ok = True
    except OSError:
        joystick_ok = False

    # Read rotary; report movement as a delta for this packet.
    rotary_delta = 0
    try:
        position = encoder.position
        rotary_delta = position - last_rotary_position
        last_rotary_position = position
        rotary_pressed = not rotary_button.value
        rotary_ok = True
    except OSError:
        rotary_pressed = last_rotary_pressed
        rotary_ok = False

    # Debounce Grove Button 1.
    raw1 = not button1.value
    if raw1 != grove1_candidate:
        grove1_candidate = raw1
        grove1_changed_at = now
    elif raw1 != grove1_state and now - grove1_changed_at >= DEBOUNCE_TIME:
        grove1_state = raw1

    # Debounce Grove Button 2.
    raw2 = not button2.value
    if raw2 != grove2_candidate:
        grove2_candidate = raw2
        grove2_changed_at = now
    elif raw2 != grove2_state and now - grove2_changed_at >= DEBOUNCE_TIME:
        grove2_state = raw2

    packet = {
        "type": "input",
        "t_ms": int(now * 1000),
        "joystick": last_joystick,
        "rotary": {
            "position": last_rotary_position,
            "delta": rotary_delta,
            "pressed": rotary_pressed
        },
        "buttons": {
            "left_panel": grove1_state,
            "right_panel": grove2_state
        },
        "slider": {
            "raw": slide_pot.value,
            "normalized": round(slide_pot.value / 65535, 4)
        },
        "status": {
            "joystick_ok": joystick_ok,
            "rotary_ok": rotary_ok
        }
    }
    print(json.dumps(packet))
    if now - last_hello >= HELLO_INTERVAL:
        print(HELLO)
        last_hello = now

    last_rotary_pressed = rotary_pressed
    elapsed = time.monotonic() - loop_start
    if elapsed < SEND_INTERVAL:
        time.sleep(SEND_INTERVAL - elapsed)
