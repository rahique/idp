#include "SecureClient.h"

// Root CA list compiled into the ESP32 core (the one ESP-IDF calls esp_crt_bundle).
extern const uint8_t kRootCaBundle[] asm("_binary_x509_crt_bundle_start");

namespace {
const char* g_rootCa = nullptr;
}

void configureSecureClient(WiFiClientSecure& client, const char* rootCaPem) {
  if (rootCaPem != nullptr) {
    client.setCACert(rootCaPem);
  } else {
    client.setCACertBundle(kRootCaBundle);
  }
}

void setSecureClientRootCa(const char* rootCaPem) { g_rootCa = rootCaPem; }

const char* secureClientRootCa() { return g_rootCa; }
