#pragma once
// Green LED, red LED and an active buzzer:
//   Ok       green on
//   Warning  red on, silent
//   Alarm    red blinking, two short beeps every 5 s
// Driven by a timer, so the pattern keeps its rhythm while the main loop waits
// for a sensor or an upload.

#include <Arduino.h>
#include <esp_timer.h>

#include <atomic>

#include "AlarmPolicy.h"

class StatusIndicator {
 public:
  static constexpr int8_t kUnwired = -1;

  // Any pin may be kUnwired. buzzerOnLevel: the pin level (0/1) that makes it sound.
  StatusIndicator(int8_t greenPin, int8_t redPin, int8_t buzzerPin, uint8_t buzzerOnLevel);

  void begin();
  // All off until this is first called.
  void show(fridge::AlarmLevel level);

 private:
  static void onTick(void* self);
  void tick();
  void apply(bool green, bool red, bool buzzer);

  int8_t greenPin_;
  int8_t redPin_;
  int8_t buzzerPin_;
  uint8_t buzzerOnLevel_;
  std::atomic<int8_t> level_{-1};  // fridge::AlarmLevel, -1 = nothing to show yet
  int8_t shownLevel_ = -1;         // used by the timer only
  uint8_t step_ = 0;               // used by the timer only
  esp_timer_handle_t timer_ = nullptr;
};
