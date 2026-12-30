// IDP Fridge firmware: the actual program.
//
// Every module (sensors, WiFi, clock, Firebase, buffer) lives in lib/<Module>/.
// This file wires them together and decides WHEN to take and send a reading:
//   - every config::kReadingIntervalMs, and
//   - immediately when the door or the shelf changes.
// Each reading goes to Firebase (config::kCloudUploadEnabled) or, without it, to the
// local HTTP API the dashboard can read directly. It is also shown on the LCD and OLED,
// and decides what the LEDs and buzzer do.
// Hardware layout and limits: include/config.h. Credentials: include/secrets.h.

#include <Arduino.h>
#include <WiFi.h>

#include "AirSensor.h"
#include "AlarmPolicy.h"
#include "DeviceId.h"
#include "Display.h"
#include "DoorSensor.h"
#include "FirebaseAuth.h"
#include "I2cBus.h"
#include "LcdDisplay.h"
#include "LocalApi.h"
#include "Logger.h"
#include "PairingSecret.h"
#include "Reading.h"
#include "ReadingBuffer.h"
#include "RealTimeClock.h"
#include "RtdbClient.h"
#include "SecureClient.h"
#include "ShelfSensors.h"
#include "StatusIndicator.h"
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
static I2cBus i2c(config::kI2cSdaPin, config::kI2cSclPin);
static RealTimeClock rtc(i2c);
static TimeSync timeSync(rtc);
static TemperatureSensor temperature(config::kOneWirePin, config::kTempProbeCount);
static AirSensor air(config::kAirSensorPin);
static DoorSensor door(config::kDoorPin, config::kDoorOpenLevel, config::kDebounceMs);
static ShelfSensors shelf(config::kShelfPins, config::kShelfRows, config::kShelfCols,
                          config::kShelfFilledLevel, config::kDebounceMs, config::kShelfEnablePin);
static FirebaseAuth auth(FIREBASE_API_KEY, FIREBASE_DEVICE_EMAIL, FIREBASE_DEVICE_PASSWORD);
static RtdbClient database(FIREBASE_DATABASE_URL, auth);
static ReadingBuffer buffer(config::kBufferPath, config::kBufferMaxBytes);
static LocalApi localApi(config::kLocalApiPort, config::kLocalHistorySize);
static Display oled(i2c, config::kOledI2cAddress);
static LcdDisplay lcd(i2c, config::kLcdPageMs);
static fridge::AlarmPolicy alarmPolicy(config::kDoorOpenAlarmMs);
static StatusIndicator indicator(config::kGreenLedPin, config::kRedLedPin, config::kBuzzerPin,
                                 config::kBuzzerOnLevel);

// Built in setup() once the device ID is known (only when the cloud upload is on).
static SyncService* uploader = nullptr;
static std::string deviceId;
static std::string pairingSecret;

static fridge::Reading latestReading;
static uint32_t lastReadingMs = 0;
static bool changePending = false;  // door or shelf changed since the last reading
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

  float airCelsius = 0.0f;
  float humidity = 0.0f;
  if (air.read(airCelsius, humidity)) {
    reading.setAir(airCelsius, humidity);
    // A box without DS18B20 probes (kTempProbeCount = 0) uses the DHT22's temperature.
    if (temperature.probeCount() == 0) reading.setTemperature(airCelsius, config::kTempMinC, config::kTempMaxC);
  }

  if (door.wired()) reading.setDoor(door.isOpen());  // else: left out, the dashboard shows "Unknown"

  if (shelf.rows() == 1 && shelf.cols() == 1) {  // one sensor for the whole shelf
    const fridge::Occupancy state = shelf.state(0, 0);
    if (state != fridge::Occupancy::Unknown) reading.setShelf(state == fridge::Occupancy::Filled);
  } else if (reading.setGrid(shelf.rows(), shelf.cols())) {
    for (uint8_t row = 0; row < shelf.rows(); row++) {
      for (uint8_t col = 0; col < shelf.cols(); col++) {
        reading.setCompartment(row, col, shelf.state(row, col));
      }
    }
  }
  return reading;
}

static void showStatus(const char* status, const String& address = "") {
  oled.showStatus(status, address);
  lcd.showStatus(status);
}

// Shown on the displays. Without Firebase, this is the IP to put in NEXT_PUBLIC_DEVICE_URL.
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
#endif

  indicator.begin();
  i2c.begin();
  oled.begin();
  lcd.begin();
  rtc.begin();
  showStatus("Connecting WiFi");

  wifi.begin();  // first, so the MAC address is available below
  deviceId = resolveDeviceId();
  if (!fridge::isValidDeviceId(deviceId)) {
    LOG_ERROR("main", "invalid device ID '%s' (expected e.g. FRIDGE-A1B2); halting", deviceId.c_str());
    showStatus("Bad DEVICE_ID");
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
  oled.setPairingCode(code.c_str());
  lcd.setPairingCode(code);

  temperature.begin();
  air.begin();
  door.begin();
  shelf.begin();

  if (config::kCloudUploadEnabled && !database.configured()) {
    LOG_ERROR("main", "FIREBASE_DATABASE_URL is not set in secrets.h: readings are NOT uploaded");
  } else if (config::kCloudUploadEnabled) {
    if (!auth.enabled()) LOG_WARN("main", "FIREBASE_API_KEY is empty: uploading without signing in (test mode only)");
    buffer.begin();
    static SyncService syncService(deviceId, database, buffer, wifi, config::kUploadChunkLines,
                                   config::kMaxChunksPerFlush);
    uploader = &syncService;
  } else {
    LOG_INFO("main", "Firebase upload off (config::kCloudUploadEnabled)");
  }

  timeSync.begin();  // from the DS3231 right away; NTP keeps retrying until WiFi is up
  if (!wifi.waitForConnection(config::kWifiConnectTimeoutMs)) {
    LOG_WARN("main", "no WiFi yet, will keep retrying in the background");
  }
  startLocalApiWhenOnline();
  showStatus(wifi.connected() ? "Waiting for clock" : "No WiFi, retry", networkAddress());
}

void loop() {
  wifi.update();
  startLocalApiWhenOnline();
  localApi.update();
  timeSync.update();
  lcd.update();
  // Both must run every loop, so no short-circuit. Kept until a reading reports the change.
  const bool doorChanged = door.update();
  const bool shelfChanged = shelf.update();
  changePending = changePending || doorChanged || shelfChanged;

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
  const bool event = changePending && sinceLast >= config::kMinEventGapMs;

  if (due || event) {
    lastReadingMs = now;
    changePending = false;
    latestReading = takeReading();
    const fridge::Reading& reading = latestReading;
    // Before the upload, which can take seconds.
    indicator.show(alarmPolicy.evaluate(reading, door.wired() && door.isOpen(), millis()));
    const String address = networkAddress();
    oled.showReading(reading, address);
    lcd.showReading(reading, address.c_str());
    if (config::kLocalApiEnabled) localApi.record(fridge::toJson(reading));
    if (uploader != nullptr) uploader->submit(reading);
    if (reading.hasTemperature) {
      LOG_INFO("main", "reading: warmest %.1f C, %u of %u probes", reading.temperature,
               static_cast<unsigned>(temperature.foundCount()), static_cast<unsigned>(temperature.probeCount()));
    }
  }

  // Every loop, not only with a new reading: the door may have been open too long by now.
  if (latestReading.timestamp > 0) {
    indicator.show(alarmPolicy.evaluate(latestReading, door.wired() && door.isOpen(), millis()));
  }

  delay(20);
}
