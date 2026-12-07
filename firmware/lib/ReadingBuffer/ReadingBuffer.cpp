#include "ReadingBuffer.h"

#include <LittleFS.h>

#include "Logger.h"

namespace {
constexpr size_t kDropBatchLines = 16;  // lines dropped per step when the buffer is full
}

ReadingBuffer::ReadingBuffer(const char* path, size_t maxBytes) : path_(path), maxBytes_(maxBytes) {}

bool ReadingBuffer::begin() {
  if (!LittleFS.begin(true)) {  // true = format if mounting fails
    LOG_ERROR("buffer", "LittleFS mount failed");
    return false;
  }
  return true;
}

size_t ReadingBuffer::sizeBytes() const {
  if (!LittleFS.exists(path_)) return 0;
  File f = LittleFS.open(path_, FILE_READ);
  if (!f) return 0;
  const size_t size = f.size();
  f.close();
  return size;
}

bool ReadingBuffer::isEmpty() const { return sizeBytes() == 0; }

bool ReadingBuffer::append(const std::string& key, const std::string& json) {
  const std::string line = key + '\t' + json + '\n';
  if (line.size() > maxBytes_) return false;

  while (sizeBytes() + line.size() > maxBytes_) {
    LOG_WARN("buffer", "full, dropping oldest readings");
    if (!discard(kDropBatchLines)) return false;
  }

  File f = LittleFS.open(path_, FILE_APPEND);
  if (!f) return false;
  const size_t written = f.write(reinterpret_cast<const uint8_t*>(line.data()), line.size());
  f.close();
  return written == line.size();
}

ReadingBuffer::Chunk ReadingBuffer::readChunk(size_t maxLines) const {
  Chunk chunk;
  if (!LittleFS.exists(path_)) return chunk;
  File f = LittleFS.open(path_, FILE_READ);
  if (!f) return chunk;

  std::string body = "{";
  while (f.available() && chunk.lines < maxLines) {
    const String line = f.readStringUntil('\n');
    chunk.lines++;

    // A line cut short by a power loss won't end in '}'. Skip it (it still counts as consumed)
    // so one bad line can never block the readings behind it.
    const int tab = line.indexOf('\t');
    if (tab <= 0 || !line.endsWith("}")) continue;

    if (chunk.readings > 0) body += ',';
    body += '"';
    body += line.substring(0, tab).c_str();
    body += "\":";
    body += line.substring(tab + 1).c_str();
    chunk.readings++;
  }
  f.close();

  body += '}';
  chunk.patchBody = body;
  return chunk;
}

bool ReadingBuffer::discard(size_t lines) {
  if (!LittleFS.exists(path_)) return true;
  File in = LittleFS.open(path_, FILE_READ);
  if (!in) return false;

  for (size_t i = 0; i < lines && in.available(); i++) in.readStringUntil('\n');

  if (!in.available()) {  // nothing left
    in.close();
    return LittleFS.remove(path_);
  }

  const String tmpPath = String(path_) + ".tmp";
  File out = LittleFS.open(tmpPath, FILE_WRITE);
  if (!out) {
    in.close();
    return false;
  }
  uint8_t buf[256];
  while (in.available()) {
    const size_t n = in.read(buf, sizeof(buf));
    if (n == 0) break;
    out.write(buf, n);
  }
  in.close();
  out.close();

  LittleFS.remove(path_);
  return LittleFS.rename(tmpPath, path_);
}
