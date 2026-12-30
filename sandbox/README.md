# Sandbox

Quick experiments, separate from the main dashboard (`src/`) and firmware (`firmware/`). Nothing here is used by the app.

The Firebase upload tried out here is now part of the main firmware: see [Connecting to Firebase](../firmware/README.md#connecting-to-firebase), which also maps this sandbox's `secrets.h` names to the main ones.

```
sandbox/
  esp32/   main.c: WiFi -> NTP clock -> temperature probes, door, shelf -> Firebase (plain C, ESP-IDF)
  WIRING.md  where each part connects, and the line to change when you add it
  web/     index.html, style.css, main.js: shows what the board wrote to Firebase
```

Both use the same database paths and JSON as the main project (`docs/ESP32-DATA-CONTRACT.md`).

## esp32

1. Copy `esp32/src/secrets.example.h` to `esp32/src/secrets.h` (git-ignored) and fill in WiFi, box ID and Firebase.
2. `cd sandbox/esp32 && pio run -t upload -t monitor`

The first build downloads ESP-IDF once (several minutes). After that only `main.c` is recompiled.

Every 10 s (and right away when the door or shelf changes) the serial log shows `reading {"timestamp":...,"temperature":...}`, and with Firebase set, `firebase: uploaded`. Without a database URL it only logs the readings.

**Firebase without sign-in:** leave `FIREBASE_API_KEY` empty and put the database in test mode (Firebase console → Realtime Database → Rules: `".read": true, ".write": true`). Only for testing: anyone with the URL can read and write.

## web

Open `web/index.html` in a browser, or serve it with `npx serve sandbox/web`. Enter the database URL and box ID, then click **Connect**. It shows the temperature (warmest probe), door and shelf ("Not connected" until that part is wired), the time since the last reading, and a chart of the last 60 readings.

With the database in test mode, leave the auth token empty.
