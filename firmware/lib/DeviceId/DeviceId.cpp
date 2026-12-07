#include "DeviceId.h"

#include <stdio.h>
#include <string.h>

namespace fridge {

static bool isUpperLetter(char c) { return c >= 'A' && c <= 'Z'; }
static bool isUpperAlnum(char c) { return isUpperLetter(c) || (c >= '0' && c <= '9'); }

bool isValidDeviceId(const std::string& id) {
  const size_t dash = id.find('-');
  if (dash == std::string::npos || dash == 0) return false;
  for (size_t i = 0; i < dash; i++) {
    if (!isUpperLetter(id[i])) return false;
  }
  if (id.size() != dash + 1 + 4) return false;
  for (size_t i = dash + 1; i < id.size(); i++) {
    if (!isUpperAlnum(id[i])) return false;
  }
  return true;
}

std::string deviceIdFromMac(const uint8_t mac[6], const char* prefix) {
  char suffix[5];
  snprintf(suffix, sizeof(suffix), "%02X%02X", mac[4], mac[5]);
  return std::string(prefix) + "-" + suffix;
}

bool isValidPairingSecret(const std::string& secret) {
  if (secret.size() != kPairingSecretLength) return false;
  for (char c : secret) {
    if (!isUpperAlnum(c)) return false;
  }
  return true;
}

std::string pairingSecretFromRandom(const uint32_t random[kPairingSecretLength]) {
  const size_t alphabetSize = strlen(kPairingAlphabet);
  std::string secret;
  for (size_t i = 0; i < kPairingSecretLength; i++) secret += kPairingAlphabet[random[i] % alphabetSize];
  return secret;
}

std::string pairingCode(const std::string& deviceId, const std::string& secret) {
  return deviceId + "-" + secret;
}

bool pairingSecretMatches(const std::string& typed, const std::string& secret) {
  std::string normalized;
  for (char c : typed) {
    if (c == ' ' || c == '\t' || c == '\n' || c == '\r') continue;
    normalized += (c >= 'a' && c <= 'z') ? static_cast<char>(c - 'a' + 'A') : c;
  }
  if (normalized.size() != secret.size()) return false;
  unsigned char diff = 0;
  for (size_t i = 0; i < secret.size(); i++) diff |= static_cast<unsigned char>(normalized[i] ^ secret[i]);
  return diff == 0;
}

}  // namespace fridge
