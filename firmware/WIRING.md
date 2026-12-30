# Wiring guide

How to connect the sensors to the ESP32. The pins below are the ones in [`include/config.h`](include/config.h). If you change a wire, change the pin there too.

**Not wired yet?** Set a part's pin to `-1` in `config.h` before flashing. An unconnected door pin reads as "open", and after a minute the buzzer starts. I2C parts (clock, LCD, OLED) need no setting: missing ones are skipped at boot.

The board is an **ESP32 DevKit** (`board = esp32dev` in `platformio.ini`). Pin numbers below are **GPIO numbers**, the `D27` / `G27` / `27` printed next to a header pin, not the pin's position on the header. Different DevKit versions put the pins in different places, so read the labels on your own board.

> **ESP32 pins are not 5 V tolerant.** Power every sensor and the clock from **3V3**. Only the LCD and the buzzer use **5V / VIN**, and neither may put 5 V on an ESP32 pin: the LCD goes through a level shifter, the buzzer through a transistor.

## Parts

| Qty | Part | Used for |
|---|---|---|
| 1 | ESP32 DevKit (ESP32-WROOM-32) | The controller |
| 5 | DS18B20 temperature probe (the waterproof, cable version) | Temperature at 5 spots inside the box |
| 1 | 4.7 kΩ resistor | One pull-up for the shared DS18B20 data line |
| 1 | DHT22 temperature and humidity sensor | Humidity and air temperature |
| 1 | Door sensor: reed switch, normally open (NO), plus a magnet | Door open/closed |
| 1 | HW-488 (KY-032) IR obstacle avoidance sensor, 4 pins | Is there a box on the shelf? |
| 1 | DS3231 RTC module with a CR2032 | Keeps the time without internet |
| 1 | 16x2 LCD with I2C backpack (PCF8574) | Shows readings on the box |
| 1 | I2C level shifter, 3.3 V to 5 V (BSS138 type) | Between the LCD and the ESP32 |
| 1 | 5 V active buzzer | Sounds the alarm |
| 1 | NPN transistor (2N2222, S8050 or similar) and a 1 kΩ resistor | Switches the buzzer |
| 1 + 1 | Green LED and red LED, each with a 220 Ω resistor | Status at a glance |
| 1 | SSD1306 OLED, 128×64, I2C | Optional second display |
| — | Jumper wires, breadboard or perfboard, USB cable | Connections and power |

## Pin summary

| Sensor | Sensor wire | ESP32 pin | Notes |
|---|---|---|---|
| Every DS18B20 (all 5 in parallel) | Red (VCC) | **3V3** | |
| | Black (GND) | **GND** | |
| | Yellow (DATA) | **GPIO 21** | All 5 DATA wires joined. One 4.7 kΩ resistor between DATA and 3V3 |
| DHT22 | VCC (+) | **3V3** | |
| | DATA (OUT) | **GPIO 4** | Bare 4-pin sensor: add 10 kΩ between DATA and 3V3. Modules have it on board |
| | GND (−) | **GND** | |
| Door reed switch | Leg 1 | **GPIO 27** | No resistor needed: the firmware turns on the internal pull-up |
| | Leg 2 | **GND** | |
| HW-488 IR sensor | + | **3V3** | |
| | GND | **GND** | |
| | OUT (S) | **GPIO 32** | LOW = something in front |
| | EN | not connected | Leave the jumper on. See section 5 for when to use GPIO 33 |
| DS3231 clock | VCC | **3V3** | **Never 5V**, see section 6 |
| | GND | **GND** | |
| | SDA / SCL | **GPIO 23 / GPIO 22** | |
| 16x2 LCD backpack | VCC | **5V / VIN** | |
| | GND | **GND** | |
| | SDA / SCL | **GPIO 23 / GPIO 22** through the level shifter | |
| OLED (optional) | VCC, GND | **3V3**, **GND** | |
| | SDA / SCL | **GPIO 23 / GPIO 22** | Not the usual GPIO 21, which the probes use |
| Green LED | long leg | **GPIO 18** through 220 Ω | short leg to GND |
| Red LED | long leg | **GPIO 19** through 220 Ω | short leg to GND |
| Buzzer | transistor base | **GPIO 25** through 1 kΩ | See section 8 |

## Overview

```
                        ESP32 DevKit
                   ┌────────────────────┐
   3V3 rail ◄──────┤ 3V3            VIN ├──────► 5V: LCD and buzzer only
   GND rail ◄──────┤ GND                │
                   │                    │
   5× DS18B20 DATA ┤ GPIO 21            │
   DHT22 DATA ─────┤ GPIO 4             │
   Door reed ──────┤ GPIO 27            │
   HW-488 OUT ─────┤ GPIO 32            │
                   │                    │
   I2C SDA ────────┤ GPIO 23            │  DS3231, OLED, and the LCD
   I2C SCL ────────┤ GPIO 22            │  (LCD through the level shifter)
                   │                    │
   Green LED ──────┤ GPIO 18            │
   Red LED ────────┤ GPIO 19            │
   Buzzer (NPN) ───┤ GPIO 25            │
                   │               USB ─┼── power + serial log
                   └────────────────────┘
```

