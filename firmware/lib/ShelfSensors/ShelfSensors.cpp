#include "ShelfSensors.h"

using fridge::Occupancy;
using fridge::Reading;

ShelfSensors::ShelfSensors(const int8_t* pins, uint8_t rows, uint8_t cols, uint8_t filledLevel,
                           uint32_t debounceMs)
    : pins_(pins),
      rows_(rows <= Reading::kMaxGridSide ? rows : Reading::kMaxGridSide),
      cols_(cols <= Reading::kMaxGridSide ? cols : Reading::kMaxGridSide),
      filledLevel_(filledLevel),
      debounceMs_(debounceMs) {}

void ShelfSensors::begin() {
  const uint32_t now = millis();
  for (uint8_t i = 0; i < rows_ * cols_; i++) {
    Slot& slot = slots_[i];
    slot.wired = pins_[i] != kUnwired;
    if (!slot.wired) continue;
    pinMode(pins_[i], INPUT_PULLUP);
    slot.filled = slot.lastRawFilled = (digitalRead(pins_[i]) == filledLevel_);
    slot.rawChangedMs = now;
  }
}

bool ShelfSensors::update() {
  bool changed = false;
  const uint32_t now = millis();
  for (uint8_t i = 0; i < rows_ * cols_; i++) {
    Slot& slot = slots_[i];
    if (!slot.wired) continue;

    const bool raw = (digitalRead(pins_[i]) == filledLevel_);
    if (raw != slot.lastRawFilled) {
      slot.lastRawFilled = raw;
      slot.rawChangedMs = now;
    } else if (raw != slot.filled && now - slot.rawChangedMs >= debounceMs_) {
      slot.filled = raw;
      changed = true;
    }
  }
  return changed;
}

Occupancy ShelfSensors::state(uint8_t row, uint8_t col) const {
  if (row >= rows_ || col >= cols_) return Occupancy::Unknown;
  const Slot& slot = slots_[row * cols_ + col];
  if (!slot.wired) return Occupancy::Unknown;
  return slot.filled ? Occupancy::Filled : Occupancy::Empty;
}
