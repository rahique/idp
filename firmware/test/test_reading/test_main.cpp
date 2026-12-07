#include <ArduinoJson.h>
#include <unity.h>

#include <string>

#include "DeviceId.h"
#include "Reading.h"

using namespace fridge;

void setUp() {}
void tearDown() {}

static JsonDocument parse(const std::string& json) {
  JsonDocument doc;
  TEST_ASSERT_TRUE(deserializeJson(doc, json) == DeserializationError::Ok);
  return doc;
}

void test_full_reading_matches_contract() {
  Reading r;
  r.timestamp = 1795600000;
  r.setTemperature(4.2f, 2.0f, 8.0f);
  r.setDoor(false);
  r.setGrid(2, 3);
  r.setCompartment(0, 0, Occupancy::Filled);
  r.setCompartment(0, 1, Occupancy::Empty);
  // (1,2) stays Unknown -> null

  JsonDocument doc = parse(toJson(r));
  TEST_ASSERT_EQUAL_UINT32(1795600000, doc["timestamp"].as<uint32_t>());
  TEST_ASSERT_FLOAT_WITHIN(0.001, 4.2, doc["temperature"].as<float>());
  TEST_ASSERT_FALSE(doc["doorOpen"].as<bool>());
  TEST_ASSERT_EQUAL_STRING("none", doc["tempWarning"].as<const char*>());
  TEST_ASSERT_TRUE(doc["compartmentsFilled"]["0-0"].as<bool>());
  TEST_ASSERT_TRUE(doc["compartmentsFilled"]["0-1"].is<bool>());
  TEST_ASSERT_FALSE(doc["compartmentsFilled"]["0-1"].as<bool>());
  TEST_ASSERT_TRUE(doc["compartmentsFilled"]["1-2"].isNull());
  TEST_ASSERT_EQUAL_UINT(6, doc["compartmentsFilled"].size());  // null cells are still sent
}

void test_missing_sensors_are_left_out() {
  Reading r;
  r.timestamp = 1795600000;

  JsonDocument doc = parse(toJson(r));
  TEST_ASSERT_EQUAL_UINT32(1795600000, doc["timestamp"].as<uint32_t>());
  TEST_ASSERT_TRUE(doc["temperature"].isNull());
  TEST_ASSERT_TRUE(doc["doorOpen"].isNull());
  TEST_ASSERT_TRUE(doc["shelfFilled"].isNull());
  TEST_ASSERT_TRUE(doc["compartmentsFilled"].isNull());
  TEST_ASSERT_TRUE(doc["tempWarning"].isNull());
}

void test_temperature_warning_thresholds() {
  TEST_ASSERT_TRUE(evaluateTempWarning(1.9f, 2.0f, 8.0f) == TempWarning::Low);
  TEST_ASSERT_TRUE(evaluateTempWarning(8.1f, 2.0f, 8.0f) == TempWarning::High);
  TEST_ASSERT_TRUE(evaluateTempWarning(2.0f, 2.0f, 8.0f) == TempWarning::None);
  TEST_ASSERT_TRUE(evaluateTempWarning(8.0f, 2.0f, 8.0f) == TempWarning::None);

  Reading r;
  r.timestamp = 1;
  r.setTemperature(12.0f, 2.0f, 8.0f);
  TEST_ASSERT_EQUAL_STRING("high", parse(toJson(r))["tempWarning"].as<const char*>());
}

void test_grid_limits() {
  Reading r;
  TEST_ASSERT_FALSE(r.setGrid(0, 3));
  TEST_ASSERT_FALSE(r.setGrid(11, 3));
  TEST_ASSERT_TRUE(r.setGrid(10, 10));
  // Out of range writes are ignored, not memory corruption.
  r.setCompartment(10, 0, Occupancy::Filled);
  r.setCompartment(0, 10, Occupancy::Filled);
}

void test_reading_key_adds_suffix_for_same_second() {
  TEST_ASSERT_EQUAL_STRING("1795600000", readingKey(1795600000, 0).c_str());
  TEST_ASSERT_EQUAL_STRING("1795600000_2", readingKey(1795600000, 2).c_str());
}

