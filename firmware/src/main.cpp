// IDP Fridge firmware: the actual program.
//
// Every module (sensors, WiFi, clock, Firebase, buffer) lives in lib/<Module>/.
// This file wires them together and decides WHEN to take and send a reading:
//   - every config::kReadingIntervalMs, and
//   - immediately when the door or a shelf compartment changes.
// Each reading goes to Firebase (config::kCloudUploadEnabled), to the local
// HTTP API the dashboard can read directly (config::kLocalApiEnabled), and to
// the OLED display.
// Hardware layout and limits: include/config.h. Credentials: include/secrets.h.

#include <Arduino.h>
#include <WiFi.h>

#include "DeviceId.h"
#include "Display.h"
#include "DoorSensor.h"
#include "FirebaseAuth.h"
#include "LocalApi.h"
#include "Logger.h"
#include "PairingSecret.h"
#include "Reading.h"
#include "ReadingBuffer.h"
#include "RtdbClient.h"
#include "SecureClient.h"
#include "ShelfSensors.h"
#include "SyncService.h"
#include "TemperatureSensor.h"
#include "TimeSync.h"
#include "WifiManager.h"
#include "config.h"

#if __has_include("secrets.h")
#include "secrets.h"
#else
#error "Missing include/secrets.h: copy include/secrets.example.h to include/secrets.h and fill it in."
#endif

// ---- Modules ----------------------------------------------------------------
static WifiManager wifi(WIFI_SSID, WIFI_PASSWORD, config::kWifiRetryIntervalMs);
static TimeSync timeSync;
static TemperatureSensor temperature(config::kOneWirePin, config::kTempProbeCount);
static DoorSensor door(config::kDoorPin, config::kDoorOpenLevel, config::kDebounceMs);
static ShelfSensors shelf(config::kShelfPins, config::kShelfRows, config::kShelfCols,
                          config::kShelfFilledLevel, config::kDebounceMs);
static FirebaseAuth auth(FIREBASE_API_KEY, FIREBASE_DEVICE_EMAIL, FIREBASE_DEVICE_PASSWORD);
static RtdbClient database(FIREBASE_DATABASE_URL, auth);
static ReadingBuffer buffer(config::kBufferPath, config::kBufferMaxBytes);
static LocalApi localApi(config::kLocalApiPort, config::kLocalHistorySize);
static Display display(config::kDisplaySdaPin, config::kDisplaySclPin, config::kDisplayI2cAddress);

// Built in setup() once the device ID is known (only when the cloud upload is on).
static SyncService* uploader = nullptr;
static std::string deviceId;
static std::string pairingSecret;

static uint32_t lastReadingMs = 0;
static bool clockWasSynced = false;

// ---- Helpers ----------------------------------------------------------------
static std::string resolveDeviceId() {
  std::string id = DEVICE_ID;
  if (id.empty()) {
    uint8_t mac[6];
    WiFi.macAddress(mac);
    id = fridge::deviceIdFromMac(mac);
    LOG_INFO("main", "DEVICE_ID not set, derived %s from the MAC address", id.c_str());
  }
  return id;
}

static fridge::Reading takeReading() {
  fridge::Reading reading;
  reading.timestamp = timeSync.nowEpoch();

  float celsius[TemperatureSensor::kMaxProbes];
  bool valid[TemperatureSensor::kMaxProbes];
  temperature.read(celsius, valid);
  // A failed probe is sent as null; with none valid, temperature is left out ("No data").
  reading.setTemperatures(celsius, valid, temperature.probeCount(), config::kTempMinC, config::kTempMaxC);

  if (door.wired()) reading.setDoor(door.isOpen());  // else: left out, the dashboard shows "Unknown"

  if (reading.setGrid(shelf.rows(), shelf.cols())) {
    for (uint8_t row = 0; row < shelf.rows(); row++) {
      for (uint8_t col = 0; col < shelf.cols(); col++) {
        reading.setCompartment(row, col, shelf.state(row, col));
      }
    }
  }
  return reading;
}

// What the display shows on its bottom line: the IP to put in NEXT_PUBLIC_DEVICE_URL.
static String networkAddress() {
  return wifi.connected() ? WiFi.localIP().toString() : String("No WiFi");
}

