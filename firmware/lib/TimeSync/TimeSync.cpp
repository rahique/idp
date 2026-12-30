#include "TimeSync.h"

#include <esp_sntp.h>
#include <sys/time.h>
#include <time.h>

#include "Logger.h"

TimeSync::TimeSync(RealTimeClock& rtc) : rtc_(rtc) {}

void TimeSync::begin() {
  uint32_t epoch = 0;
  if (rtc_.read(epoch) && epoch >= kMinValidEpoch) {
    timeval now = {};
    now.tv_sec = static_cast<time_t>(epoch);
    settimeofday(&now, nullptr);
    LOG_INFO("time", "clock set from the DS3231");
  }
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // UTC
}

void TimeSync::update() {
  // Reports COMPLETED once per sync, then resets itself.
  if (sntp_get_sync_status() != SNTP_SYNC_STATUS_COMPLETED) return;
  rtc_.write(nowEpoch());
  LOG_INFO("time", "clock set from the internet");
}

bool TimeSync::synced() const { return nowEpoch() >= kMinValidEpoch; }

uint32_t TimeSync::nowEpoch() const { return static_cast<uint32_t>(time(nullptr)); }
