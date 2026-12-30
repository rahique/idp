# Sandbox wiring

> This covers the sandbox only. For the whole box (DHT22, clock, LCD, LEDs, buzzer too), use [firmware/WIRING.md](../firmware/WIRING.md). The shared parts use the same pins, so nothing has to be rewired.

Where each part connects on the ESP32 DevKit, and the one line to change in `esp32/src/main.c` once it's wired. Pin numbers are **GPIO numbers** (the `D21` / `G21` / `21` printed next to the header pin).

> Power every sensor from **3V3**, not 5V. ESP32 pins are not 5 V tolerant.
> All grounds (ESP32, probes, switch, sensor) must be connected together.

## What gets uploaded

```json
{ "timestamp": 1795600000, "temperature": 4.2, "doorOpen": false, "shelfFilled": true, "tempWarning": "none" }
```

| Field | Comes from | Until it's wired |
|---|---|---|
| `timestamp` | NTP clock over WiFi (Unix seconds, UTC) | always sent |
| `temperature` | DS18B20 probes: the **warmest** probe, in °C | left out if no probe answers |
| `tempWarning` | `"high"` if any probe is above 8 °C, else `"low"` if any is below 2 °C, else `"none"` | left out with no probe |
| `doorOpen` | Reed switch | left out (`DOOR_PIN -1`) |
| `shelfFilled` | IR obstacle sensor | left out (`SHELF_PIN -1`) |

A part that isn't connected is **left out**, never sent as `false`. An unconnected pin floats, and would otherwise report "door open" at random.

A reading is uploaded every 10 s, and **right away** when the door or shelf changes.

## Pin summary

| Part | Wire | ESP32 | Setting in `main.c` | Status |
|---|---|---|---|---|
| DS18B20 probes (all of them) | Red (VCC) | 3V3 | | connected |
| | Black (GND) | GND | | |
| | Yellow (DATA) | **GPIO 21** + 4.7 kΩ to 3V3 | `ONEWIRE_PIN GPIO_NUM_21` | |
| Door reed switch | leg 1 | **GPIO 27** | `DOOR_PIN 27` | **to do** |
| | leg 2 | GND | | |
| Shelf IR sensor | VCC | 3V3 | | **to do** |
| | GND | GND | | |
| | OUT | **GPIO 32** | `SHELF_PIN 32` | |

```
                    ESP32 DevKit
               ┌──────────────────────┐
 3V3 rail ◄────┤ 3V3                  │
 GND rail ◄────┤ GND                  │
               │                      │
 Probes DATA ──┤ GPIO 21  (+4.7k→3V3) │   connected
 Door reed ────┤ GPIO 27              │   to do
 Shelf IR OUT ─┤ GPIO 32              │   to do
               └──────────────────────┘
```

## 1. Temperature probes (DS18B20): connected

```
   3V3 ───────┬──────────┬───── Red    of every probe
            [4.7 kΩ]     │
   GPIO 21 ───┴──────────┼───── Yellow of every probe
   GND  ─────────────────┴───── Black  of every probe
```

- One 4.7 kΩ resistor for all probes, between DATA and 3V3.
- The boot log lists each probe found: `temp: 5 DS18B20 probe(s) found on GPIO 21`.
- `temperature` is the warmest probe. To send every probe, ask for the `temperatures` list back.

## 2. Door: reed switch

```
   GPIO 27 ──── reed switch ──── GND
```

1. Use a **normally open** reed switch and a magnet. Mount the switch on the frame and the magnet on the door, within about 1 cm of each other when the door is shut.
2. Wire one leg to GPIO 27 and the other to GND. It has no polarity, and no resistor is needed because the ESP32's internal pull-up is used.
3. In `main.c`: `#define DOOR_PIN 27`, then `pio run -t upload -t monitor`.

**Check:** the boot log says `door: connected`. Opening the door logs `door opened`, uploads right away, and the web page shows **Open**.

**Shows the wrong way round** (open when shut)? You have a normally closed switch. Swap it, or in `main.c` change `door`'s `.active_level = 1` to `0`.

## 3. Shelf: IR obstacle sensor (FC-51 or similar)

```
   3V3     ──── VCC
   GND     ──── GND
   GPIO 32 ──── OUT
```

1. Power it from **3V3** (at 5V its OUT pin would put 5 V on the ESP32).
2. Point it across the shelf so an item on the shelf blocks it. Turn the small potentiometer to set the range: the module's second LED lights when it sees something.
3. In `main.c`: `#define SHELF_PIN 32`, then `pio run -t upload -t monitor`.

**Check:** the boot log says `shelf: connected`. Putting an item in logs `shelf filled` and uploads right away. Taking it out logs `shelf emptied`.

**Always "filled"?** The range is too long, so it sees the back wall. Turn the potentiometer down.

## Pins to avoid

| Pins | Why |
|---|---|
| 0, 2, 5, 12, 15 | Boot pins: a sensor here can stop the board starting or flashing |
| 6–11 | Wired to the flash chip, never use |
| 1, 3 | USB serial (flashing and the log) |
| 34, 35, 36, 39 | Input only with **no** pull-up: fine for the IR sensor, not for the reed switch |

Free and safe: 4, 13, 14, 16, 17, 18, 19, 25, 26, 27, 32, 33.
