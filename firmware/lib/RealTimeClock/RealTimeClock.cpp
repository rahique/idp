#include "RealTimeClock.h"

#include "Logger.h"

RealTimeClock::RealTimeClock(I2cBus& bus) : bus_(bus) {}

bool RealTimeClock::begin() {
  ready_ = bus_.present(kAddress) && rtc_.begin(&bus_.wire());
  if (!ready_) LOG_WARN("rtc", "no DS3231 at 0x%02X, the clock needs internet at every start", kAddress);
  return ready_;
}

bool RealTimeClock::read(uint32_t& epoch) {
  if (!ready_) return false;
  if (rtc_.lostPower()) {
    LOG_WARN("rtc", "time not set (new or empty battery?), waiting for internet time");
    return false;
  }
  const DateTime now = rtc_.now();
  if (!now.isValid()) return false;
  epoch = now.unixtime();
  return true;
}

void RealTimeClock::write(uint32_t epoch) {
  if (ready_) rtc_.adjust(DateTime(epoch));  // also clears the "lost power" flag
}
