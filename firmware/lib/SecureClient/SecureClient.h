#pragma once
// One place that decides how HTTPS connections verify the server.

#include <WiFiClientSecure.h>

// Verifies certificates against the root CAs that ship with the ESP32 core, or
// only against rootCaPem when one is given.
void configureSecureClient(WiFiClientSecure& client, const char* rootCaPem);

// Optional, set once at boot (main.cpp). Used by every module that opens an HTTPS connection.
void setSecureClientRootCa(const char* rootCaPem);
const char* secureClientRootCa();
