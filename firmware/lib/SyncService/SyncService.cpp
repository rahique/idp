#include "SyncService.h"

#include "Logger.h"
#include "WifiManager.h"

SyncService::SyncService(const std::string& deviceId, RtdbClient& db, ReadingBuffer& buffer,
                         WifiManager& wifi, size_t chunkLines, uint8_t maxChunksPerFlush)
    : readingsPath_("devices/" + deviceId + "/readings"),
      latestPath_("devices/" + deviceId + "/latest"),
      db_(db),
      buffer_(buffer),
      wifi_(wifi),
      chunkLines_(chunkLines),
      maxChunksPerFlush_(maxChunksPerFlush) {}

bool SyncService::online() const { return wifi_.connected(); }

void SyncService::submit(const fridge::Reading& reading) {
  // Two readings in the same second get distinct keys so neither overwrites the other.
  if (reading.timestamp == lastTimestamp_) {
    sameSecondSeq_++;
  } else {
    lastTimestamp_ = reading.timestamp;
    sameSecondSeq_ = 0;
  }
  const std::string key = fridge::readingKey(reading.timestamp, sameSecondSeq_);
  const std::string json = fridge::toJson(reading);

  if (online()) {
    // Older readings first, so history fills in before the newest arrives.
    flush();

    if (db_.put(readingsPath_ + "/" + key, json) == 200) {
      // Only the current reading goes to "latest", never a buffered one.
      if (db_.put(latestPath_, json) != 200) {
        LOG_WARN("sync", "latest not updated; the next reading will fix it");
      }
      LOG_INFO("sync", "uploaded %s", key.c_str());
      return;
    }
    LOG_WARN("sync", "upload failed, buffering %s", key.c_str());
  } else {
    LOG_INFO("sync", "offline, buffering %s", key.c_str());
  }

  if (!buffer_.append(key, json)) LOG_ERROR("sync", "could not buffer reading %s", key.c_str());
}

bool SyncService::flush() {
  if (!online()) return false;

  for (uint8_t i = 0; i < maxChunksPerFlush_; i++) {
    if (buffer_.isEmpty()) return true;

    const ReadingBuffer::Chunk chunk = buffer_.readChunk(chunkLines_);
    if (chunk.lines == 0) return true;

    // Corrupt lines only: nothing to send, just drop them.
    if (chunk.readings == 0) {
      if (!buffer_.discard(chunk.lines)) return false;
      continue;
    }

    if (db_.patch(readingsPath_, chunk.patchBody) != 200) return false;  // keep the file, retry later
    LOG_INFO("sync", "uploaded %u buffered reading(s)", static_cast<unsigned>(chunk.readings));
    if (!buffer_.discard(chunk.lines)) return false;
  }
  return buffer_.isEmpty();
}
