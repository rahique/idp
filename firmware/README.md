# IDP Fridge: ESP32 firmware

Reads the box's sensors and writes them to the Firebase Realtime Database, where the dashboard picks them up. It implements [docs/ESP32-INTEGRATION.md](../docs/ESP32-INTEGRATION.md) and the [data contract](../docs/ESP32-DATA-CONTRACT.md).

Built with [PlatformIO](https://platformio.org) and the Arduino framework (VS Code: install the *PlatformIO IDE* extension, or `pip install platformio` for the CLI).

## Quick start

```bash
cd firmware
cp include/secrets.example.h include/secrets.h   # then fill it in (git-ignored)
pio run                                          # build
pio run -t upload                                # flash the board
pio device monitor                               # serial log, 115200 baud
```

Edit `include/config.h` for your wiring: pins, shelf grid size, temperature limits, intervals.

## Structure

```
firmware/
  platformio.ini        Boards, libraries, build and test environments
  include/
    config.h            Pins, timings, limits (committed)
    secrets.h           WiFi + Firebase credentials (git-ignored; copy from secrets.example.h)
  src/
    main.cpp            The program: wires the modules together and decides when to read and send
  lib/                  One folder per module: <Module>.h + <Module>.cpp
  test/                 Unit tests that run on your computer (pio test -e native)
```

### Modules (`lib/`)

| Module | Job | Needs hardware |
|---|---|---|
| `TemperatureSensor` | Several DS18B20 probes on one wire → °C each, or "invalid", in a fixed order | yes |
| `DoorSensor` | Reed switch, debounced open/closed | yes |
| `ShelfSensors` | IR sensors (HW-488): one for the shelf or one per compartment, debounced | yes |
| `WifiManager` | Connect and keep reconnecting without blocking | yes |
| `AirSensor` | DHT22 → humidity and air temperature | yes |
| `I2cBus` | The shared bus for the clock and displays; logs what it finds | yes |
| `RealTimeClock` | DS3231 battery-backed clock | yes |
| `TimeSync` | Clock from the DS3231, then NTP; nothing is recorded before it is set | yes |
| `SecureClient` | How HTTPS connections verify the server | yes |
| `FirebaseAuth` | Email/password sign-in and token refresh | yes |
| `RtdbClient` | `PUT` / `PATCH` JSON to the Realtime Database | yes |
| `ReadingBuffer` | Offline buffer on LittleFS (`/buffer.jsonl`) | yes |
| `SyncService` | Upload now or buffer; flush the backlog in order | yes |
| `LocalApi` | `GET /api/reading` and `/api/readings` on the local network, for testing without Firebase | yes |
| `Display` | SSD1306 OLED: IP address, temperatures, warning, pairing code | yes |
| `LcdDisplay` | 16x2 I2C LCD, turning through the pages of `LcdText` | yes |
| `StatusIndicator` | Green and red LED, buzzer | yes |
| `AlarmPolicy` | Decides between OK, warning and alarm | **no** (host-tested) |
| `LcdText` | What each LCD page says | **no** (host-tested) |
| `PairingSecret` | The secret in the pairing code: from `secrets.h` or generated once and kept in flash | yes |
| `Reading` | The reading data type, JSON format, database keys | **no** (host-tested) |
| `DeviceId` | Box ID validation, derivation from the MAC, pairing code format | **no** (host-tested) |
| `Logger` | `LOG_INFO` / `LOG_WARN` / `LOG_ERROR` to serial | yes |

Modules never read `secrets.h` or `config.h`: `main.cpp` passes every setting in through constructors, so each module stays reusable and testable. (PlatformIO doesn't expose the project's `include/` folder to libraries anyway.)

### Adding a module

1. Create `lib/MyModule/MyModule.h` and `MyModule.cpp`.
2. Add any library it needs to `lib_deps` in `platformio.ini`.
3. Construct it at the top of `main.cpp`, call `begin()` in `setup()` and `update()` in `loop()`.
4. If it holds logic that doesn't touch hardware, keep Arduino includes out of it and add a test in `test/`.

## How it behaves

- **Boot:** connects WiFi, sets the clock, mounts LittleFS. No reading is taken until the clock is set: right away from the DS3231, otherwise once NTP answers.
- **Readings:** every 30 s with the Firebase upload on, 5 s without (`kReadingIntervalMs`, must stay under 2 minutes), plus an immediate extra reading when the door or shelf changes.
- **Upload:** `PUT devices/<id>/readings/<timestamp>` then `PUT devices/<id>/latest`. Only when `kCloudUploadEnabled` is `true` in `config.h` (the default).
- **Offline:** readings are appended to LittleFS with their original timestamp. On the next successful upload they are sent first, in chunks of 100 via one `PATCH` each, and removed only after HTTP 200. The buffer is capped at 256 KB; the oldest readings go first.
- **Auth:** the ID token is renewed 5 minutes before it expires, and on any HTTP 401.
- **LEDs and buzzer:** green = fine, red = door open or no temperature, red blinking with beeps = temperature out of range or the door open for over a minute. They work without WiFi.
- **Missing sensors:** a failed temperature probe or an unwired compartment is left out or sent as `null`, so the dashboard shows "No data".

## Connecting to Firebase

1. Fill in `include/secrets.h`. If you already have a working `sandbox/esp32/src/secrets.h`, the values are the same but some names differ:

   | Sandbox | Here |
   |---|---|
   | `WIFI_SSID` | `WIFI_SSID` |
   | `WIFI_PASS` | `WIFI_PASSWORD` |
   | `DEVICE_ID` | `DEVICE_ID` |
   | `FIREBASE_DB_URL` | `FIREBASE_DATABASE_URL` |
   | `FIREBASE_API_KEY` | `FIREBASE_API_KEY` |
   | `FIREBASE_EMAIL` | `FIREBASE_DEVICE_EMAIL` |
   | `FIREBASE_PASSWORD` | `FIREBASE_DEVICE_PASSWORD` |

2. Flash the board and open the serial monitor. `sync: uploaded <time>` means the reading is in the database.
3. Set up the dashboard with [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md): `NEXT_PUBLIC_DATA_SOURCE=firebase`, the Firebase keys, and a user account.
4. Register the box so its code works in **Connect box**, using the code from the display:

   ```bash
   node --env-file=.env.local scripts/provision-device.mjs --device FRIDGE-A1B2 --secret 7K9P2Q --device-uid <uid> --write
   ```

**Test mode without sign-in** (as in the sandbox): leave `FIREBASE_API_KEY` as `""`. Uploads then work only while the database rules allow everyone to write. Sign the board in and publish `database.rules.json` before real use.

HTTPS connections are verified against the root certificates that ship with the ESP32 core.

## Testing without Firebase

The dashboard can also read the board directly over WiFi, without a database. Set `kCloudUploadEnabled = false` in `config.h` and flash; that also turns the local API on.

1. Flash the board and open the serial monitor. After WiFi connects it prints `dashboard can read http://<ip>/api/reading` and `pairing code FRIDGE-XXXX-XXXXXX`. The IP is on the top line of the OLED, the pairing code on the bottom line.
2. Open that URL in a browser on the same WiFi. You should see `{"deviceId":"FRIDGE-...","reading":{...}}`. `reading` is `null` until the clock is set and the first reading is taken (a few seconds).
3. In the dashboard folder, set in `.env.local`:

   ```bash
   NEXT_PUBLIC_DATA_SOURCE=device
   NEXT_PUBLIC_DEVICE_URL=http://<ip>
   ```

4. `npm run dev`, open http://localhost:3000 and click **Connect box**. Enter the pairing code from the display (the whole code, not only `FRIDGE-XXXX`). The board checks it; after 5 wrong codes it refuses for a minute. The temperature then updates every 5 seconds (the dashboard polls every 2 seconds).

The pairing secret is generated on first boot and kept in flash, so the code stays the same after restarts and reflashing. To choose it yourself, set `PAIRING_SECRET` in `secrets.h` (6 letters or digits).

What to expect:
- At room temperature the box shows a **too warm** alert: the default range is 2–8 °C. Change it in the box's settings to test.
- With 5 probes, the box shows the warmest one, lists every probe on its page and draws one line per probe in the history chart. It is too warm if any probe is above the range, too cold if any is below it.
- Parts whose pin is `-1` show "Unknown" / "No data".
- History only covers the last 120 readings (10 minutes) kept in the board's RAM, and is lost when it restarts.
- This only works with the dashboard running on your computer (`http://localhost`). A dashboard served over HTTPS (Vercel) can't call a plain `http://` address on your network.
- The local API has no password: anyone on the same WiFi can read the values. It is off whenever the Firebase upload is on.

**Switching back to Firebase:** set `kCloudUploadEnabled = true` and follow [Connecting to Firebase](#connecting-to-firebase). Register the board with its own secret so the code on the display keeps working: `npm run provision -- --device FRIDGE-XXXX --secret XXXXXX --device-uid <uid> --write`.

## Default wiring

Full guide with diagrams, safe pins, power and troubleshooting: [WIRING.md](WIRING.md).

| Part | Pin | Notes |
|---|---|---|
| DS18B20 data, 5 probes in parallel | GPIO 21 | one 4.7 kΩ pull-up to 3V3 |
| DHT22 | GPIO 4 | 10 kΩ pull-up if it's the bare sensor |
| Door reed switch | GPIO 27 | other side to GND; closed door = LOW |
| Shelf IR sensor (HW-488) | GPIO 32 | LOW = item present |
| I2C: DS3231, 16x2 LCD, OLED | SDA GPIO 23, SCL GPIO 22 | LCD through a level shifter |
| Green LED / red LED | GPIO 18 / GPIO 19 | 220 Ω each |
| Buzzer | GPIO 25 | through a transistor |

Change them in `config.h`. Use `-1` for a sensor, LED or buzzer that isn't wired. Swapping a sensor type means changing only its module.

## Tests

```bash
pio test -e native
```

Covers the reading JSON (against the data contract), temperature warning thresholds, alarm rules, LCD text, database keys and device ID rules. These run on your computer, no board needed. The hardware modules are checked by building (`pio run`) and by the final tests in step 12 of the integration guide.

## Before production

- **Database rules:** publish `database.rules.json` and sign the board in. In test mode anyone with the URL can read and change the data.
- **Device password:** it sits in flash in plain text. Anyone with the board can read it, and it only allows writing that one box's data. Use a unique account per box and rotate it in Firebase if a board is lost.
