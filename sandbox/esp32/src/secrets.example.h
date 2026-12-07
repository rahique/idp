#pragma once
// Copy to secrets.h (git-ignored) and fill in.

#define WIFI_SSID "your-network"
#define WIFI_PASS "your-wifi-password"

// Box ID, e.g. FRIDGE-A1B2. Data goes to devices/<DEVICE_ID>/latest and .../readings/<time>.
#define DEVICE_ID "FRIDGE-A1B2"

// Firebase console -> Realtime Database -> the URL at the top of the Data tab.
#define FIREBASE_DB_URL "https://your-project-default-rtdb.europe-west1.firebasedatabase.app"

// Sign-in (Firebase console -> Authentication -> Users). Leave FIREBASE_API_KEY as ""
// to write without signing in, which only works while the database is in test mode.
#define FIREBASE_API_KEY ""
#define FIREBASE_EMAIL ""
#define FIREBASE_PASSWORD ""
