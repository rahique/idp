#pragma once
// Hardware layout and behaviour settings. Everything you may need to change
// for a different box lives here; credentials live in secrets.h instead.

#include <stddef.h>
#include <stdint.h>

namespace config {

// ---- Where readings go -----------------------------------------------------
// Firebase upload. Off while testing against the dashboard over the local
// network (NEXT_PUBLIC_DATA_SOURCE=device); turn on once the database is set up.
constexpr bool kCloudUploadEnabled = false;

// Local HTTP API on port 80: GET /api/reading and /api/readings, read by the
// dashboard's "device" data source. Read-only and unauthenticated: anyone on
// the same network can read the sensor values. Turn off for production.
constexpr bool kLocalApiEnabled = true;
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

// Door reed switch to GND, using the internal pull-up. Magnet at the door is
// closed = switch closed = LOW, so HIGH means the door is open.
// Planned pin: 27. -1 until the switch is wired, so the dashboard shows "Unknown"
// instead of reading a floating pin as "open".
constexpr int8_t kDoorPin = -1;
constexpr uint8_t kDoorOpenLevel = 1;

// Shelf compartment sensors (e.g. IR obstacle sensors), one pin per
// compartment in row-major order: A1, A2, A3, B1, B2, B3.
// Use -1 for a compartment with no sensor; it is reported as null (no reading).
// Rows and columns must match the grid drawn in the Shelf Builder (max 10x10).
// Planned pins: {32, 33, 25, 26, 14, 13}. All -1 until the sensors are wired.
constexpr uint8_t kShelfRows = 2;
constexpr uint8_t kShelfCols = 3;
constexpr int8_t kShelfPins[kShelfRows * kShelfCols] = {-1, -1, -1, -1, -1, -1};
// Level read when an item blocks the sensor (compartment filled).
constexpr uint8_t kShelfFilledLevel = 0;

constexpr uint32_t kDebounceMs = 80;

// SSD1306 OLED, 128x64, I2C. Shows the temperature and the dashboard address.
// Set kDisplayEnabled = false if no display is connected.
constexpr bool kDisplayEnabled = true;
constexpr uint8_t kDisplaySdaPin = 23;
constexpr uint8_t kDisplaySclPin = 22;
constexpr uint8_t kDisplayI2cAddress = 0x3C;

// ---- Temperature limits for the device's own tempWarning ------------------
constexpr float kTempMinC = 2.0f;
constexpr float kTempMaxC = 8.0f;

// ---- Offline buffer (LittleFS) --------------------------------------------
constexpr const char* kBufferPath = "/buffer.jsonl";
constexpr size_t kBufferMaxBytes = 256UL * 1024UL;  // oldest readings dropped beyond this
constexpr size_t kUploadChunkLines = 100;            // readings per PATCH request
constexpr uint8_t kMaxChunksPerFlush = 5;            // keeps one loop pass short

}  // namespace config
