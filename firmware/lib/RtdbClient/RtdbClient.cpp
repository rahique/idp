#include "RtdbClient.h"

#include <HTTPClient.h>
#include <WiFiClientSecure.h>

#include "Logger.h"
#include "SecureClient.h"

RtdbClient::RtdbClient(const char* databaseUrl, FirebaseAuth& auth)
    : baseUrl_(databaseUrl), auth_(auth) {
  while (baseUrl_.endsWith("/")) baseUrl_.remove(baseUrl_.length() - 1);
}

bool RtdbClient::configured() const {
  return baseUrl_.startsWith("https://") && baseUrl_.indexOf("your-project") < 0;
}

int RtdbClient::put(const std::string& path, const std::string& json) {
  return send("PUT", path, json);
}

int RtdbClient::patch(const std::string& path, const std::string& json) {
  return send("PATCH", path, json);
}

int RtdbClient::send(const char* method, const std::string& path, const std::string& json) {
  String url = baseUrl_ + "/" + path.c_str() + ".json";
  if (auth_.enabled()) {
    if (!auth_.ensureValid()) return kNoToken;
    url += "?auth=" + auth_.idToken();
  }

  WiFiClientSecure client;
  configureSecureClient(client, secureClientRootCa());
  HTTPClient http;
  http.setTimeout(10000);
  if (!http.begin(client, url)) return -1;
  http.addHeader("Content-Type", "application/json");

  const int code = http.sendRequest(method, reinterpret_cast<uint8_t*>(const_cast<char*>(json.data())),
                                    json.size());
  http.end();

  if (code == 401) auth_.invalidate();  // expired token: renew before the next call
  if (code != 200) LOG_WARN("rtdb", "%s %s -> HTTP %d", method, path.c_str(), code);
  return code;
}
