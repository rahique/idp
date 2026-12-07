#pragma once
// WiFi connection with automatic retry. Never blocks the main loop after begin().

#include <Arduino.h>

class WifiManager {
 public:
  WifiManager(const char* ssid, const char* password, uint32_t retryIntervalMs);

  void begin();
  // Call every loop: restarts the connection attempt if WiFi has been down for a while.
  void update();
  bool connected() const;
  // Blocks until connected or the timeout passes. For use in setup() only.
  bool waitForConnection(uint32_t timeoutMs);

 private:
  const char* ssid_;
  const char* password_;
  uint32_t retryIntervalMs_;
  uint32_t lastAttemptMs_ = 0;
};
