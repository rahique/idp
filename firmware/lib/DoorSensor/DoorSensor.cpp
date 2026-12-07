#include "DoorSensor.h"

DoorSensor::DoorSensor(int8_t pin, uint8_t openLevel, uint32_t debounceMs)
    : pin_(pin), openLevel_(openLevel), debounceMs_(debounceMs) {}

void DoorSensor::begin() {
  if (!wired()) return;
  pinMode(pin_, INPUT_PULLUP);
  open_ = lastRawOpen_ = (digitalRead(pin_) == openLevel_);
  rawChangedMs_ = millis();
}

bool DoorSensor::update() {
  if (!wired()) return false;
  const bool raw = (digitalRead(pin_) == openLevel_);
  const uint32_t now = millis();

  if (raw != lastRawOpen_) {
    lastRawOpen_ = raw;
    rawChangedMs_ = now;
    return false;
  }
  if (raw != open_ && now - rawChangedMs_ >= debounceMs_) {
    open_ = raw;
    return true;
  }
  return false;
}