All grounds must be connected together.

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

## 2. Humidity and air temperature (DHT22)

```
   3V3    ──── VCC (+)
   GPIO 4 ──── DATA (OUT)
   GND    ──── GND (−)
```

- On a bare 4-pin DHT22 the pins are, from the left with the grille facing you: VCC, DATA, unused, GND.
- The dashboard shows its humidity and air temperature. The too warm / too cold alerts still come from the DS18B20 probes. Without any probes (`kTempProbeCount = 0`), the DHT22's temperature is used for the alerts as well.
- **Check:** the box page shows a Humidity card. `no answer from the DHT22` in the serial log means DATA is on the wrong pin or the pull-up is missing.

## 3. Door (reed switch)

```
   GPIO 27 ──── reed switch ──── GND
```

- Use a **normally open** reed switch. Mount the switch on the frame and the magnet on the door, so they are within about 1 cm of each other when the door is shut.
- Door shut: the magnet closes the switch and GPIO 27 reads LOW (**closed**). Door open: the internal pull-up pulls it HIGH (**open**).
- A reed switch has no polarity, so either leg can go to GPIO 27.
- If the dashboard shows the door the wrong way round, you have a normally closed switch. Swap it, or set `kDoorOpenLevel = 0` in `config.h`.
- **Check:** open the door. The red LED turns on at once, and the dashboard updates within a few seconds.

## 4. I2C bus (clock and displays)

The DS3231, the LCD and the OLED share the same two wires. The serial log lists every address it finds at boot:

| Address | Part |
|---|---|
| `0x68` | DS3231 clock |
| `0x57` | Memory chip on the DS3231 module (not used) |
| `0x27` or `0x3F` | LCD backpack |
| `0x3C` | OLED |

`nothing found` means SDA and SCL are swapped, or there is no power.

## 5. Shelf (HW-488 IR obstacle sensor)

```
   3V3     ──── +
   GND     ──── GND
   GPIO 32 ──── OUT (S)
                EN: jumper on, nothing connected
```

- The pin order differs between versions of this module: follow the labels printed on yours.
- Something in front of the sensor drives OUT **LOW**, which means **filled**.
- Point it across the shelf so a box blocks it, and not so far that it sees the back wall.
- It has two small potentiometers. One sets the distance (2–40 cm). The other tunes the 38 kHz frequency: leave that one alone. The sources disagree about which is which, so note its position before you turn anything.
- **Check:** put a box in front of the sensor, and take it away. The dashboard switches between Filled and Empty within a few seconds.

**Then leave a box there for 10 minutes.** The sensor's receiver is made to ignore a beam that never stops, so on some modules a box that doesn't move turns into "Empty". If that happens:

1. Unplug the power.
2. **Remove the jumper** next to the EN pin. With the jumper on, the next step would short 3V3 to GND through the ESP32.
3. Connect EN to **GPIO 33**.
4. Set `kShelfEnablePin = 33` in `config.h` and flash again. The firmware then turns the beam on only for each short measurement.

## 6. Clock (DS3231 with CR2032)

```
   3V3     ──── VCC
   GND     ──── GND
   GPIO 23 ──── SDA
   GPIO 22 ──── SCL
```

- **Power it from 3V3, never 5V.** The common blue module (ZS-042) has a charging circuit meant for a rechargeable LIR2032. At 5 V it would charge the CR2032, which can leak or burst.
- The firmware sets the clock by itself the first time it gets the time from the internet, and corrects it about every hour. After that, the box can start without internet and still record readings with the right time. They are uploaded once WiFi is back.
- **Check:** after the first start with WiFi, the log says `clock set from the internet`. Turn WiFi off, restart the board, and it says `clock set from the DS3231`.

## 7. Displays

**16x2 LCD:**

```
   5V / VIN ──────────────── VCC
   GND      ──────────────── GND
   GPIO 23  ── LV │ HV ───── SDA      level shifter: LV side to 3V3,
   GPIO 22  ── LV │ HV ───── SCL      HV side to 5V, GND to GND
```

- The backpack pulls SDA and SCL up to its own supply. At 5 V, that is too much for the ESP32, so it needs the level shifter.
- No level shifter? Power the LCD from **3V3** and connect it directly. That is safe, but many LCDs are then faint or blank.
- Backlight on but no text: turn the small potentiometer on the back (contrast).
- It turns the page every 3 seconds: temperature and humidity, door and shelf, pairing code, network address.

**OLED (optional):** VCC to 3V3, GND to GND, SDA to GPIO 23, SCL to GPIO 22. If yours uses address `0x3D`, change `kOledI2cAddress`. The top line is the network address and the bottom line is the pairing code.

## 8. LEDs and buzzer

