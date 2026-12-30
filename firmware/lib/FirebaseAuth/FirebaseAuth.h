#pragma once
// Firebase Auth email/password sign-in over REST, with token refresh
// (docs/ESP32-INTEGRATION.md step 6). The ID token lives 1 hour; it is renewed
// 5 minutes before it expires. With an empty API key nothing is signed in, which
// only works while the database is in test mode.

#include <Arduino.h>

class FirebaseAuth {
 public:
  FirebaseAuth(const char* apiKey, const char* email, const char* password);

  // False when no API key is set: requests are then sent without a token.
  bool enabled() const { return apiKey_[0] != '\0'; }
  // Makes sure a usable token exists, signing in or refreshing as needed.
  bool ensureValid();
  const String& idToken() const { return idToken_; }
  // Forget the current token (e.g. after an HTTP 401) so the next ensureValid() renews it.
  void invalidate();

 private:
  bool signIn();
  bool refresh();
  bool requestToken(const String& url, const char* contentType, const String& body);
  bool needsRenewal() const;

  static constexpr uint32_t kRenewMarginMs = 5UL * 60UL * 1000UL;

  const char* apiKey_;
  const char* email_;
  const char* password_;
  String idToken_;
  String refreshToken_;
  uint32_t obtainedAtMs_ = 0;
  uint32_t lifetimeMs_ = 0;
};
