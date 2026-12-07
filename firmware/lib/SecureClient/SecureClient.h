#pragma once
// One place that decides how HTTPS connections verify the server.

#include <WiFiClientSecure.h>

// Pass the PEM of the root CA to verify certificates. With nullptr, certificates
// are NOT verified (first tests only).
void configureSecureClient(WiFiClientSecure& client, const char* rootCaPem);

// Set once at boot (main.cpp). Used by every module that opens an HTTPS connection.
void setSecureClientRootCa(const char* rootCaPem);
const char* secureClientRootCa();
