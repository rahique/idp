#pragma once
// Copy this file to secrets.h and fill it in. secrets.h is git-ignored.
// See docs/ESP32-INTEGRATION.md steps 1-4 for where each value comes from.

// WiFi
#define WIFI_SSID "your-network"
#define WIFI_PASSWORD "your-wifi-password"

// Box ID, ^[A-Z]+-[A-Z0-9]{4}$. Must match the ID used with `npm run provision`.
// Leave as "" to derive FRIDGE-XXXX from the last two bytes of the WiFi MAC
// (the serial monitor prints it at boot).
#define DEVICE_ID "FRIDGE-A1B2"

// Optional: the 6-character secret in the pairing code (FRIDGE-A1B2-<secret>), e.g. "7K9P2Q".
// Leave as "" to generate one on first boot and keep it in flash. Either way the
// full code is shown on the display and in the serial log.
#define PAIRING_SECRET ""

// Firebase (project settings -> General -> Web app)
// An empty FIREBASE_API_KEY ("") sends readings without signing in. That only works while
// the database is in test mode, where anyone with the URL can read and write it.
#define FIREBASE_API_KEY "AIza..."
#define FIREBASE_DATABASE_URL "https://your-project-default-rtdb.europe-west1.firebasedatabase.app"

// The ESP32's own Firebase Auth account (Authentication -> Users)
#define FIREBASE_DEVICE_EMAIL "fridge-a1b2@devices.local"
#define FIREBASE_DEVICE_PASSWORD "a-long-random-password"

// Optional: trust only this root CA (PEM). Without it, certificates are verified against
// the list of root CAs that ships with the ESP32 core, which includes Google's.
// #define FRIDGE_ROOT_CA "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----\n"
