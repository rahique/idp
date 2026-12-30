#pragma once
// The clock behind every timestamp. Starts from the DS3231 if there is one, so
// readings can be taken offline, then follows NTP and keeps the DS3231 correct.
// Nothing may be recorded until synced() is true (docs/ESP32-INTEGRATION.md step 5).

#include <Arduino.h>

#include "RealTimeClock.h"

class TimeSync {
 public:
  explicit TimeSync(RealTimeClock& rtc);

  void begin();
  // Call every loop: copies the time to the DS3231 after each NTP sync (about hourly).
  void update();
  bool synced() const;
  // Unix seconds (UTC). Only meaningful when synced().
  uint32_t nowEpoch() const;

 private:
  // Anything before Nov 2023 means the clock was never set.
  static constexpr uint32_t kMinValidEpoch = 1700000000;

  RealTimeClock& rtc_;
};
