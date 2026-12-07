#pragma once
// The box ID used everywhere: firmware, Firebase path, pairing code, dashboard.
// Format ^[A-Z]+-[A-Z0-9]{4}$ (docs/ESP32-INTEGRATION.md step 1). No Arduino includes.

#include <stdint.h>

#include <string>

namespace fridge {

bool isValidDeviceId(const std::string& id);

// "<prefix>-<last two MAC bytes as 4 hex digits>", e.g. FRIDGE-A1B2.
// `mac` is the 6-byte MAC in the usual order (what WiFi.macAddress(mac) fills in).
// The first three bytes only identify the chip maker, so they are not used.
std::string deviceIdFromMac(const uint8_t mac[6], const char* prefix = "FRIDGE");

// ---- Pairing code: "<device ID>-<secret>", e.g. FRIDGE-A1B2-7K9P2Q -------------------
// Same format as the dashboard (src/core/domain/pairing.ts) and scripts/lib/pairing-code.mjs.
constexpr size_t kPairingSecretLength = 6;
// No 0/O or 1/I, so a code is easy to read off the display.
constexpr const char* kPairingAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

// 6 characters, uppercase letters or digits.
bool isValidPairingSecret(const std::string& secret);
// A secret from 6 random numbers (one character each).
std::string pairingSecretFromRandom(const uint32_t random[kPairingSecretLength]);
std::string pairingCode(const std::string& deviceId, const std::string& secret);
// Compares a typed secret with the real one: ignores case and surrounding spaces, and
// takes the same time wherever the first difference is.
bool pairingSecretMatches(const std::string& typed, const std::string& secret);

}  // namespace fridge
