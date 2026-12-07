#pragma once
// Sends readings to Firebase, or buffers them while offline
// (docs/ESP32-INTEGRATION.md steps 8 and 10).
//
//   submit(reading):
//     online -> upload buffered readings, then PUT readings/<key> and PUT latest
//     offline or upload failed -> append to the buffer (kept with its original timestamp)

#include <Arduino.h>

#include <string>

#include "ReadingBuffer.h"
#include "Reading.h"
#include "RtdbClient.h"

class WifiManager;

class SyncService {
 public:
  // chunkLines: buffered readings per PATCH request.
  // maxChunksPerFlush: caps one flush() so a big backlog can't stall the main loop.
  SyncService(const std::string& deviceId, RtdbClient& db, ReadingBuffer& buffer, WifiManager& wifi,
              size_t chunkLines, uint8_t maxChunksPerFlush);

  void submit(const fridge::Reading& reading);
  // Upload buffered readings without taking a new one. Returns true when nothing is left.
  bool flush();

 private:
  bool online() const;

  std::string readingsPath_;  // devices/<id>/readings
  std::string latestPath_;    // devices/<id>/latest
  RtdbClient& db_;
  ReadingBuffer& buffer_;
  WifiManager& wifi_;
  size_t chunkLines_;
  uint8_t maxChunksPerFlush_;
  uint32_t lastTimestamp_ = 0;
  uint16_t sameSecondSeq_ = 0;
};
