#pragma once
// The I2C bus shared by the RTC and both displays. Started once, before any of them.

#include <Arduino.h>
#include <Wire.h>

class I2cBus {
 public:
  I2cBus(uint8_t sdaPin, uint8_t sclPin);

  // Starts the bus at 100 kHz (the LCD backpack's maximum) and logs what answers.
  void begin();
  // True when a device acknowledges this address.
  bool present(uint8_t address);
  TwoWire& wire() { return Wire; }

 private:
  uint8_t sdaPin_;
  uint8_t sclPin_;
};
