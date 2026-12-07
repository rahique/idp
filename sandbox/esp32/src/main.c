// Sandbox firmware, plain C on ESP-IDF: WiFi -> clock -> sensors -> Firebase.
//
//   1. Connect to WiFi (keeps reconnecting).
//   2. Set the clock over NTP: every reading carries the time it was taken.
//   3. Every READ_INTERVAL_MS, and right away when the door or shelf changes: read the
//      sensors, then PUT devices/<id>/latest and devices/<id>/readings/<unix time>.
//
// What is sent (docs/ESP32-DATA-CONTRACT.md, so the main dashboard can read it too):
//   {"timestamp":1795600000,"temperature":4.2,"doorOpen":false,"shelfFilled":true,"tempWarning":"none"}
// A sensor that isn't connected (pin -1 below) is left out, never sent as a made-up value.
//
// Wiring: sandbox/WIRING.md. Credentials: secrets.h (copy secrets.example.h). Serial log: 115200 baud.

#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "cJSON.h"
#include "driver/gpio.h"
#include "esp_crt_bundle.h"
#include "esp_event.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "esp_netif.h"
#include "esp_netif_sntp.h"
#include "esp_timer.h"
#include "esp_rom_sys.h"
#include "esp_wifi.h"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "freertos/task.h"
#include "nvs_flash.h"
#include "secrets.h"

// ---- Settings ----------------------------------------------------------------
// Pins: -1 = not connected yet. Set the pin once the part is wired (sandbox/WIRING.md).
#define ONEWIRE_PIN GPIO_NUM_21           // DS18B20 data wires (all probes), one 4.7k pull-up to 3V3
#define DOOR_PIN -1              // reed switch to GND, planned GPIO 27. Door shut = LOW
#define SHELF_PIN -1             // IR obstacle sensor OUT, planned GPIO 32. Item present = LOW

#define MAX_PROBES 8
#define READ_INTERVAL_MS 10000   // must stay under 2 minutes or the dashboard shows Offline
#define DEBOUNCE_MS 80           // a door/shelf change must hold this long to count
#define TEMP_MIN_C 2.0f          // the device's own warning range
#define TEMP_MAX_C 8.0f

static const char *TAG = "sandbox";

// ============================================================================
// WiFi
// ============================================================================
#define WIFI_CONNECTED_BIT BIT0
static EventGroupHandle_t wifi_events;

static void on_wifi_event(void *arg, esp_event_base_t base, int32_t id, void *data) {
  if (base == WIFI_EVENT && id == WIFI_EVENT_STA_START) {
    esp_wifi_connect();
  } else if (base == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
    xEventGroupClearBits(wifi_events, WIFI_CONNECTED_BIT);
    ESP_LOGW(TAG, "wifi: disconnected, retrying");
    vTaskDelay(pdMS_TO_TICKS(2000));
    esp_wifi_connect();
  } else if (base == IP_EVENT && id == IP_EVENT_STA_GOT_IP) {
    const ip_event_got_ip_t *event = (const ip_event_got_ip_t *)data;
    ESP_LOGI(TAG, "wifi: connected, ip " IPSTR, IP2STR(&event->ip_info.ip));
    xEventGroupSetBits(wifi_events, WIFI_CONNECTED_BIT);
  }
}

static void wifi_start(void) {
  wifi_events = xEventGroupCreate();
  ESP_ERROR_CHECK(esp_netif_init());
  ESP_ERROR_CHECK(esp_event_loop_create_default());
  esp_netif_create_default_wifi_sta();

  wifi_init_config_t init = WIFI_INIT_CONFIG_DEFAULT();
  ESP_ERROR_CHECK(esp_wifi_init(&init));
  ESP_ERROR_CHECK(esp_event_handler_register(WIFI_EVENT, ESP_EVENT_ANY_ID, on_wifi_event, NULL));
  ESP_ERROR_CHECK(esp_event_handler_register(IP_EVENT, IP_EVENT_STA_GOT_IP, on_wifi_event, NULL));

  wifi_config_t config = {0};
  strncpy((char *)config.sta.ssid, WIFI_SSID, sizeof(config.sta.ssid) - 1);
  strncpy((char *)config.sta.password, WIFI_PASS, sizeof(config.sta.password) - 1);
  ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));
  ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_STA, &config));
  ESP_ERROR_CHECK(esp_wifi_start());
  ESP_LOGI(TAG, "wifi: connecting to %s", WIFI_SSID);
}

