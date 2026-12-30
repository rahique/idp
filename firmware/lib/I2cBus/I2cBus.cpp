#include "I2cBus.h"

#include "Logger.h"

namespace {
constexpr uint32_t kClockHz = 100000;
}

I2cBus::I2cBus(uint8_t sdaPin, uint8_t sclPin) : sdaPin_(sdaPin), sclPin_(sclPin) {}

void I2cBus::begin() {
  Wire.begin(static_cast<int>(sdaPin_), static_cast<int>(sclPin_), kClockHz);
  uint8_t count = 0;
  for (uint8_t address = 0x08; address < 0x78; address++) {
    if (!present(address)) continue;
    count++;
    LOG_INFO("i2c", "device at 0x%02X", address);
  }
  if (count == 0) LOG_WARN("i2c", "nothing found on SDA %u / SCL %u", sdaPin_, sclPin_);
}

bool I2cBus::present(uint8_t address) {
  Wire.beginTransmission(address);
  return Wire.endTransmission() == 0;
}
