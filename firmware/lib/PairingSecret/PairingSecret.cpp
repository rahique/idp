#include "PairingSecret.h"

#include <Arduino.h>
#include <Preferences.h>
#include <esp_random.h>

#include "DeviceId.h"
#include "Logger.h"

namespace {
constexpr const char* kNamespace = "fridge";
constexpr const char* kKey = "pairSecret";
}  // namespace

std::string loadPairingSecret(const char* configured) {
  if (configured != nullptr && configured[0] != '\0') {
    if (fridge::isValidPairingSecret(configured)) return configured;
    LOG_ERROR("pairing", "PAIRING_SECRET must be 6 uppercase letters or digits; using the stored one");
  }

  Preferences store;
  store.begin(kNamespace, false);
  std::string secret = store.getString(kKey, "").c_str();
  if (!fridge::isValidPairingSecret(secret)) {
    uint32_t random[fridge::kPairingSecretLength];
    for (uint32_t& value : random) value = esp_random();  // hardware RNG (true random with WiFi on)
    secret = fridge::pairingSecretFromRandom(random);
    store.putString(kKey, secret.c_str());
    LOG_INFO("pairing", "generated a new pairing secret");
  }
  store.end();
  return secret;
}
