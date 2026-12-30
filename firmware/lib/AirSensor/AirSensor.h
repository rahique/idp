#pragma once
// DHT22: humidity and air temperature inside the box.

#include <Arduino.h>
#include <DHT.h>

class AirSensor {
 public:
  static constexpr int8_t kUnwired = -1;

  explicit AirSensor(int8_t pin);

  void begin();
  bool wired() const { return pin_ != kUnwired; }
  // False when not wired or the sensor didn't answer. The DHT22 measures at most every
  // 2 s; asking sooner returns the previous measurement.
  bool read(float& celsius, float& humidity);

 private:
  int8_t pin_;
  DHT dht_;
};
