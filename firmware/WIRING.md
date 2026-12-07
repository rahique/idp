# Wiring guide

How to connect the sensors to the ESP32. The pins below are the ones in [`include/config.h`](include/config.h). If you change a wire, change the pin there too.

**Current build:** only the 5 temperature probes (all on GPIO 21) and the OLED display are connected. The door switch and the compartment sensors are set to `-1` (not connected) in `config.h`, so the dashboard shows them as "Unknown" / "No data". When you wire one, put its pin from the tables below into `config.h` (`kDoorPin = 27`, `kShelfPins = {32, 33, 25, 26, 14, 13}`).

The board is an **ESP32 DevKit** (`board = esp32dev` in `platformio.ini`). Pin numbers below are **GPIO numbers**, the `D27` / `G27` / `27` printed next to a header pin, not the pin's position on the header. Different DevKit versions put the pins in different places, so read the labels on your own board.

> **Every sensor runs on 3.3 V.** ESP32 pins are not 5 V tolerant. Power the sensors from the **3V3** pin, not **5V / VIN**. Otherwise a sensor's output can put 5 V on a GPIO and damage the board.

## Parts

| Qty | Part | Used for |
|---|---|---|
| 1 | ESP32 DevKit (ESP32-WROOM-32) | The controller |
| 5 | DS18B20 temperature probe (the waterproof, cable version) | Temperature at 5 spots inside the box |
| 1 | 4.7 kΩ resistor | One pull-up for the shared DS18B20 data line |
| 1 | Reed switch, normally open (NO), plus a magnet | Door open/closed |
| 6 | IR obstacle sensor module (FC-51 or similar, 3-pin: VCC, GND, OUT) | One per shelf compartment (2 rows × 3 columns) |
| 1 | SSD1306 OLED, 128×64, I2C (4-pin: GND, VCC, SCL, SDA) | Shows the temperature and the board's IP address. Optional |
| — | Jumper wires, breadboard or perfboard, USB cable | Connections and power |

## Pin summary

| Sensor | Sensor wire | ESP32 pin | Notes |
|---|---|---|---|
| Every DS18B20 (all 5 in parallel) | Red (VCC) | **3V3** | |
| | Black (GND) | **GND** | |
| | Yellow (DATA) | **GPIO 21** | All 5 DATA wires joined. One 4.7 kΩ resistor between DATA and 3V3 |
| OLED display | VCC | **3V3** | |
| | GND | **GND** | |
| | SCL | **GPIO 22** | |
| | SDA | **GPIO 23** | Not the usual GPIO 21, which the probe uses |
| Door reed switch | Leg 1 | **GPIO 27** | Planned. No resistor needed: the firmware turns on the internal pull-up |
| | Leg 2 | **GND** | |
| Compartment A1 (`0-0`) | OUT | **GPIO 32** | Planned, like all six compartments |
| Compartment A2 (`0-1`) | OUT | **GPIO 33** | |
| Compartment A3 (`0-2`) | OUT | **GPIO 25** | |
| Compartment B1 (`1-0`) | OUT | **GPIO 26** | |
| Compartment B2 (`1-1`) | OUT | **GPIO 14** | |
| Compartment B3 (`1-2`) | OUT | **GPIO 13** | |
| Every IR sensor | VCC | **3V3** | Shared 3V3 rail |
| | GND | **GND** | Shared GND rail |

## Overview

```
                        ESP32 DevKit
                   ┌────────────────────┐
   3V3 rail ◄──────┤ 3V3                │
   GND rail ◄──────┤ GND                │
                   │                    │
   5× DS18B20 DATA ┤ GPIO 21            │
   OLED SCL ───────┤ GPIO 22            │
   OLED SDA ───────┤ GPIO 23            │
   Door reed ──────┤ GPIO 27            │
                   │                    │
   IR A1 OUT ──────┤ GPIO 32            │
   IR A2 OUT ──────┤ GPIO 33            │
   IR A3 OUT ──────┤ GPIO 25            │
   IR B1 OUT ──────┤ GPIO 26            │
   IR B2 OUT ──────┤ GPIO 14            │
   IR B3 OUT ──────┤ GPIO 13            │
                   │               USB ─┼── power + serial log
                   └────────────────────┘
```