void test_device_id_validation() {
  TEST_ASSERT_TRUE(isValidDeviceId("FRIDGE-A1B2"));
  TEST_ASSERT_TRUE(isValidDeviceId("X-0000"));
  TEST_ASSERT_FALSE(isValidDeviceId(""));
  TEST_ASSERT_FALSE(isValidDeviceId("fridge-A1B2"));
  TEST_ASSERT_FALSE(isValidDeviceId("FRIDGE-A1B"));
  TEST_ASSERT_FALSE(isValidDeviceId("FRIDGE-A1B2C"));
  TEST_ASSERT_FALSE(isValidDeviceId("-A1B2"));
  TEST_ASSERT_FALSE(isValidDeviceId("FRIDGE1-A1B2"));
  TEST_ASSERT_FALSE(isValidDeviceId("FRIDGE-A1-2"));
}

void test_device_id_from_mac_is_valid() {
  const uint8_t mac[6] = {0x24, 0x6F, 0x28, 0x01, 0xa1, 0xb2};
  const std::string id = deviceIdFromMac(mac);
  TEST_ASSERT_EQUAL_STRING("FRIDGE-A1B2", id.c_str());
  TEST_ASSERT_TRUE(isValidDeviceId(id));
}

void test_several_probes() {
  const float celsius[5] = {4.1f, 7.94f, 0.0f, 3.0f, 1.5f};
  const bool valid[5] = {true, true, false, true, true};
  Reading r;
  r.timestamp = 1;
  r.setTemperatures(celsius, valid, 5, 2.0f, 8.0f);

  JsonDocument doc = parse(toJson(r));
  TEST_ASSERT_FLOAT_WITHIN(0.001, 7.9, doc["temperature"].as<float>());  // warmest
  TEST_ASSERT_EQUAL_STRING("low", doc["tempWarning"].as<const char*>());  // probe 5 is below 2 °C
  TEST_ASSERT_EQUAL_UINT(5, doc["temperatures"].size());
  TEST_ASSERT_FLOAT_WITHIN(0.001, 4.1, doc["temperatures"][0].as<float>());
  TEST_ASSERT_TRUE(doc["temperatures"][2].isNull());

  // Too warm wins over too cold.
  const float mixed[2] = {9.0f, 1.0f};
  const bool both[2] = {true, true};
  r.setTemperatures(mixed, both, 2, 2.0f, 8.0f);
  TEST_ASSERT_EQUAL_STRING("high", parse(toJson(r))["tempWarning"].as<const char*>());
}

void test_no_valid_probe_leaves_temperature_out() {
  const float celsius[2] = {0.0f, 0.0f};
  const bool valid[2] = {false, false};
  Reading r;
  r.timestamp = 1;
  r.setTemperatures(celsius, valid, 2, 2.0f, 8.0f);

  JsonDocument doc = parse(toJson(r));
  TEST_ASSERT_TRUE(doc["temperature"].isNull());
  TEST_ASSERT_TRUE(doc["tempWarning"].isNull());
  TEST_ASSERT_EQUAL_UINT(2, doc["temperatures"].size());
  TEST_ASSERT_TRUE(doc["temperatures"][0].isNull());
}

void test_pairing_code() {
  const uint32_t random[6] = {0, 1, 31, 32, 100, 7};
  const std::string secret = pairingSecretFromRandom(random);
  TEST_ASSERT_EQUAL_STRING("23Z269", secret.c_str());
  TEST_ASSERT_TRUE(isValidPairingSecret(secret));
  TEST_ASSERT_FALSE(isValidPairingSecret("7k9p2q"));
  TEST_ASSERT_FALSE(isValidPairingSecret("7K9P2"));
  TEST_ASSERT_EQUAL_STRING("FRIDGE-A1B2-7K9P2Q", pairingCode("FRIDGE-A1B2", "7K9P2Q").c_str());

  TEST_ASSERT_TRUE(pairingSecretMatches("7K9P2Q", "7K9P2Q"));
  TEST_ASSERT_TRUE(pairingSecretMatches(" 7k9p2q ", "7K9P2Q"));
  TEST_ASSERT_FALSE(pairingSecretMatches("7K9P2R", "7K9P2Q"));
  TEST_ASSERT_FALSE(pairingSecretMatches("", "7K9P2Q"));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_full_reading_matches_contract);
  RUN_TEST(test_missing_sensors_are_left_out);
  RUN_TEST(test_temperature_warning_thresholds);
  RUN_TEST(test_grid_limits);
  RUN_TEST(test_reading_key_adds_suffix_for_same_second);
  RUN_TEST(test_device_id_validation);
  RUN_TEST(test_device_id_from_mac_is_valid);
  RUN_TEST(test_several_probes);
  RUN_TEST(test_no_valid_probe_leaves_temperature_out);
  RUN_TEST(test_pairing_code);
  return UNITY_END();
}
