#include "WifiManager.h"

#include <WiFi.h>

#include "Logger.h"

WifiManager::WifiManager(const char* ssid, const char* password, uint32_t retryIntervalMs)
    : ssid_(ssid), password_(password), retryIntervalMs_(retryIntervalMs) {}

void WifiManager::begin() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(ssid_, password_);
  lastAttemptMs_ = millis();
  LOG_INFO("wifi", "connecting to %s", ssid_);
}

void WifiManager::update() {
  if (connected()) return;
  if (millis() - lastAttemptMs_ < retryIntervalMs_) return;
  LOG_WARN("wifi", "still offline, retrying");
  WiFi.disconnect();
  WiFi.begin(ssid_, password_);
  lastAttemptMs_ = millis();
}

bool WifiManager::connected() const { return WiFi.status() == WL_CONNECTED; }

bool WifiManager::waitForConnection(uint32_t timeoutMs) {
  const uint32_t start = millis();
  while (!connected() && millis() - start < timeoutMs) delay(100);
  if (connected()) LOG_INFO("wifi", "connected, ip %s", WiFi.localIP().toString().c_str());
  return connected();
}
