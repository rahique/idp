#pragma once
// 16x2 character LCD with a PCF8574 I2C backpack. Turns through the pages of
// LcdText. If no LCD answers at begin(), every call does nothing.

#include <Arduino.h>
#include <LiquidCrystal_I2C.h>

#include <memory>
#include <string>
#include <vector>

#include "I2cBus.h"
#include "LcdText.h"
#include "Reading.h"

class LcdDisplay {
 public:
  LcdDisplay(I2cBus& bus, uint32_t pageMs);

  // Looks for the backpack at 0x27, then 0x3F (the two common versions).
  bool begin();
  void setPairingCode(const std::string& code) { pairingCode_ = code; }
  // A one-line status while there is no reading yet, e.g. "Connecting WiFi".
  void showStatus(const char* status);
  void showReading(const fridge::Reading& reading, const std::string& address);
  // Call every loop: turns the page when it is time.
  void update();

 private:
  void draw(const fridge::LcdPage& page);

  I2cBus& bus_;
  uint32_t pageMs_;
  std::unique_ptr<LiquidCrystal_I2C> lcd_;  // null = no LCD
  std::string pairingCode_;
  std::vector<fridge::LcdPage> pages_;
  size_t page_ = 0;
  uint32_t pageShownMs_ = 0;
};