static bool wifi_wait(uint32_t timeout_ms) {
  return xEventGroupWaitBits(wifi_events, WIFI_CONNECTED_BIT, pdFALSE, pdTRUE, pdMS_TO_TICKS(timeout_ms)) &
         WIFI_CONNECTED_BIT;
}

// ============================================================================
// Clock (NTP, UTC)
// ============================================================================
static bool clock_is_set(void) { return time(NULL) > 1700000000; }  // anything before Nov 2023 = never set

static void clock_start(void) {
  esp_sntp_config_t config = ESP_NETIF_SNTP_DEFAULT_CONFIG("pool.ntp.org");
  esp_netif_sntp_init(&config);
}

// ============================================================================
// One-wire bus + DS18B20 (bit-banged, no extra component)
// ============================================================================
static portMUX_TYPE onewire_lock = portMUX_INITIALIZER_UNLOCKED;

static void ow_init(void) {
  gpio_reset_pin(ONEWIRE_PIN);
  gpio_set_direction(ONEWIRE_PIN, GPIO_MODE_INPUT_OUTPUT_OD);  // open drain: the resistor pulls high
  gpio_set_level(ONEWIRE_PIN, 1);
}

// Returns true when at least one device answers with a presence pulse.
static bool ow_reset(void) {
  gpio_set_level(ONEWIRE_PIN, 0);
  esp_rom_delay_us(480);
  portENTER_CRITICAL(&onewire_lock);
  gpio_set_level(ONEWIRE_PIN, 1);
  esp_rom_delay_us(70);
  const bool present = gpio_get_level(ONEWIRE_PIN) == 0;
  portEXIT_CRITICAL(&onewire_lock);
  esp_rom_delay_us(410);
  return present;
}

static void ow_write_bit(int bit) {
  portENTER_CRITICAL(&onewire_lock);
  gpio_set_level(ONEWIRE_PIN, 0);
  if (bit) {
    esp_rom_delay_us(6);
    gpio_set_level(ONEWIRE_PIN, 1);
    esp_rom_delay_us(64);
  } else {
    esp_rom_delay_us(60);
    gpio_set_level(ONEWIRE_PIN, 1);
    esp_rom_delay_us(10);
  }
  portEXIT_CRITICAL(&onewire_lock);
}

static int ow_read_bit(void) {
  portENTER_CRITICAL(&onewire_lock);
  gpio_set_level(ONEWIRE_PIN, 0);
  esp_rom_delay_us(3);
  gpio_set_level(ONEWIRE_PIN, 1);
  esp_rom_delay_us(10);
  const int bit = gpio_get_level(ONEWIRE_PIN);
  portEXIT_CRITICAL(&onewire_lock);
  esp_rom_delay_us(53);
  return bit;
}

static void ow_write_byte(uint8_t value) {
  for (int i = 0; i < 8; i++) ow_write_bit((value >> i) & 1);
}

static uint8_t ow_read_byte(void) {
  uint8_t value = 0;
  for (int i = 0; i < 8; i++) value |= (uint8_t)(ow_read_bit() << i);
  return value;
}

static uint8_t ow_crc8(const uint8_t *data, int len) {
  uint8_t crc = 0;
  for (int i = 0; i < len; i++) {
    uint8_t byte = data[i];
    for (int b = 0; b < 8; b++) {
      const uint8_t mix = (crc ^ byte) & 1;
      crc >>= 1;
      if (mix) crc ^= 0x8C;
      byte >>= 1;
    }
  }
  return crc;
}

// Finds every device's 8-byte ROM address (Maxim's search algorithm). Returns how many.
static int ow_search(uint8_t roms[][8], int max) {
  uint8_t rom[8] = {0};
  int last_discrepancy = 0;
  int count = 0;
  bool last_device = false;

  while (!last_device && count < max) {
    if (!ow_reset()) break;
    ow_write_byte(0xF0);  // SEARCH ROM
    int last_zero = 0;
    for (int bit = 1; bit <= 64; bit++) {
      const int byte = (bit - 1) / 8;
      const uint8_t mask = (uint8_t)(1 << ((bit - 1) % 8));
      const int id = ow_read_bit();
      const int complement = ow_read_bit();
      if (id && complement) return count;  // nobody answered
      int direction;
      if (id != complement) {
        direction = id;  // every remaining device has the same bit here
      } else {
        direction = bit < last_discrepancy ? ((rom[byte] & mask) != 0) : (bit == last_discrepancy);
        if (direction == 0) last_zero = bit;
      }
      if (direction) rom[byte] |= mask; else rom[byte] &= (uint8_t)~mask;
      ow_write_bit(direction);
    }
    last_discrepancy = last_zero;
    if (last_discrepancy == 0) last_device = true;
    if (ow_crc8(rom, 7) == rom[7] && rom[0] == 0x28) memcpy(roms[count++], rom, 8);  // 0x28 = DS18B20
  }
  return count;
}

