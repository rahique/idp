#include "TemperatureSensor.h"

#include <string.h>

#include "Logger.h"

namespace {
constexpr uint8_t kResolutionBits = 11;      // 0.125 °C, about 375 ms per conversion
constexpr float kPowerOnResetValue = 85.0f;  // DS18B20 reports this before its first real conversion

void formatAddress(const DeviceAddress address, char* out) {
  for (uint8_t i = 0; i < 8; i++) sprintf(out + i * 2, "%02X", address[i]);
}
}  // namespace

TemperatureSensor::TemperatureSensor(uint8_t pin, uint8_t expectedProbes)
    : oneWire_(pin), sensors_(&oneWire_), expected_(expectedProbes < kMaxProbes ? expectedProbes : kMaxProbes) {}

void TemperatureSensor::begin() {
  sensors_.begin();
  scan();
}

void TemperatureSensor::scan() {
  const uint8_t before = found_;
  sensors_.begin();  // re-enumerates the bus
  found_ = 0;
  DeviceAddress address;
  for (uint8_t i = 0; i < sensors_.getDeviceCount() && found_ < expected_; i++) {
    if (sensors_.getAddress(address, i)) memcpy(addresses_[found_++], address, sizeof(DeviceAddress));
  }
  // Sort by address so the order never depends on how the bus enumerated them.
  for (uint8_t i = 1; i < found_; i++) {
    for (uint8_t j = i; j > 0 && memcmp(addresses_[j - 1], addresses_[j], sizeof(DeviceAddress)) > 0; j--) {
      DeviceAddress tmp;
      memcpy(tmp, addresses_[j], sizeof(DeviceAddress));
      memcpy(addresses_[j], addresses_[j - 1], sizeof(DeviceAddress));
      memcpy(addresses_[j - 1], tmp, sizeof(DeviceAddress));
    }
  }
  for (uint8_t i = 0; i < found_; i++) sensors_.setResolution(addresses_[i], kResolutionBits);

  if (found_ == before) return;
  LOG_INFO("temp", "%u of %u DS18B20 probe(s) found", static_cast<unsigned>(found_),
           static_cast<unsigned>(expected_));
  for (uint8_t i = 0; i < found_; i++) {
    char hex[17];
    formatAddress(addresses_[i], hex);
    LOG_INFO("temp", "  probe %u = %s", static_cast<unsigned>(i + 1), hex);
  }
}

void TemperatureSensor::read(float* celsius, bool* valid) {
  if (found_ < expected_) scan();  // a probe was missing: maybe it has been plugged in since

  sensors_.requestTemperatures();  // all probes convert at the same time
  for (uint8_t i = 0; i < expected_; i++) {
    valid[i] = false;
    celsius[i] = 0.0f;
    if (i >= found_) continue;
    const float value = sensors_.getTempC(addresses_[i]);
    if (value == DEVICE_DISCONNECTED_C || value == kPowerOnResetValue) {
      LOG_WARN("temp", "probe %u: invalid reading (%.1f)", static_cast<unsigned>(i + 1), value);
      continue;
    }
    celsius[i] = value;
    valid[i] = true;
  }
}
