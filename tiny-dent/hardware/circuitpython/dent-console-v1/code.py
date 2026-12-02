# DENT Console V1 — CircuitPython input test
#
# Board: YD-ESP32-S3 N16R8
# CircuitPython: 10.3.2
# Board ID: yd_esp32_s3_n16r8
#
# Tested hardware:
#   Qwiic Joystick          I2C 0x20
#   STEMMA QT Rotary        I2C 0x36 (seesaw button pin 24)
#   Grove Dual Button v1.2  GPIO5 / GPIO6
#
# Wiring:
#   I2C SDA = GPIO8
#   I2C SCL = GPIO9
#   Grove SIG1 = GPIO5
#   Grove SIG2 = GPIO6
#
# Install the adafruit_seesaw folder from the CircuitPython 10.x
# Library Bundle into CIRCUITPY/lib/ before running this file.

import time
import board
import busio
import digitalio

from adafruit_seesaw import (
    seesaw,
    rotaryio,
    digitalio as seesaw_digitalio
)

# Configuration
SDA_PIN = board.GPIO8
SCL_PIN = board.GPIO9

GROVE_BUTTON_1_PIN = board.GPIO5
GROVE_BUTTON_2_PIN = board.GPIO6

JOYSTICK_ADDR = 0x20
ROTARY_ADDR = 0x36

DEBOUNCE_TIME = 0.04
JOYSTICK_THRESHOLD = 8

# Initialize I2C and check devices
i2c = busio.I2C(SCL_PIN, SDA_PIN)

while not i2c.try_lock():
    pass

try:
    devices = i2c.scan()
finally:
    i2c.unlock()

print("I2C devices:", [hex(x) for x in devices])

if JOYSTICK_ADDR not in devices:
    raise RuntimeError("Joystick not found at 0x20")

if ROTARY_ADDR not in devices:
    raise RuntimeError("Rotary Encoder not found at 0x36")

# Joystick reader
def read_joystick():
    axes = bytearray(4)
    button_data = bytearray(1)

    while not i2c.try_lock():
        pass

    try:
        # X/Y registers: 0x03–0x06
        i2c.writeto_then_readfrom(
            JOYSTICK_ADDR,
            bytes([0x03]),
            axes
        )

        # Button register: 0x07
        i2c.writeto_then_readfrom(
            JOYSTICK_ADDR,
            bytes([0x07]),
            button_data
        )
    finally:
        i2c.unlock()

    x = ((axes[0] << 8) | axes[1]) >> 6
    y = ((axes[2] << 8) | axes[3]) >> 6
    pressed = (button_data[0] == 0)

    return x, y, pressed

# Initialize Rotary Encoder (seesaw)
rotary_board = seesaw.Seesaw(i2c, addr=ROTARY_ADDR)
encoder = rotaryio.IncrementalEncoder(rotary_board)

rotary_board.pin_mode(
    24,
    rotary_board.INPUT_PULLUP
)

rotary_button = seesaw_digitalio.DigitalIO(
    rotary_board,
    24
)

# Initialize Grove Dual Button
button1 = digitalio.DigitalInOut(GROVE_BUTTON_1_PIN)
button1.direction = digitalio.Direction.INPUT
button1.pull = digitalio.Pull.UP

button2 = digitalio.DigitalInOut(GROVE_BUTTON_2_PIN)
button2.direction = digitalio.Direction.INPUT
button2.pull = digitalio.Pull.UP

# Initial states
last_xy = None
last_joystick_pressed = None

last_rotary_position = None
last_rotary_pressed = None

grove1_candidate = not button1.value
grove1_state = grove1_candidate
grove1_changed_at = time.monotonic()

grove2_candidate = not button2.value
grove2_state = grove2_candidate
grove2_changed_at = time.monotonic()

joystick_error_reported = False
rotary_error_reported = False

# Ready
print("")
print("======================================")
print("       DENT CONSOLE V1")
print("       INPUT SYSTEM ONLINE")
print("======================================")
print("Joystick       : READY")
print("Rotary Encoder : READY")
print("Grove Buttons  : READY")
print("--------------------------------------")
print("Waiting for input...")
print("======================================")

# Main loop
while True:
    now = time.monotonic()

    # Joystick: X, Y and push
    try:
        x, y, joy_pressed = read_joystick()

        if joystick_error_reported:
            print("Joystick I2C recovered")
            joystick_error_reported = False

        if (
            last_xy is None
            or abs(x - last_xy[0]) >= JOYSTICK_THRESHOLD
            or abs(y - last_xy[1]) >= JOYSTICK_THRESHOLD
        ):
            print("Joystick | X:", x, "Y:", y)
            last_xy = (x, y)

        if joy_pressed != last_joystick_pressed:
            print(
                "Joystick Click:",
                "PRESSED" if joy_pressed else "RELEASED"
            )
            last_joystick_pressed = joy_pressed

    except OSError as e:
        if not joystick_error_reported:
            print("Joystick I2C error:", e)
            joystick_error_reported = True

    # Rotary: position and push
    try:
        position = encoder.position

        if position != last_rotary_position:
            print("Rotary Position:", position)
            last_rotary_position = position

        rotary_pressed = not rotary_button.value

        if rotary_pressed != last_rotary_pressed:
            print(
                "Rotary Click:",
                "PRESSED" if rotary_pressed else "RELEASED"
            )
            last_rotary_pressed = rotary_pressed

        if rotary_error_reported:
            print("Rotary I2C recovered")
            rotary_error_reported = False

    except OSError as e:
        if not rotary_error_reported:
            print("Rotary I2C error:", e)
            rotary_error_reported = True

    # Grove Button 1: debounce
    raw1 = not button1.value

    if raw1 != grove1_candidate:
        grove1_candidate = raw1
        grove1_changed_at = now
    elif (
        raw1 != grove1_state
        and now - grove1_changed_at >= DEBOUNCE_TIME
    ):
        grove1_state = raw1
        print(
            "Grove Button 1:",
            "PRESSED" if grove1_state else "RELEASED"
        )

    # Grove Button 2: debounce
    raw2 = not button2.value

    if raw2 != grove2_candidate:
        grove2_candidate = raw2
        grove2_changed_at = now
    elif (
        raw2 != grove2_state
        and now - grove2_changed_at >= DEBOUNCE_TIME
    ):
        grove2_state = raw2
        print(
            "Grove Button 2:",
            "PRESSED" if grove2_state else "RELEASED"
        )

    time.sleep(0.03)
