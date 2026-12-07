#pragma once
// The 6-character secret in the box's pairing code (FRIDGE-A1B2-7K9P2Q).
// Either set in secrets.h (PAIRING_SECRET) or generated once and kept in flash
// (NVS), so the code stays the same across restarts and reflashing.

#include <string>

// configured: PAIRING_SECRET, or "" to use the stored one (generated on first boot).
std::string loadPairingSecret(const char* configured);