All grounds (ESP32, probe, display, reed switch, every IR sensor) must be connected together.

## 1. Temperature probes (5 × DS18B20 on one wire)

DS18B20s share one data wire: every probe has a unique serial number, so the firmware can tell them apart. Wire all five in parallel:

```
   3V3 ───────┬──────────┬───── Red    (VCC)  of probes 1–5
              │          │
            [4.7 kΩ]     │
              │          │
   GPIO 21 ───┴──────────┼───── Yellow (DATA) of probes 1–5
                         │
   GND  ─────────────────┴───── Black  (GND)  of probes 1–5
```

- **One** 4.7 kΩ resistor for the whole bus, **between DATA and 3V3**. Without it no probe is found. With long cables (several metres in total) and readings that drop out, try 2.2 kΩ instead.
- Some probes use other wire colours (for example white or blue for DATA). Check the seller's sheet.
- Spread the probes around the box (for example top, middle, bottom, near the door, at the back), away from the cooling element.
- The number of probes is `kTempProbeCount` in `config.h` (5, at most 8).

**Which probe is which:** the firmware numbers the probes by serial number, lowest first, so probe 1 is always the same physical probe. At boot the serial monitor lists them:

```
temp: 5 of 5 DS18B20 probe(s) found
temp:   probe 1 = 28FF641E8316034C
temp:   probe 2 = 28FF9A3B9016045A
...
```

To find out where each one is, hold one probe in your hand for 20 seconds and watch which number rises on the display or the dashboard. Write the numbers on the cables.

- **Check:** all 5 found, and the display's fourth line shows 5 values. A probe shown as `--` (null on the dashboard) gave no reading; the box still uses the others. If a probe is missing at boot, the firmware looks for it again before every reading, so you can plug it in while running.

## 2. OLED display (SSD1306)

```
   3V3     ──── VCC
   GND     ──── GND
   GPIO 22 ──── SCL
   GPIO 23 ──── SDA
```

- Most modules already have I2C pull-ups, so no resistors are needed.
- The I2C address is `0x3C` on almost every 128×64 module. If yours is `0x3D` (look for a jumper on the back), change `kDisplayI2cAddress` in `config.h`.
- It shows the temperature, a TOO COLD / TOO WARM warning, the door (once wired) and, on the bottom line, the board's IP address: put that in the dashboard's `NEXT_PUBLIC_DEVICE_URL`.
- No display? Set `kDisplayEnabled = false`. If it is enabled but not found, the serial log says `no SSD1306 at 0x3C` and everything else keeps working.

## 3. Door (reed switch)

```
   GPIO 27 ──── reed switch ──── GND
```

- Use a **normally open** reed switch. Mount the switch on the frame and the magnet on the door, so they are within about 1 cm of each other when the door is shut.
- Door shut: the magnet closes the switch and GPIO 27 reads LOW (**closed**).
- Door open: the switch opens, the internal pull-up pulls GPIO 27 HIGH (**open**).
- A reed switch has no polarity, so either leg can go to GPIO 27.
- If the dashboard shows the door the wrong way round (open when it is shut), you have a normally closed switch. Swap it, or set `kDoorOpenLevel = 0` in `config.h`.
- **Check:** open and close the door. Each change uploads a reading right away (`sync: uploaded ...` in the serial monitor), and the dashboard updates within a few seconds.

## 4. Shelf compartments (IR obstacle sensors)

Each compartment has its own sensor, wired the same way:

```
   3V3 ──── VCC ┐
   GND ──── GND ├ IR sensor
   GPIO ─── OUT ┘   (GPIO from the pin summary above)
```

- An item in front of the sensor drives OUT **LOW**, which means **filled**. Nothing in front means HIGH, which means **empty**.
- Point each sensor across its own compartment, so it only sees an item in that compartment.
- Turn the small potentiometer on the module to set the range. The module's second LED lights when it detects something, which helps when you adjust it.
- Compartments are numbered in rows and columns from 0, like in the Shelf Builder:

  ```
            col 0    col 1    col 2
  row 0 │  A1 0-0 │  A2 0-1 │  A3 0-2 │   GPIO 32, 33, 25
  row 1 │  B1 1-0 │  B2 1-1 │  B3 1-2 │   GPIO 26, 14, 13
  ```

