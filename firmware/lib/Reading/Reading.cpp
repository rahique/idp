#include "Reading.h"

#include <ArduinoJson.h>
#include <math.h>
#include <stdio.h>

namespace fridge {

Reading::Reading() {
  for (uint8_t i = 0; i < kMaxCompartments; i++) compartments[i] = Occupancy::Unknown;
  for (uint8_t i = 0; i < kMaxProbes; i++) {
    probes[i] = 0.0f;
    probeValid[i] = false;
  }
}

void Reading::setTemperatures(const float* celsius, const bool* valid, uint8_t count, float minC,
                              float maxC) {
  probeCount = count < kMaxProbes ? count : kMaxProbes;
  bool anyHigh = false;
  bool anyLow = false;
  bool anyValid = false;
  float warmest = 0.0f;
  for (uint8_t i = 0; i < probeCount; i++) {
    probeValid[i] = valid[i];
    probes[i] = valid[i] ? celsius[i] : 0.0f;
    if (!valid[i]) continue;
    if (!anyValid || celsius[i] > warmest) warmest = celsius[i];
    anyValid = true;
    const TempWarning w = evaluateTempWarning(celsius[i], minC, maxC);
    anyHigh = anyHigh || w == TempWarning::High;
    anyLow = anyLow || w == TempWarning::Low;
  }

  hasTemperature = anyValid;
  hasWarning = anyValid;
  temperature = warmest;
  warning = anyHigh ? TempWarning::High : anyLow ? TempWarning::Low : TempWarning::None;
}

void Reading::setTemperature(float celsius, float minC, float maxC) {
  hasTemperature = true;
  temperature = celsius;
  hasWarning = true;
  warning = evaluateTempWarning(celsius, minC, maxC);
}

void Reading::setAir(float celsius, float humidityPercent) {
  hasAir = true;
  airTemperature = celsius;
  humidity = humidityPercent;
}

void Reading::setDoor(bool open) {
  hasDoor = true;
  doorOpen = open;
}

void Reading::setShelf(bool filled) {
  hasShelf = true;
  shelfFilled = filled;
}

bool Reading::setGrid(uint8_t rowCount, uint8_t colCount) {
  if (rowCount == 0 || colCount == 0 || rowCount > kMaxGridSide || colCount > kMaxGridSide) {
    rows = 0;
    cols = 0;
    return false;
  }
  rows = rowCount;
  cols = colCount;
  return true;
}

void Reading::setCompartment(uint8_t row, uint8_t col, Occupancy value) {
  if (row >= rows || col >= cols) return;
  compartments[row * cols + col] = value;
}

TempWarning evaluateTempWarning(float celsius, float minC, float maxC) {
  if (celsius < minC) return TempWarning::Low;
  if (celsius > maxC) return TempWarning::High;
  return TempWarning::None;
}

std::string toJson(const Reading& r) {
  JsonDocument doc;
  doc["timestamp"] = r.timestamp;

  if (r.hasTemperature) {
    doc["temperature"] = roundf(r.temperature * 10.0f) / 10.0f;  // 0.1 °C is plenty
  }
  if (r.probeCount > 0) {
    JsonArray probes = doc["temperatures"].to<JsonArray>();
    for (uint8_t i = 0; i < r.probeCount; i++) {
      if (r.probeValid[i]) {
        probes.add(roundf(r.probes[i] * 10.0f) / 10.0f);
      } else {
        probes.add(nullptr);
      }
    }
  }
  if (r.hasAir) {
    doc["airTemperature"] = roundf(r.airTemperature * 10.0f) / 10.0f;
    doc["humidity"] = roundf(r.humidity * 10.0f) / 10.0f;
  }
  if (r.hasDoor) doc["doorOpen"] = r.doorOpen;
  if (r.hasShelf) doc["shelfFilled"] = r.shelfFilled;

  if (r.rows > 0 && r.cols > 0) {
    JsonObject grid = doc["compartmentsFilled"].to<JsonObject>();
    for (uint8_t row = 0; row < r.rows; row++) {
      for (uint8_t col = 0; col < r.cols; col++) {
        char key[8];
        snprintf(key, sizeof(key), "%u-%u", static_cast<unsigned>(row), static_cast<unsigned>(col));
        const Occupancy value = r.compartments[row * r.cols + col];
        if (value == Occupancy::Unknown) {
          grid[key] = nullptr;
        } else {
          grid[key] = (value == Occupancy::Filled);
        }
      }
    }
  }

  if (r.hasWarning) {
    const char* text = r.warning == TempWarning::Low    ? "low"
                       : r.warning == TempWarning::High ? "high"
                                                        : "none";
    doc["tempWarning"] = text;
  }

  std::string out;
  serializeJson(doc, out);
  return out;
}

std::string readingKey(uint32_t timestamp, uint16_t seq) {
  std::string key = std::to_string(timestamp);
  if (seq > 0) key += "_" + std::to_string(seq);
  return key;
}

}  // namespace fridge
