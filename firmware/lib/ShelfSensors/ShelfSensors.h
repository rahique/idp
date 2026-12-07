#pragma once
// One empty/filled sensor per shelf compartment, debounced.
// Compartments are numbered row-major: index = row * cols + col.

#include <Arduino.h>

#include "Reading.h"

class ShelfSensors {
 public:
  static constexpr int8_t kUnwired = -1;

  // pins: rows * cols entries, kUnwired for a compartment without a sensor.
  // The array must outlive this object.
  ShelfSensors(const int8_t* pins, uint8_t rows, uint8_t cols, uint8_t filledLevel,
               uint32_t debounceMs);

  void begin();
  // Call every loop. Returns true when any compartment's stable state just changed.
  bool update();

  uint8_t rows() const { return rows_; }
  uint8_t cols() const { return cols_; }
  fridge::Occupancy state(uint8_t row, uint8_t col) const;

 private:
  struct Slot {
    bool wired = false;
    bool filled = false;       // debounced
    bool lastRawFilled = false;
    uint32_t rawChangedMs = 0;
  };

  const int8_t* pins_;
  uint8_t rows_;
  uint8_t cols_;
  uint8_t filledLevel_;
  uint32_t debounceMs_;
  Slot slots_[fridge::Reading::kMaxCompartments];
};
