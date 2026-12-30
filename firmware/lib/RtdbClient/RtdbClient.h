#pragma once
// Minimal Firebase Realtime Database REST client: PUT and PATCH a JSON body.
// The firmware only writes; it never reads the dashboard's data.

#include <Arduino.h>

#include <string>

#include "FirebaseAuth.h"

class RtdbClient {
 public:
  static constexpr int kNoToken = -100;  // could not get an auth token

  RtdbClient(const char* databaseUrl, FirebaseAuth& auth);

  // False while the URL is empty or still the example from secrets.example.h.
  bool configured() const;

  // path like "devices/FRIDGE-A1B2/latest" (no leading slash, no ".json").
  // Return the HTTP status (200 = success), a negative HTTPClient error for
  // transport failures, or kNoToken.
  int put(const std::string& path, const std::string& json);
  int patch(const std::string& path, const std::string& json);

 private:
  int send(const char* method, const std::string& path, const std::string& json);

  String baseUrl_;
  FirebaseAuth& auth_;
};
