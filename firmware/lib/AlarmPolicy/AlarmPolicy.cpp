#include "AlarmPolicy.h"

namespace fridge {

AlarmLevel AlarmPolicy::evaluate(const Reading& latest, bool doorOpen, uint32_t nowMs) {
  if (doorOpen && !doorWasOpen_) doorOpenedMs_ = nowMs;
  doorWasOpen_ = doorOpen;

  if (latest.hasWarning && latest.warning != TempWarning::None) return AlarmLevel::Alarm;
  // Unsigned subtraction stays correct when millis() wraps after 49 days.
  if (doorOpen && nowMs - doorOpenedMs_ >= doorOpenLimitMs_) return AlarmLevel::Alarm;
  if (doorOpen || !latest.hasTemperature) return AlarmLevel::Warning;
  return AlarmLevel::Ok;
}

}  // namespace fridge
