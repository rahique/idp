#pragma once
// Read-only HTTP API on the local network, so the dashboard can show live
// readings without Firebase (NEXT_PUBLIC_DATA_SOURCE=device).
//
//   GET /api/reading   {"deviceId":"FRIDGE-A1B2","reading":{...} | null}
//   GET /api/readings  {"deviceId":"FRIDGE-A1B2","readings":[{...}, ...]}  oldest first
//   GET /api/pair?secret=7K9P2Q
//                      200 {"deviceId":"FRIDGE-A1B2"} if the secret is right, else 403.
//                      After 5 wrong tries, 429 for a minute. The secret is never sent out.
//
// Readings use the same JSON as Firebase (docs/ESP32-DATA-CONTRACT.md).
// Every response allows any origin (CORS), since the dashboard runs elsewhere.
// No authentication: anyone on the network can read the values. Development only.

#include <Arduino.h>
#include <WebServer.h>

#include <deque>
#include <string>

class LocalApi {
 public:
  LocalApi(uint16_t port, size_t historySize);

  // Starts the server and announces http://<hostname>.local over mDNS.
  // Call once WiFi is up; calling it again does nothing.
  void begin(const std::string& deviceId, const std::string& pairingSecret);
  bool started() const { return started_; }
  // Call every loop.
  void update();
  // Store a reading (its JSON) as the latest and in the recent history.
  void record(const std::string& readingJson);

 private:
  void handleReading();
  void handleReadings();
  void handlePair();
  void handleNotFound();
  void sendJson(int code, const std::string& body);

  WebServer server_;
  size_t historySize_;
  bool started_ = false;
  std::string deviceId_;
  std::string pairingSecret_;
  uint8_t failedPairings_ = 0;
  uint32_t pairingLockedUntilMs_ = 0;
  std::deque<std::string> history_;  // oldest first; back() is the latest
};