```
   GPIO 18 ──[220 Ω]──►|── GND     green LED (long leg towards the resistor)
   GPIO 19 ──[220 Ω]──►|── GND     red LED

   5V / VIN ───── (+) buzzer (−) ───── collector
   GPIO 25 ──[1 kΩ]─────────────────── base        NPN transistor
   GND ─────────────────────────────── emitter
```

- **Don't connect the buzzer straight to GPIO 25.** It needs 5 V and about 30 mA, more than an ESP32 pin should give.
- The order of the transistor's legs differs per type. Check its datasheet.
- A 3-pin buzzer *module* already has the transistor: signal to GPIO 25, power from **3V3**. If it sounds when it should be silent, it is a low-trigger module: set `kBuzzerOnLevel = 0`.

| What you see and hear | Meaning |
|---|---|
| Green | Everything is fine |
| Red, silent | Door open, or no temperature reading |
| Red blinking, two short beeps every 5 s | Temperature outside 2–8 °C, or the door open for more than a minute |

At room temperature the alarm sounds all the time, because the limits are for a fridge. While testing, raise `kTempMaxC` or set `kBuzzerPin = -1`. The limits are in `config.h` and separate from the range you set in the dashboard, so change both.

## One sensor per compartment

With one IR sensor, the whole shelf is filled or empty. For one sensor per compartment, change these in [`include/config.h`](include/config.h):

```cpp
constexpr uint8_t kShelfRows = 2;
constexpr uint8_t kShelfCols = 3;
constexpr int8_t kShelfPins[kShelfRows * kShelfCols] = {32, 26, 14, 13, 16, 17};
```

- **Pins are listed row by row:** A1, A2, A3, then B1, B2, B3. The grid must match the one drawn in the Shelf Builder (at most 10 × 10).
- **No sensor in a compartment:** use `-1`. The dashboard shows "No data" for it.
- If you use the EN pins, connect all of them to GPIO 33.

## Which pins are safe to use

| Pins | Use them? | Why |
|---|---|---|
| 13, 14, 16, 17, 26, 33 | **Yes** | Free. Ordinary pins with an internal pull-up. (On ESP32-WROVER boards, 16 and 17 are taken) |
| 4, 18, 19, 21, 22, 23, 25, 27, 32 | In use | See the pin summary |
| 34, 35, 36 (VP), 39 (VN) | Only for IR sensors | Input only and **no internal pull-up**. Fine for IR modules, which have their own pull-up. Not for the reed switch unless you add an external 10 kΩ pull-up to 3V3 |
| 0, 2, 5, 12, 15 | Avoid | Boot (strapping) pins. A sensor pulling them the wrong way stops the board from booting or flashing. **GPIO 12 HIGH at boot** is the most common cause of "the board won't start" |
| 6–11 | **Never** | Connected to the on-board flash chip |
| 1, 3 | Avoid | USB serial (upload and the serial monitor) |

## Power

- During development, power the board from the USB cable.
- For the finished box, use a 5 V USB power supply of at least 1 A on the USB port (or 5 V on the **5V / VIN** pin).
- Each IR module draws roughly 20 mA or more, and the ESP32 takes short bursts of up to about 500 mA when WiFi sends. For more than about 10 IR sensors, power them from a separate 3.3 V regulator and connect its GND to the ESP32's GND.

## Troubleshooting

| What you see | Likely cause |
|---|---|
| Temperature always "No data", `0 of 5 DS18B20 probe(s) found` | Missing 4.7 kΩ pull-up, DATA on the wrong pin, or VCC/GND swapped |
| Fewer than 5 probes found | A loose wire on that probe, or a shorted probe. Unplug probes one at a time to find it |
| OLED stays dark, `no SSD1306 at 0x3C` in the log | SDA/SCL swapped, wrong address (`0x3D`), or no power |
| LCD lit but empty, or a row of blocks | Contrast: turn the potentiometer on the back |
| `time not set (new or empty battery?)` at every start | Empty or missing CR2032 |
| Buzzer never stops, or never sounds | Wrong `kBuzzerOnLevel`, or the transistor's legs are swapped |
| Shelf turns "Empty" while a box is still there | The receiver faded out the beam: use the EN pin (section 5) |
| Temperature shows 85 °C once, then "No data" | Probe power problem. The firmware rejects 85 °C, which the probe reports when it resets |
| Door always open | Reed switch not reaching GND, magnet too far away, or the switch is the wrong way round (see `kDoorOpenLevel`) |
| Door always closed | Switch stuck closed, or a normally closed switch with the default setting |
| The shelf is always "filled" | Sensor range too long (it sees the back wall). Turn the potentiometer down |
| A compartment flickers | Sensor at the edge of its range, or a loose wire. Readings are debounced (80 ms), but a constant flicker still sends extra readings |
| Board won't boot or won't flash with sensors connected | A sensor is on a boot pin (0, 2, 5, 12, 15). Move it to a safe pin |
| A compartment always "No data" | Its pin is `-1` in `kShelfPins`, or the grid size in `config.h` doesn't match the Shelf Builder |

Open the serial monitor with `pio device monitor` (115200 baud) to see what the firmware is doing.
