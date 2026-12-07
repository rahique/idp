#pragma once
// Offline buffer on LittleFS (docs/ESP32-INTEGRATION.md step 10).
// One reading per line: "<key>\t<json>\n". Oldest readings are dropped when the
// file would exceed maxBytes.

#include <Arduino.h>

#include <string>

class ReadingBuffer {
 public:
  // A batch ready to send as one PATCH request.
  struct Chunk {
    std::string patchBody = "{}";  // {"<key>": {reading}, ...}
    size_t lines = 0;              // lines consumed from the file (pass to discard())
    size_t readings = 0;           // valid readings inside patchBody
  };

  ReadingBuffer(const char* path, size_t maxBytes);

  bool begin();  // mounts LittleFS, formatting it on first use
  bool append(const std::string& key, const std::string& json);
  bool isEmpty() const;
  Chunk readChunk(size_t maxLines) const;
  // Remove the first `lines` lines. Call only after the server answered HTTP 200.
  bool discard(size_t lines);

 private:
  size_t sizeBytes() const;

  const char* path_;
  size_t maxBytes_;
};
