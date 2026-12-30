#include "Display.h"

#include "Logger.h"

namespace {
constexpr uint8_t kWidth = 128;
constexpr uint8_t kHeight = 64;
constexpr uint32_t kBusHz = 100000;  // shared with the LCD, which allows no more
}  // namespace

// Layout (6x8 px characters, 21 per line):
//   y 0   192.168.1.42                       the address for NEXT_PUBLIC_DEVICE_URL
//   y12   12.4 C          (2x size)           warmest probe, humidity on the right
//   y30   TOO WARM            Door shut
//   y42   4.1 4.3 --  4.0 4.2                 every probe in order, "--" = no reading
//   y56   FRIDGE-A1B2-7K9P2Q                  pairing code

Display::Display(I2cBus& bus, uint8_t i2cAddress)
    : bus_(bus), address_(i2cAddress), oled_(kWidth, kHeight, &bus.wire(), -1, kBusHz, kBusHz) {}

bool Display::begin() {
  // The library doesn't notice a missing display, so ask the bus. The bus is already started.
  ready_ = bus_.present(address_) && oled_.begin(SSD1306_SWITCHCAPVCC, address_, true, false);
  if (!ready_) {
    LOG_WARN("display", "no SSD1306 at 0x%02X, continuing without a display", address_);
    return false;
  }
  oled_.setTextColor(SSD1306_WHITE);
  showStatus("Starting", "");
  return true;
}

void Display::frame(const String& address) {
  oled_.clearDisplay();
  oled_.setTextSize(1);
  oled_.setCursor(0, 0);
  oled_.print(address.length() > 0 ? address : String("IDP FRIDGE"));
  oled_.drawFastHLine(0, 9, kWidth, SSD1306_WHITE);
  oled_.setCursor(0, 56);
  oled_.print(pairingCode_);
}

void Display::showStatus(const char* status, const String& address) {
  if (!ready_) return;
  frame(address);
  oled_.setCursor(0, 28);
  oled_.print(status);
  oled_.display();
}

void Display::showReading(const fridge::Reading& reading, const String& address) {
  if (!ready_) return;
  frame(address);

  oled_.setTextSize(2);
  oled_.setCursor(0, 12);
  if (reading.hasTemperature) {
    oled_.printf("%.1f C", reading.temperature);
  } else {
    oled_.print("-- C");
  }

  oled_.setTextSize(1);
  if (reading.hasAir) {
    oled_.setCursor(90, 16);
    oled_.printf("%.0f%%RH", reading.humidity);
  }
  oled_.setCursor(0, 30);
  if (!reading.hasTemperature) {
    oled_.print("No probe reading");
  } else if (reading.warning == fridge::TempWarning::High) {
    oled_.print("TOO WARM");
  } else if (reading.warning == fridge::TempWarning::Low) {
    oled_.print("TOO COLD");
  } else {
    oled_.print("In range");
  }
  if (reading.hasDoor) {
    oled_.setCursor(72, 30);
    oled_.print(reading.doorOpen ? "Door open" : "Door shut");
  }

  oled_.setCursor(0, 42);
  for (uint8_t i = 0; i < reading.probeCount && i < 5; i++) {
    if (reading.probeValid[i]) {
      oled_.printf("%.1f ", reading.probes[i]);  // up to 4 characters for -9.9..99.9
    } else {
      oled_.print("--  ");
    }
  }
  oled_.display();
}