static uint8_t probe_roms[MAX_PROBES][8];
static int probe_count = 0;

// Finds the probes and sorts them by address, so "probe 1" is always the same probe.
static void probes_scan(void) {
  probe_count = ow_search(probe_roms, MAX_PROBES);
  for (int i = 1; i < probe_count; i++) {
    for (int j = i; j > 0 && memcmp(probe_roms[j - 1], probe_roms[j], 8) > 0; j--) {
      uint8_t tmp[8];
      memcpy(tmp, probe_roms[j], 8);
      memcpy(probe_roms[j], probe_roms[j - 1], 8);
      memcpy(probe_roms[j - 1], tmp, 8);
    }
  }
  ESP_LOGI(TAG, "temp: %d DS18B20 probe(s) found on GPIO %d", probe_count, ONEWIRE_PIN);
  for (int i = 0; i < probe_count; i++) {
    const uint8_t *r = probe_roms[i];
    ESP_LOGI(TAG, "  probe %d = %02X%02X%02X%02X%02X%02X%02X%02X", i + 1, r[0], r[1], r[2], r[3], r[4], r[5],
             r[6], r[7]);
  }
}

// Measures every probe. valid[i] is false when probe i gave no usable value.
static void probes_read(float *celsius, bool *valid) {
  if (!ow_reset()) {
    for (int i = 0; i < probe_count; i++) valid[i] = false;
    return;
  }
  ow_write_byte(0xCC);  // SKIP ROM: every probe at once
  ow_write_byte(0x44);  // CONVERT T
  vTaskDelay(pdMS_TO_TICKS(750));  // 12-bit conversion time

  for (int i = 0; i < probe_count; i++) {
    valid[i] = false;
    if (!ow_reset()) continue;
    ow_write_byte(0x55);  // MATCH ROM
    for (int b = 0; b < 8; b++) ow_write_byte(probe_roms[i][b]);
    ow_write_byte(0xBE);  // READ SCRATCHPAD
    uint8_t pad[9];
    for (int b = 0; b < 9; b++) pad[b] = ow_read_byte();
    if (ow_crc8(pad, 8) != pad[8]) continue;  // wiring noise
    const float value = (int16_t)((pad[1] << 8) | pad[0]) / 16.0f;
    if (value == 85.0f) continue;  // power-on value, not a real measurement
    celsius[i] = value;
    valid[i] = true;
  }
}

// ============================================================================
// Door and shelf: one digital input each, debounced
// ============================================================================
typedef struct {
  int pin;            // -1 = not connected
  int active_level;   // pin level meaning "door open" / "shelf filled"
  bool state;         // debounced
  bool last_raw;
  int64_t raw_changed_ms;
} digital_sensor_t;

static digital_sensor_t door = {.pin = DOOR_PIN, .active_level = 1};   // HIGH = open
static digital_sensor_t shelf = {.pin = SHELF_PIN, .active_level = 0}; // LOW = filled

static int64_t now_ms(void) { return esp_timer_get_time() / 1000; }

static void sensor_init(digital_sensor_t *s) {
  if (s->pin < 0) return;
  gpio_reset_pin((gpio_num_t)s->pin);
  gpio_set_direction((gpio_num_t)s->pin, GPIO_MODE_INPUT);
  gpio_set_pull_mode((gpio_num_t)s->pin, GPIO_PULLUP_ONLY);
  s->state = s->last_raw = gpio_get_level((gpio_num_t)s->pin) == s->active_level;
  s->raw_changed_ms = now_ms();
}

