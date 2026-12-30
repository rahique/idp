#include "AirSensor.h"

#include <math.h>

#include "Logger.h"

AirSensor::AirSensor(int8_t pin) : pin_(pin), dht_(static_cast<uint8_t>(pin), DHT22) {}

void AirSensor::begin() {
  if (wired()) dht_.begin();
}

bool AirSensor::read(float& celsius, float& humidity) {
  if (!wired()) return false;
  const float h = dht_.readHumidity();
  const float t = dht_.readTemperature();
  if (isnan(h) || isnan(t)) {
    LOG_WARN("air", "no answer from the DHT22 on GPIO %d", pin_);
    return false;
  }
  celsius = t;
  humidity = h;
  return true;
}
