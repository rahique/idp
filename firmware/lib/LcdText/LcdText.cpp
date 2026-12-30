#include "LcdText.h"

#include <stdio.h>

namespace fridge {

namespace {
std::string format(const char* pattern, float value) {
  char out[24];
  snprintf(out, sizeof(out), pattern, static_cast<double>(value));
  return out;
}

std::string temperatureLine(const Reading& r) {
  if (!r.hasTemperature) return "No temperature";
  const char* status = r.warning == TempWarning::High  ? " TOO WARM"
                       : r.warning == TempWarning::Low ? " TOO COLD"
                                                       : " OK";
  return format("%.1fC", r.temperature) + status;
}

std::string airLine(const Reading& r) {
  if (!r.hasAir) return "";
  return format("Hum %.0f%%", r.humidity) + format(" %.1fC", r.airTemperature);
}

std::string shelfLine(const Reading& r) {
  if (r.hasShelf) return r.shelfFilled ? "Shelf: filled" : "Shelf: EMPTY";
  unsigned filled = 0;
  unsigned known = 0;
  for (unsigned i = 0; i < static_cast<unsigned>(r.rows) * r.cols; i++) {
    if (r.compartments[i] == Occupancy::Unknown) continue;
    known++;
    if (r.compartments[i] == Occupancy::Filled) filled++;
  }
  if (known == 0) return "";
  return "Shelf: " + std::to_string(filled) + "/" + std::to_string(known) + " full";
}
}  // namespace

std::string lcdLine(const std::string& text) {
  std::string line = text.substr(0, kLcdColumns);
  line.resize(kLcdColumns, ' ');
  return line;
}

std::vector<LcdPage> lcdPages(const Reading& reading, const std::string& address, const std::string& pairingCode) {
  std::vector<LcdPage> pages;
  pages.push_back({temperatureLine(reading), airLine(reading)});

  const std::string shelf = shelfLine(reading);
  const std::string door = !reading.hasDoor ? "" : reading.doorOpen ? "Door: OPEN" : "Door: closed";
  if (!door.empty() || !shelf.empty()) pages.push_back({door, shelf});

  const size_t dash = pairingCode.rfind('-');
  if (dash != std::string::npos) pages.push_back({"Code " + pairingCode.substr(0, dash), "    -" + pairingCode.substr(dash + 1)});
  pages.push_back({"Network", address});
  return pages;
}

}  // namespace fridge
