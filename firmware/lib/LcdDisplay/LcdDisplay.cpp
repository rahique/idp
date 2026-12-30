#include "LcdDisplay.h"

#include "Logger.h"

LcdDisplay::LcdDisplay(I2cBus& bus, uint32_t pageMs) : bus_(bus), pageMs_(pageMs) {}

bool LcdDisplay::begin() {
  for (const uint8_t address : {0x27, 0x3F}) {
    if (!bus_.present(address)) continue;
    lcd_.reset(new LiquidCrystal_I2C(address, fridge::kLcdColumns, 2));
    lcd_->init();
    lcd_->backlight();
    LOG_INFO("lcd", "16x2 LCD at 0x%02X", address);
    showStatus("Starting");
    return true;
  }
  LOG_WARN("lcd", "no LCD at 0x27 or 0x3F, continuing without it");
  return false;
}

void LcdDisplay::showStatus(const char* status) {
  if (lcd_ && pages_.empty()) draw({"IDP Fridge", status});
}

void LcdDisplay::showReading(const fridge::Reading& reading, const std::string& address) {
  if (!lcd_) return;
  pages_ = fridge::lcdPages(reading, address, pairingCode_);
  if (page_ >= pages_.size()) page_ = 0;
  draw(pages_[page_]);
}

void LcdDisplay::update() {
  if (!lcd_ || pages_.empty() || millis() - pageShownMs_ < pageMs_) return;
  page_ = (page_ + 1) % pages_.size();
  pageShownMs_ = millis();
  draw(pages_[page_]);
}

void LcdDisplay::draw(const fridge::LcdPage& page) {
  lcd_->setCursor(0, 0);
  lcd_->print(fridge::lcdLine(page.top).c_str());
  lcd_->setCursor(0, 1);
  lcd_->print(fridge::lcdLine(page.bottom).c_str());
}
