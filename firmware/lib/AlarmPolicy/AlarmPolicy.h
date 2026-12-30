#pragma once
// Decides what the LEDs and buzzer should say. No Arduino includes: unit-tested on the host.

#include <stdint.h>

#include "Reading.h"

namespace fridge {

enum class AlarmLevel : uint8_t {
  Ok,       // everything in range
  Warning,  // needs a look: door open, or no temperature reading
  Alarm,    // act now: temperature out of range, or the door left open
};

class AlarmPolicy {
 public:
  // The door may stay open this long before a warning becomes an alarm.
  explicit AlarmPolicy(uint32_t doorOpenLimitMs) : doorOpenLimitMs_(doorOpenLimitMs) {}

  // Call every loop with the latest reading and the live door state.
  AlarmLevel evaluate(const Reading& latest, bool doorOpen, uint32_t nowMs);

 private:
  uint32_t doorOpenLimitMs_;
  bool doorWasOpen_ = false;
  uint32_t doorOpenedMs_ = 0;
};

}  // namespace fridge
