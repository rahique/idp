#pragma once
// One empty/filled sensor per shelf compartment, debounced.
// Compartments are numbered row-major: index = row * cols + col.
//
// HW-488 / KY-032 sensors: their receiver fades out a beam that never stops, so an
// item that stays put can turn into "empty". With the EN pins wired to enablePin the
// beam is only on for each short measurement, which avoids that.

#include <Arduino.h>

#include "Reading.h"

class ShelfSensors {
 public:
  static constexpr int8_t kUnwired = -1;

  // pins: rows * cols entries, kUnwired for a compartment without a sensor.
  // The array must outlive this object.
  // enablePin: drives every sensor's EN pin; kUnwired when EN is not connected.
  ShelfSensors(const int8_t* pins, uint8_t rows, uint8_t cols, uint8_t filledLevel,
               uint32_t debounceMs, int8_t enablePin);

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

  // How long the beam is on before OUT is read: the receiver needs up to 0.4 ms.
  static constexpr uint32_t kBeamOnUs = 600;
  // Pause between measurements, so the receiver recovers.
  static constexpr uint32_t kSampleIntervalMs = 30;

  void setBeam(bool on);

  const int8_t* pins_;
  uint8_t rows_;
  uint8_t cols_;
  uint8_t filledLevel_;
  uint32_t debounceMs_;
  int8_t enablePin_;
  uint32_t lastSampleMs_ = 0;
  Slot slots_[fridge::Reading::kMaxCompartments];
};
