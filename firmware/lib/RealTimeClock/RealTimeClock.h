#pragma once
// DS3231 battery-backed clock (UTC). Lets the box timestamp readings when it
// starts without internet. Without a DS3231, every call does nothing.

#include <Arduino.h>
#include <RTClib.h>

#include "I2cBus.h"

class RealTimeClock {
 public:
  explicit RealTimeClock(I2cBus& bus);

  bool begin();
  // Unix seconds. False when there is no clock, or it lost power and was never set again.
  bool read(uint32_t& epoch);
  void write(uint32_t epoch);

 private:
  static constexpr uint8_t kAddress = 0x68;

  I2cBus& bus_;
  RTC_DS3231 rtc_;
  bool ready_ = false;
};
