#include "StatusIndicator.h"

#include "Logger.h"

using fridge::AlarmLevel;

namespace {
constexpr uint64_t kTickUs = 100 * 1000;
constexpr uint8_t kCycleTicks = 50;  // 5 s
constexpr uint8_t kBlinkTicks = 5;   // red: 0.5 s on, 0.5 s off
}  // namespace

StatusIndicator::StatusIndicator(int8_t greenPin, int8_t redPin, int8_t buzzerPin, uint8_t buzzerOnLevel)
    : greenPin_(greenPin), redPin_(redPin), buzzerPin_(buzzerPin), buzzerOnLevel_(buzzerOnLevel) {}

void StatusIndicator::begin() {
  // Set the level before switching to output, so the buzzer doesn't chirp at boot.
  apply(false, false, false);
  if (greenPin_ != kUnwired) pinMode(greenPin_, OUTPUT);
  if (redPin_ != kUnwired) pinMode(redPin_, OUTPUT);
  if (buzzerPin_ != kUnwired) pinMode(buzzerPin_, OUTPUT);
  apply(false, false, false);

  esp_timer_create_args_t args = {};
  args.callback = &StatusIndicator::onTick;
  args.arg = this;
  args.name = "indicator";
  if (esp_timer_create(&args, &timer_) != ESP_OK || esp_timer_start_periodic(timer_, kTickUs) != ESP_OK) {
    LOG_ERROR("indicator", "timer failed, LEDs and buzzer stay off");
  }
}

void StatusIndicator::show(AlarmLevel level) { level_ = static_cast<int8_t>(level); }

void StatusIndicator::onTick(void* self) { static_cast<StatusIndicator*>(self)->tick(); }

void StatusIndicator::tick() {
  const int8_t level = level_;
  if (level < 0) return;
  if (level != shownLevel_) {
    shownLevel_ = level;
    step_ = 0;  // a new alarm beeps right away
  }
  const bool alarm = level == static_cast<int8_t>(AlarmLevel::Alarm);
  const bool ok = level == static_cast<int8_t>(AlarmLevel::Ok);
  const bool blinkOn = (step_ / kBlinkTicks) % 2 == 0;
  apply(ok, alarm ? blinkOn : !ok, alarm && (step_ == 0 || step_ == 2));
  step_ = (step_ + 1) % kCycleTicks;
}

void StatusIndicator::apply(bool green, bool red, bool buzzer) {
  if (greenPin_ != kUnwired) digitalWrite(greenPin_, green ? HIGH : LOW);
  if (redPin_ != kUnwired) digitalWrite(redPin_, red ? HIGH : LOW);
  if (buzzerPin_ != kUnwired) digitalWrite(buzzerPin_, buzzer ? buzzerOnLevel_ : !buzzerOnLevel_);
}