// Returns true when the debounced state just changed.
static bool sensor_update(digital_sensor_t *s) {
  if (s->pin < 0) return false;
  const bool raw = gpio_get_level((gpio_num_t)s->pin) == s->active_level;
  if (raw != s->last_raw) {
    s->last_raw = raw;
    s->raw_changed_ms = now_ms();
    return false;
  }
  if (raw != s->state && now_ms() - s->raw_changed_ms >= DEBOUNCE_MS) {
    s->state = raw;
    return true;
  }
  return false;
}

// ============================================================================
// HTTPS + Firebase
// ============================================================================
static char response[4096];
static char id_token[2048];
static int64_t token_expires_at = 0;  // unix seconds

// Sends one request. Returns the HTTP status (or -1); the body, if any, ends up in `response`.
static int https_request(esp_http_client_method_t method, const char *url, const char *content_type,
                         const char *body) {
  esp_http_client_config_t config = {
      .url = url,
      .method = method,
      .timeout_ms = 10000,
      .crt_bundle_attach = esp_crt_bundle_attach,  // verifies the server's certificate
      .buffer_size_tx = 2048,                      // long URLs: the auth token is ~1 KB
  };
  esp_http_client_handle_t client = esp_http_client_init(&config);
  if (!client) return -1;
  esp_http_client_set_header(client, "Content-Type", content_type);

  const int length = body ? (int)strlen(body) : 0;
  int status = -1;
  response[0] = '\0';
  if (esp_http_client_open(client, length) == ESP_OK) {
    if (length == 0 || esp_http_client_write(client, body, length) == length) {
      esp_http_client_fetch_headers(client);
      status = esp_http_client_get_status_code(client);
      const int read = esp_http_client_read_response(client, response, sizeof(response) - 1);
      response[read > 0 ? read : 0] = '\0';
    }
  }
  esp_http_client_cleanup(client);
  return status;
}

static bool firebase_configured(void) {
  return strncmp(FIREBASE_DB_URL, "https://", 8) == 0 && strstr(FIREBASE_DB_URL, "your-project") == NULL;
}

static bool firebase_uses_auth(void) { return FIREBASE_API_KEY[0] != '\0'; }

// Email/password sign-in over REST. The token lasts an hour; renewed 5 minutes early.
static bool firebase_sign_in(void) {
  char url[256];
  snprintf(url, sizeof(url), "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=%s",
           FIREBASE_API_KEY);
  char body[256];
  snprintf(body, sizeof(body), "{\"email\":\"%s\",\"password\":\"%s\",\"returnSecureToken\":true}", FIREBASE_EMAIL,
           FIREBASE_PASSWORD);

  const int status = https_request(HTTP_METHOD_POST, url, "application/json", body);
  if (status != 200) {
    ESP_LOGE(TAG, "firebase: sign-in failed, HTTP %d: %.200s", status, response);
    return false;
  }
  cJSON *json = cJSON_Parse(response);
  const cJSON *token = cJSON_GetObjectItem(json, "idToken");
  const cJSON *expires = cJSON_GetObjectItem(json, "expiresIn");
  const bool ok = cJSON_IsString(token) && strlen(token->valuestring) < sizeof(id_token);
  if (ok) {
    strcpy(id_token, token->valuestring);
    const int seconds = cJSON_IsString(expires) ? atoi(expires->valuestring) : 3600;
    token_expires_at = time(NULL) + seconds - 300;
    ESP_LOGI(TAG, "firebase: signed in");
  }
  cJSON_Delete(json);
  return ok;
}

// PUT a JSON value at a database path, e.g. "devices/FRIDGE-A1B2/latest". Returns the HTTP status.
static int firebase_put(const char *path, const char *json) {
  if (firebase_uses_auth() && time(NULL) >= token_expires_at && !firebase_sign_in()) return -1;

  static char url[2560];
  if (firebase_uses_auth()) {
    snprintf(url, sizeof(url), "%s/%s.json?auth=%s", FIREBASE_DB_URL, path, id_token);
  } else {
    snprintf(url, sizeof(url), "%s/%s.json", FIREBASE_DB_URL, path);
  }
  const int status = https_request(HTTP_METHOD_PUT, url, "application/json", json);
  if (status == 401) token_expires_at = 0;  // token rejected: sign in again next time
  if (status != 200) ESP_LOGW(TAG, "firebase: PUT %s -> HTTP %d: %.200s", path, status, response);
  return status;
}

