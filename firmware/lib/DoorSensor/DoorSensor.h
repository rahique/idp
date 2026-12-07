#pragma once
// Reed switch on the door, with debouncing.

#include <Arduino.h>

class DoorSensor {
 public:
  static constexpr int8_t kUnwired = -1;

  // pin: kUnwired when no switch is connected (the reading then leaves the door out).
  // openLevel: the pin level (0/1) that means "door open".
  DoorSensor(int8_t pin, uint8_t openLevel, uint32_t debounceMs);

  void begin();
  // Call every loop. Returns true when the stable state just changed.
  bool update();
  bool wired() const { return pin_ != kUnwired; }
  bool isOpen() const { return open_; }

 private:
  int8_t pin_;
  uint8_t openLevel_;
  uint32_t debounceMs_;
  bool open_ = false;       // debounced state
  bool lastRawOpen_ = false;
  uint32_t rawChangedMs_ = 0;
};
