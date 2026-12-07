#include "TimeSync.h"

#include <time.h>

void TimeSync::begin() { configTime(0, 0, "pool.ntp.org", "time.google.com"); }  // UTC

bool TimeSync::synced() const { return time(nullptr) >= kMinValidEpoch; }

uint32_t TimeSync::nowEpoch() const { return static_cast<uint32_t>(time(nullptr)); }