// ============================================================================
// Reading -> JSON (docs/ESP32-DATA-CONTRACT.md)
// ============================================================================
static void reading_json(char *out, size_t size, time_t now, const float *celsius, const bool *valid, int count) {
  // With several probes, "temperature" is the warmest; the warning covers every probe.
  float warmest = 0;
  bool any = false, high = false, low = false;
  for (int i = 0; i < count; i++) {
    if (!valid[i]) continue;
    if (!any || celsius[i] > warmest) warmest = celsius[i];
    any = true;
    high = high || celsius[i] > TEMP_MAX_C;
    low = low || celsius[i] < TEMP_MIN_C;
  }

  int n = snprintf(out, size, "{\"timestamp\":%lld", (long long)now);
  if (any) n += snprintf(out + n, size - n, ",\"temperature\":%.1f", warmest);
  if (door.pin >= 0) n += snprintf(out + n, size - n, ",\"doorOpen\":%s", door.state ? "true" : "false");
  if (shelf.pin >= 0) n += snprintf(out + n, size - n, ",\"shelfFilled\":%s", shelf.state ? "true" : "false");
  if (any) n += snprintf(out + n, size - n, ",\"tempWarning\":\"%s\"", high ? "high" : low ? "low" : "none");
  snprintf(out + n, size - n, "}");
}

// ============================================================================
// Main
// ============================================================================
void app_main(void) {
  esp_err_t err = nvs_flash_init();  // WiFi keeps its calibration in NVS
  if (err == ESP_ERR_NVS_NO_FREE_PAGES || err == ESP_ERR_NVS_NEW_VERSION_FOUND) {
    ESP_ERROR_CHECK(nvs_flash_erase());
    err = nvs_flash_init();
  }
  ESP_ERROR_CHECK(err);

  ow_init();
  probes_scan();
  sensor_init(&door);
  sensor_init(&shelf);
  ESP_LOGI(TAG, "door: %s, shelf: %s", door.pin >= 0 ? "connected" : "not connected (DOOR_PIN -1)",
           shelf.pin >= 0 ? "connected" : "not connected (SHELF_PIN -1)");
  wifi_start();
  clock_start();

  if (!firebase_configured()) {
    ESP_LOGW(TAG, "firebase: FIREBASE_DB_URL not set in secrets.h, readings are only logged");
  }

  int64_t last_reading_ms = -READ_INTERVAL_MS;  // first reading as soon as possible
  while (true) {
    vTaskDelay(pdMS_TO_TICKS(20));
    const bool door_changed = sensor_update(&door);
    const bool shelf_changed = sensor_update(&shelf);
    if (door_changed) ESP_LOGI(TAG, "door %s", door.state ? "opened" : "closed");
    if (shelf_changed) ESP_LOGI(TAG, "shelf %s", shelf.state ? "filled" : "emptied");

    const bool due = now_ms() - last_reading_ms >= READ_INTERVAL_MS;
    if (!due && !door_changed && !shelf_changed) continue;

    if (!wifi_wait(due ? 30000 : 0)) {
      if (due) ESP_LOGW(TAG, "waiting for wifi...");
      continue;
    }
    if (!clock_is_set()) {
      ESP_LOGI(TAG, "waiting for the clock (NTP)...");
      vTaskDelay(pdMS_TO_TICKS(1000));
      continue;
    }
    last_reading_ms = now_ms();
    if (probe_count == 0) probes_scan();  // plugged in later?

    float celsius[MAX_PROBES] = {0};
    bool valid[MAX_PROBES] = {0};
    probes_read(celsius, valid);

    const time_t now = time(NULL);
    char json[512];
    reading_json(json, sizeof(json), now, celsius, valid, probe_count);
    ESP_LOGI(TAG, "reading %s", json);

    if (firebase_configured()) {
      static time_t last_key = 0;
      static int same_second = 0;
      same_second = now == last_key ? same_second + 1 : 0;  // two readings in one second get _1, _2 ...
      last_key = now;
      char path[96];
      if (same_second == 0) {
        snprintf(path, sizeof(path), "devices/%s/readings/%lld", DEVICE_ID, (long long)now);
      } else {
        snprintf(path, sizeof(path), "devices/%s/readings/%lld_%d", DEVICE_ID, (long long)now, same_second);
      }
      if (firebase_put(path, json) == 200) {
        snprintf(path, sizeof(path), "devices/%s/latest", DEVICE_ID);
        if (firebase_put(path, json) == 200) ESP_LOGI(TAG, "firebase: uploaded");
      }
    }

  }
}
