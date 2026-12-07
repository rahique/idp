#include "LocalApi.h"

#include <ESPmDNS.h>

#include <cctype>

#include "DeviceId.h"
#include "Logger.h"

namespace {
constexpr uint8_t kMaxFailedPairings = 5;
constexpr uint32_t kPairingLockMs = 60UL * 1000UL;
}  // namespace

LocalApi::LocalApi(uint16_t port, size_t historySize) : server_(port), historySize_(historySize) {}

void LocalApi::begin(const std::string& deviceId, const std::string& pairingSecret) {
  if (started_) return;
  deviceId_ = deviceId;
  pairingSecret_ = pairingSecret;

  server_.on("/api/reading", HTTP_GET, [this]() { handleReading(); });
  server_.on("/api/readings", HTTP_GET, [this]() { handleReadings(); });
  server_.on("/api/pair", HTTP_GET, [this]() { handlePair(); });
  server_.onNotFound([this]() { handleNotFound(); });
  server_.begin();
  started_ = true;

  // FRIDGE-A1B2 -> http://fridge-a1b2.local
  std::string hostname = deviceId;
  for (char& c : hostname) c = static_cast<char>(tolower(static_cast<unsigned char>(c)));
  if (MDNS.begin(hostname.c_str())) {
    MDNS.addService("http", "tcp", 80);
    LOG_INFO("api", "listening on http://%s.local", hostname.c_str());
  }
}

void LocalApi::update() {
  if (started_) server_.handleClient();
}

void LocalApi::record(const std::string& readingJson) {
  history_.push_back(readingJson);
  while (history_.size() > historySize_) history_.pop_front();
}

void LocalApi::handleReading() {
  std::string body = "{\"deviceId\":\"" + deviceId_ + "\",\"reading\":";
  body += history_.empty() ? "null" : history_.back();
  body += '}';
  sendJson(200, body);
}

void LocalApi::handleReadings() {
  std::string body = "{\"deviceId\":\"" + deviceId_ + "\",\"readings\":[";
  bool first = true;
  for (const std::string& reading : history_) {
    if (!first) body += ',';
    body += reading;
    first = false;
  }
  body += "]}";
  sendJson(200, body);
}

void LocalApi::handlePair() {
  const uint32_t now = millis();
  if (failedPairings_ >= kMaxFailedPairings) {
    if (static_cast<int32_t>(pairingLockedUntilMs_ - now) > 0) {
      sendJson(429, "{\"error\":\"Too many wrong codes. Wait a minute and try again.\"}");
      return;
    }
    failedPairings_ = 0;
  }

  const std::string typed = server_.arg("secret").c_str();
  if (!fridge::pairingSecretMatches(typed, pairingSecret_)) {
    if (++failedPairings_ >= kMaxFailedPairings) pairingLockedUntilMs_ = now + kPairingLockMs;
    LOG_WARN("api", "wrong pairing code (%u of %u tries)", static_cast<unsigned>(failedPairings_),
             static_cast<unsigned>(kMaxFailedPairings));
    sendJson(403, "{\"error\":\"Wrong pairing code.\"}");
    return;
  }
  failedPairings_ = 0;
  LOG_INFO("api", "paired with a dashboard");
  sendJson(200, "{\"deviceId\":\"" + deviceId_ + "\"}");
}

void LocalApi::handleNotFound() { sendJson(404, "{\"error\":\"not found\"}"); }

void LocalApi::sendJson(int code, const std::string& body) {
  server_.sendHeader("Access-Control-Allow-Origin", "*");
  server_.sendHeader("Cache-Control", "no-store");
  server_.send(code, "application/json", body.c_str());
}
