#pragma once
// What the 16x2 LCD says, one page at a time. No Arduino includes: unit-tested on the host.

#include <string>
#include <vector>

#include "Reading.h"

namespace fridge {

constexpr size_t kLcdColumns = 16;

struct LcdPage {
  std::string top;
  std::string bottom;
};

// Exactly 16 characters: cut or padded with spaces, so old text is always overwritten.
std::string lcdLine(const std::string& text);

// Pages for a reading, in the order they are shown. Sensors without a value are left out.
// pairingCode like FRIDGE-A1B2-7K9P2Q (too long for one line, so it is split).
std::vector<LcdPage> lcdPages(const Reading& reading, const std::string& address, const std::string& pairingCode);

}  // namespace fridge
