#pragma once
// SSD1306 OLED (128x64, I2C): the board's address, the temperatures, and the
// pairing code to type into the dashboard. If no display answers at begin(),
// every call does nothing.

#include <Adafruit_SSD1306.h>
#include <Arduino.h>

#include "Reading.h"

class Display {
 public:
  Display(uint8_t sdaPin, uint8_t sclPin, uint8_t i2cAddress);

  bool begin();
  // Shown on the bottom line of every screen once known.
  void setPairingCode(const String& code) { pairingCode_ = code; }
  // A one-line status while there is no reading yet, e.g. "Connecting WiFi".
  void showStatus(const char* status, const String& address);
  void showReading(const fridge::Reading& reading, const String& address);

 private:
  void frame(const String& address);

  uint8_t sdaPin_;
  uint8_t sclPin_;
  uint8_t address_;
  Adafruit_SSD1306 oled_;
  bool ready_ = false;
  String pairingCode_;
};
