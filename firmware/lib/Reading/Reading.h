#pragma once
// One sensor reading and its JSON form. This is the firmware side of
// docs/ESP32-DATA-CONTRACT.md. No Arduino includes: it is unit-tested on the host.

#include <stdint.h>

#include <string>

namespace fridge {

enum class TempWarning : uint8_t { None, Low, High };

// Tri-state sensor value. Unknown is sent as JSON null.
enum class Occupancy : int8_t { Unknown = -1, Empty = 0, Filled = 1 };

struct Reading {
  static constexpr uint8_t kMaxProbes = 8;
  static constexpr uint8_t kMaxGridSide = 10;
  static constexpr uint8_t kMaxCompartments = kMaxGridSide * kMaxGridSide;

  uint32_t timestamp = 0;  // Unix seconds (UTC) when the sensors were read

  bool hasTemperature = false;
  float temperature = 0.0f;  // °C; with several probes, the warmest one

  // Every probe in a fixed order (probe 1 first). A probe that failed is invalid (null).
  uint8_t probeCount = 0;
  float probes[kMaxProbes];
  bool probeValid[kMaxProbes];
  bool hasWarning = false;
  TempWarning warning = TempWarning::None;

  bool hasAir = false;  // DHT22
  float airTemperature = 0.0f;  // °C
  float humidity = 0.0f;        // relative, 0-100 %

  bool hasDoor = false;
  bool doorOpen = false;

  bool hasShelf = false;  // one sensor for the whole shelf
  bool shelfFilled = false;

  uint8_t rows = 0;  // per-compartment sensors; 0 = none
  uint8_t cols = 0;
  Occupancy compartments[kMaxCompartments];

  Reading();

  void setTemperature(float celsius, float minC, float maxC);
  // Several probes in one box. The headline temperature is the warmest valid probe; the
  // warning is "high" if any probe is above maxC, else "low" if any is below minC.
  // With no valid probe, temperature and warning are left out.
  void setTemperatures(const float* celsius, const bool* valid, uint8_t count, float minC, float maxC);
  // Shown next to the probes; only the probes decide the temperature warning.
  void setAir(float celsius, float humidityPercent);
  void setDoor(bool open);
  void setShelf(bool filled);
  // Returns false if the grid is empty or larger than kMaxGridSide.
  bool setGrid(uint8_t rowCount, uint8_t colCount);
  void setCompartment(uint8_t row, uint8_t col, Occupancy value);
};

TempWarning evaluateTempWarning(float celsius, float minC, float maxC);

// The reading in the dashboard's format. Missing sensors are left out.
std::string toJson(const Reading& reading);

// Database key for a reading: the timestamp, plus "_<seq>" for the 2nd, 3rd...
// reading in the same second. Retrying with the same key overwrites, never duplicates.
std::string readingKey(uint32_t timestamp, uint16_t seq);

}  // namespace fridge
