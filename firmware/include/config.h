#pragma once
// Hardware layout and behaviour settings. Everything you may need to change
// for a different box lives here; credentials live in secrets.h instead.

#include <stddef.h>
#include <stdint.h>

namespace config {

// ---- Where readings go -----------------------------------------------------
// Firebase upload: every reading goes to the Realtime Database set in secrets.h.
// Set to false to test without Firebase: the dashboard then reads the board over the
// local network instead (NEXT_PUBLIC_DATA_SOURCE=device).
constexpr bool kCloudUploadEnabled = true;

// Local HTTP API on port 80, read by the dashboard's "device" data source. Anyone on
// the same network can read the sensor values, so it is only on without Firebase.
constexpr bool kLocalApiEnabled = !kCloudUploadEnabled;
constexpr uint16_t kLocalApiPort = 80;
// Recent readings kept in RAM for the dashboard's history chart
// (120 x 5 s = the last 10 minutes when only the local API is used).
constexpr size_t kLocalHistorySize = 120;

// ---- Timing ---------------------------------------------------------------
// The dashboard marks a box Offline after 2 minutes without data (D-015).
// With the cloud upload on, every reading is an HTTPS request, so keep it at 30 s.
// Local-only testing reads more often so the dashboard reacts quickly.
constexpr uint32_t kReadingIntervalMs = kCloudUploadEnabled ? 30UL * 1000UL : 5UL * 1000UL;
static_assert(kReadingIntervalMs <= 120UL * 1000UL,
              "Readings must be at most 2 minutes apart or the box shows Offline");
// Minimum gap between event-triggered readings (door / compartment changes).
constexpr uint32_t kMinEventGapMs = 1000;

constexpr uint32_t kWifiConnectTimeoutMs = 20UL * 1000UL;
constexpr uint32_t kWifiRetryIntervalMs = 10UL * 1000UL;

// ---- Pins (change to match your wiring) -----------------------------------
// Pin levels are 0 = LOW and 1 = HIGH. Wiring guide: firmware/WIRING.md.
// -1 means "not connected": that sensor is reported as no data, never as a value.

// DS18B20 temperature probes, all on one data line (one 4.7k pull-up to 3V3).
// Probe 1 is the one with the lowest serial number; the serial log lists them at boot.
constexpr uint8_t kOneWirePin = 21;
constexpr uint8_t kTempProbeCount = 5;  // at most 8

// DHT22 humidity and air temperature sensor.
constexpr int8_t kAirSensorPin = 4;

// Door reed switch to GND, using the internal pull-up. Magnet at the door is
// closed = switch closed = LOW, so HIGH means the door is open.
constexpr int8_t kDoorPin = 27;
constexpr uint8_t kDoorOpenLevel = 1;

// Shelf sensors: HW-488 (KY-032) IR obstacle sensors, OUT pin, LOW = something there.
// One sensor (1 x 1) reports the whole shelf as filled or empty, whatever grid is drawn in
// the Shelf Builder. For one sensor per compartment, set rows and columns to match that
// grid (max 10x10) and list the pins row by row: A1, A2, A3, B1, ... Use -1 for a
// compartment without a sensor.
constexpr uint8_t kShelfRows = 1;
constexpr uint8_t kShelfCols = 1;
constexpr int8_t kShelfPins[kShelfRows * kShelfCols] = {32};
// Level read when an item blocks the sensor (filled).
constexpr uint8_t kShelfFilledLevel = 0;
// The sensors' EN pin (planned: 33). -1 = EN not connected, jumper left on the module.
// REMOVE THE JUMPER before wiring EN and setting this: the jumper ties EN to 3V3, and
// this pin pulls EN to GND. See WIRING.md for when you need it.
constexpr int8_t kShelfEnablePin = -1;

constexpr uint32_t kDebounceMs = 80;

// I2C bus shared by the DS3231 clock, the 16x2 LCD and the OLED. Parts that aren't
// connected are skipped at boot (the serial log lists what was found).
constexpr uint8_t kI2cSdaPin = 23;
constexpr uint8_t kI2cSclPin = 22;
constexpr uint8_t kOledI2cAddress = 0x3C;  // SSD1306, 128x64
constexpr uint32_t kLcdPageMs = 3000;      // the LCD turns its page this often

// ---- LEDs and buzzer --------------------------------------------------------
// Green = all fine. Red = door open or no temperature. Red blinking + beeps =
// temperature out of range, or the door left open longer than kDoorOpenAlarmMs.
constexpr int8_t kGreenLedPin = 18;
constexpr int8_t kRedLedPin = 19;
constexpr int8_t kBuzzerPin = 25;  // through a transistor, see WIRING.md; -1 = silent
constexpr uint8_t kBuzzerOnLevel = 1;
constexpr uint32_t kDoorOpenAlarmMs = 60UL * 1000UL;

// ---- Temperature limits for the device's own tempWarning, LEDs and buzzer ---
// Not linked to the range set in the dashboard: change both.
constexpr float kTempMinC = 2.0f;
constexpr float kTempMaxC = 8.0f;

// ---- Offline buffer (LittleFS) --------------------------------------------
constexpr const char* kBufferPath = "/buffer.jsonl";
constexpr size_t kBufferMaxBytes = 256UL * 1024UL;  // oldest readings dropped beyond this
constexpr size_t kUploadChunkLines = 100;            // readings per PATCH request
constexpr uint8_t kMaxChunksPerFlush = 5;            // keeps one loop pass short

}  // namespace config
