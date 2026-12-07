#pragma once
// NTP clock. Readings are timestamped with real UTC time, so nothing may be
// recorded until synced() is true (docs/ESP32-INTEGRATION.md step 5).
// A box that must run without internet at boot needs a DS3231 RTC instead.

#include <Arduino.h>

class TimeSync {
 public:
  void begin();
  bool synced() const;
  // Unix seconds (UTC). Only meaningful when synced().
  uint32_t nowEpoch() const;

 private:
  // Anything before Nov 2023 means the clock was never set.
  static constexpr time_t kMinValidEpoch = 1700000000;
};