- **Check:** put an item in a compartment and take it out again. Each change uploads a reading right away. On the box page, that compartment switches between filled and empty.

## Changing the layout

Everything is in [`include/config.h`](include/config.h):

```cpp
constexpr uint8_t kShelfRows = 2;
constexpr uint8_t kShelfCols = 3;
constexpr int8_t kShelfPins[kShelfRows * kShelfCols] = {32, 33, 25, 26, 14, 13};
```

- **Pins are listed row by row:** the whole first row (A1, A2, A3), then the second row, and so on.
- **No sensor in a compartment:** use `-1`. That compartment is sent as `null`, and the dashboard shows "No data".
- **Different grid:** change `kShelfRows`, `kShelfCols` and the pin list together. The grid must match the one drawn in the Shelf Builder (at most 10 × 10).
- **Moving a sensor to another pin:** use a pin from the "safe" list below, then rebuild and flash (`pio run -t upload`).

## Which pins are safe to use

| Pins | Use them? | Why |
|---|---|---|
| 4, 13, 14, 16, 17, 18, 19, 25, 26, 27, 32, 33 | **Yes** | Ordinary input pins with an internal pull-up. (21, 22 and 23 are taken by the probes and the display) |
| 34, 35, 36 (VP), 39 (VN) | Only for IR sensors | Input only and **no internal pull-up**. Fine for IR modules, which have their own pull-up. Not for the reed switch unless you add an external 10 kΩ pull-up to 3V3 |
| 0, 2, 5, 12, 15 | Avoid | Boot (strapping) pins. A sensor pulling them the wrong way stops the board from booting or flashing. **GPIO 12 HIGH at boot** is the most common cause of "the board won't start" |
| 6–11 | **Never** | Connected to the on-board flash chip |
| 1, 3 | Avoid | USB serial (upload and the serial monitor) |

The board has enough free safe pins for up to 6 more compartments without using the "IR only" pins.

## Power

- During development, power the board from the USB cable.
- For the finished box, use a 5 V USB power supply of at least 1 A on the USB port (or 5 V on the **5V / VIN** pin). The sensors still take their power from **3V3**.
- Each IR module draws roughly 10–25 mA, and the ESP32 takes short bursts of up to about 500 mA when WiFi sends. For more than about 10 IR sensors, power them from a separate 3.3 V regulator and connect its GND to the ESP32's GND.

## Troubleshooting

| What you see | Likely cause |
|---|---|
| Temperature always "No data", `0 of 5 DS18B20 probe(s) found` | Missing 4.7 kΩ pull-up, DATA on the wrong pin, or VCC/GND swapped |
| Fewer than 5 probes found | A loose wire on that probe, or a shorted probe. Unplug probes one at a time to find it |
| Display stays dark, `no SSD1306 at 0x3C` in the log | SDA/SCL swapped, wrong address (`0x3D`), or no power |
| Temperature shows 85 °C once, then "No data" | Probe power problem. The firmware rejects 85 °C, which the probe reports when it resets |
| Door always open | Reed switch not reaching GND, magnet too far away, or the switch is the wrong way round (see `kDoorOpenLevel`) |
| Door always closed | Switch stuck closed, or a normally closed switch with the default setting |
| A compartment always "filled" | Sensor range too long (it sees the back wall). Turn the potentiometer down |
| A compartment flickers | Sensor at the edge of its range, or a loose wire. Readings are debounced (80 ms), but a constant flicker still sends extra readings |
| Board won't boot or won't flash with sensors connected | A sensor is on a boot pin (0, 2, 5, 12, 15). Move it to a safe pin |
| A compartment always "No data" | Its pin is `-1` in `kShelfPins`, or the grid size in `config.h` doesn't match the Shelf Builder |

Open the serial monitor with `pio device monitor` (115200 baud) to see what the firmware is doing.
