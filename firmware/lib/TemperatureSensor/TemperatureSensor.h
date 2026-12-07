#pragma once
// DS18B20 probes sharing one one-wire bus (one data pin, one 4.7k pull-up).
// Probes are ordered by their factory serial number (ROM address), so "probe 1"
// stays the same probe across restarts. The serial log lists them at boot.

#include <Arduino.h>
#include <DallasTemperature.h>
#include <OneWire.h>

class TemperatureSensor {
 public:
  static constexpr uint8_t kMaxProbes = 8;

  // expectedProbes: how many probes are wired. Fewer found = the missing ones read as invalid.
  TemperatureSensor(uint8_t pin, uint8_t expectedProbes);

  void begin();
  uint8_t probeCount() const { return expected_; }
  uint8_t foundCount() const { return found_; }

  // Measures every probe at once (about 0.4 s). Fills celsius[0..probeCount()-1];
  // valid[i] is false when probe i is missing or returned an invalid value.
  void read(float* celsius, bool* valid);

 private:
  void scan();

  OneWire oneWire_;
  DallasTemperature sensors_;
  uint8_t expected_;
  uint8_t found_ = 0;
  DeviceAddress addresses_[kMaxProbes];
};
