#pragma once
// Tiny serial logger: LOG_INFO("wifi", "connected to %s", ssid);

#include <Arduino.h>

#define FRIDGE_LOG(level, tag, fmt, ...) \
  Serial.printf("[%lu] %-5s %s: " fmt "\n", static_cast<unsigned long>(millis()), level, tag, ##__VA_ARGS__)

#define LOG_INFO(tag, fmt, ...) FRIDGE_LOG("INFO", tag, fmt, ##__VA_ARGS__)
#define LOG_WARN(tag, fmt, ...) FRIDGE_LOG("WARN", tag, fmt, ##__VA_ARGS__)
#define LOG_ERROR(tag, fmt, ...) FRIDGE_LOG("ERROR", tag, fmt, ##__VA_ARGS__)