// Starts the local API the first time WiFi is up.
static void startLocalApiWhenOnline() {
  if (!config::kLocalApiEnabled || localApi.started() || !wifi.connected()) return;
  localApi.begin(deviceId, pairingSecret);
  LOG_INFO("main", "dashboard can read http://%s/api/reading", WiFi.localIP().toString().c_str());
}

// ---- Arduino entry points -----------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(200);
  LOG_INFO("main", "IDP Fridge firmware starting");

#ifdef FRIDGE_ROOT_CA
  setSecureClientRootCa(FRIDGE_ROOT_CA);
#else
  LOG_WARN("main", "FRIDGE_ROOT_CA not set: TLS certificates are not verified");
#endif

  if (config::kDisplayEnabled) display.begin();
  display.showStatus("Connecting WiFi", "");

  wifi.begin();  // first, so the MAC address is available below
  deviceId = resolveDeviceId();
  if (!fridge::isValidDeviceId(deviceId)) {
    LOG_ERROR("main", "invalid device ID '%s' (expected e.g. FRIDGE-A1B2); halting", deviceId.c_str());
    display.showStatus("Bad DEVICE_ID", "");
    while (true) delay(1000);
  }
  LOG_INFO("main", "device ID %s", deviceId.c_str());

  // After wifi.begin(): the hardware random generator is only truly random with the radio on.
#ifdef PAIRING_SECRET
  pairingSecret = loadPairingSecret(PAIRING_SECRET);
#else
  pairingSecret = loadPairingSecret("");
#endif
  const std::string code = fridge::pairingCode(deviceId, pairingSecret);
  LOG_INFO("main", "pairing code %s (enter it in the dashboard: Connect box)", code.c_str());
  display.setPairingCode(code.c_str());

  temperature.begin();
  door.begin();
  shelf.begin();

  if (config::kCloudUploadEnabled) {
    buffer.begin();
    static SyncService syncService(deviceId, database, buffer, wifi, config::kUploadChunkLines,
                                   config::kMaxChunksPerFlush);
    uploader = &syncService;
  } else {
    LOG_INFO("main", "Firebase upload off (config::kCloudUploadEnabled)");
  }

  timeSync.begin();  // NTP keeps retrying by itself until WiFi is up
  if (!wifi.waitForConnection(config::kWifiConnectTimeoutMs)) {
    LOG_WARN("main", "no WiFi yet, will keep retrying in the background");
  }
  startLocalApiWhenOnline();
  display.showStatus(wifi.connected() ? "Waiting for clock" : "No WiFi, retrying", networkAddress());
}

void loop() {
  wifi.update();
  startLocalApiWhenOnline();
  localApi.update();
  const bool doorChanged = door.update();
  const bool shelfChanged = shelf.update();

  // No readings until the clock is set: every reading carries the time it was measured.
  if (!timeSync.synced()) {
    delay(50);
    return;
  }
  if (!clockWasSynced) {
    clockWasSynced = true;
    lastReadingMs = millis() - config::kReadingIntervalMs;  // take the first reading right away
    LOG_INFO("main", "clock synced, epoch %lu", static_cast<unsigned long>(timeSync.nowEpoch()));
  }

  const uint32_t now = millis();
  const uint32_t sinceLast = now - lastReadingMs;
  const bool due = sinceLast >= config::kReadingIntervalMs;
  const bool event = (doorChanged || shelfChanged) && sinceLast >= config::kMinEventGapMs;

  if (due || event) {
    lastReadingMs = now;
    const fridge::Reading reading = takeReading();
    if (config::kLocalApiEnabled) localApi.record(fridge::toJson(reading));
    if (uploader != nullptr) uploader->submit(reading);
    display.showReading(reading, networkAddress());
    if (reading.hasTemperature) {
      LOG_INFO("main", "reading: warmest %.1f C, %u of %u probes", reading.temperature,
               static_cast<unsigned>(temperature.foundCount()), static_cast<unsigned>(temperature.probeCount()));
    }
  }

  delay(20);
}
