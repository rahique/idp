#include "SecureClient.h"

namespace {
const char* g_rootCa = nullptr;
}

void configureSecureClient(WiFiClientSecure& client, const char* rootCaPem) {
  if (rootCaPem != nullptr) {
    client.setCACert(rootCaPem);
  } else {
    client.setInsecure();
  }
}

void setSecureClientRootCa(const char* rootCaPem) { g_rootCa = rootCaPem; }

const char* secureClientRootCa() { return g_rootCa; }
