#include "FirebaseAuth.h"

#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

#include "Logger.h"
#include "SecureClient.h"

namespace {
const char* firstString(JsonDocument& doc, const char* a, const char* b) {
  const char* value = doc[a].as<const char*>();
  return value != nullptr ? value : doc[b].as<const char*>();
}
}  // namespace

FirebaseAuth::FirebaseAuth(const char* apiKey, const char* email, const char* password)
    : apiKey_(apiKey), email_(email), password_(password) {}

bool FirebaseAuth::ensureValid() {
  if (idToken_.length() > 0 && !needsRenewal()) return true;
  if (refreshToken_.length() > 0 && refresh()) return true;
  return signIn();
}

void FirebaseAuth::invalidate() { idToken_ = ""; }

bool FirebaseAuth::needsRenewal() const {
  const uint32_t age = millis() - obtainedAtMs_;
  const uint32_t renewAfter = lifetimeMs_ > kRenewMarginMs ? lifetimeMs_ - kRenewMarginMs : 0;
  return age >= renewAfter;
}

bool FirebaseAuth::signIn() {
  JsonDocument body;
  body["email"] = email_;
  body["password"] = password_;
  body["returnSecureToken"] = true;
  String payload;
  serializeJson(body, payload);

  const String url =
      String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + apiKey_;
  return requestToken(url, "application/json", payload);
}

bool FirebaseAuth::refresh() {
  const String url = String("https://securetoken.googleapis.com/v1/token?key=") + apiKey_;
  const String body = String("grant_type=refresh_token&refresh_token=") + refreshToken_;
  const bool ok = requestToken(url, "application/x-www-form-urlencoded", body);
  if (!ok) refreshToken_ = "";  // fall back to a full sign-in next time
  return ok;
}

bool FirebaseAuth::requestToken(const String& url, const char* contentType, const String& body) {
  WiFiClientSecure client;
  configureSecureClient(client, secureClientRootCa());
  HTTPClient http;
  http.setTimeout(10000);
  if (!http.begin(client, url)) return false;
  http.addHeader("Content-Type", contentType);

  const int code = http.POST(body);
  if (code != 200) {
    LOG_ERROR("auth", "token request failed: HTTP %d", code);
    http.end();
    return false;
  }

  JsonDocument doc;
  const DeserializationError err = deserializeJson(doc, http.getString());
  http.end();
  if (err) {
    LOG_ERROR("auth", "bad token response: %s", err.c_str());
    return false;
  }

  // Sign-in answers with idToken/refreshToken/expiresIn, refresh with id_token/refresh_token/expires_in.
  const char* id = firstString(doc, "idToken", "id_token");
  const char* refreshToken = firstString(doc, "refreshToken", "refresh_token");
  const char* expires = firstString(doc, "expiresIn", "expires_in");
  if (id == nullptr || refreshToken == nullptr) {
    LOG_ERROR("auth", "token response is missing fields");
    return false;
  }

  idToken_ = id;
  refreshToken_ = refreshToken;
  const long seconds = expires != nullptr ? atol(expires) : 3600;
  lifetimeMs_ = static_cast<uint32_t>(seconds > 0 ? seconds : 3600) * 1000UL;
  obtainedAtMs_ = millis();
  LOG_INFO("auth", "token ok, valid %ld s", seconds);
  return true;
}
