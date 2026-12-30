# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Firmware support for a DHT22 (humidity and air temperature), a DS3231 clock, a 16x2 I2C LCD, green and red status LEDs, and a buzzer.
- Humidity and air temperature on the box page, and humidity on the overview cards. New reading fields `humidity` and `airTemperature`.
- The box records readings after starting without internet, using the DS3231.
- Shelf sensing with a single HW-488 IR sensor for the whole shelf (`shelfFilled`), with optional control of the sensor's EN pin.
- Uploading without sign-in while the database is in test mode (empty `FIREBASE_API_KEY`), as in the sandbox.
- `firmware/`: ESP32 firmware project (PlatformIO + Arduino). One library per module (sensors, WiFi, NTP, Firebase auth and database client, LittleFS offline buffer, sync service), a thin `src/main.cpp`, and host-side unit tests for the reading format and device ID.
- `firmware/WIRING.md`: how to connect every part, wire by wire, in a build order with a check after each step, plus which ESP32 pins are safe, power, and troubleshooting.
- Local test mode without Firebase: the firmware serves its readings at `http://<board>/api/reading` (`LocalApi`), and the dashboard reads them with `NEXT_PUBLIC_DATA_SOURCE=device` and `NEXT_PUBLIC_DEVICE_URL`.
- Firmware: SSD1306 OLED display (`Display`) showing the temperature and the board's IP address.

- Five temperature probes per box (DS18B20s sharing GPIO 21). The firmware sends every probe (`temperatures`, probe order fixed by serial number) and the warmest as `temperature`. The dashboard lists each probe on the box page, draws one line per probe, and alerts if any probe is out of range.
- Pairing without Firebase: the board has its own pairing secret (from `secrets.h`, or generated once and kept in flash), shows its full code on the display and in the serial log, and checks codes itself (`GET /api/pair`, 5 tries then a 1-minute lock). `npm run provision -- --secret` reuses that secret when registering the box in Firebase.

### Removed
- Demo mode and all generated data (`NEXT_PUBLIC_DATA_SOURCE=mock`, the demo boxes and readings). `device` is now the default data source.
- Unused BoardUI template parts with sample content: settings modal (sample files, tools, plans), team and user menus with sample people, stat cards, and their images.
- The browser smoke test (`npm run e2e`, `playwright-core`): it was built on the demo boxes and data.

### Fixed
- Connecting a box was rejected in device mode: nothing showed the full pairing code, so only the box ID could be entered. The code is now on the board's display, and typing just the box ID explains what is missing.
- Firmware: a door or shelf change within a second of the previous reading is no longer lost until the next regular reading.
- Firmware: a missing OLED is now detected and logged.

### Changed
- Firmware: temperature probes on GPIO 21, door switch on GPIO 27, shelf sensor on GPIO 32. A pin set to `-1` shows as unknown instead of a false value.
- Firmware: the Firebase upload is on by default, and the unauthenticated local API is on only when the upload is off.

### Security
- Firmware: Firebase's TLS certificate is now verified by default. Before, it was accepted unchecked unless a root certificate was added by hand.

## [0.7.1] - 2026-11-25

### Added
- `docs/ESP32-INTEGRATION.md`: step-by-step ESP32 + Firebase guide (device ID, device account, pairing code, firmware settings, NTP, sign-in and token refresh, reading format, sending, timing, offline buffering with LittleFS, connecting in the dashboard, final tests, troubleshooting).

### Changed
- Data contract: history readings are keyed by their timestamp, so retried uploads never create duplicates.

## [0.7.0] - 2026-11-25

### Added
- `npm run provision`: issues a box's pairing code and registers it in Firebase (dry run unless `--write`).
- `docs/DEPLOYMENT.md`: step-by-step Firebase, provisioning and Vercel setup with a check per step.
- `docs/ESP32-DATA-CONTRACT.md`: exactly what the ESP32 must write.
- Security headers on every response; `X-Powered-By` removed.

### Security
- `npm audit` is clean: patched `@grpc/grpc-js` pinned via an npm override.

## [0.6.0] - 2026-11-25

### Added
- **Settings:** profile, light/dark theme, temperature unit (°C/°F) and which alert categories to show (temperature, door, shelf, connectivity). Saved per user (per browser in demo mode).
- °F throughout: cards, box page, chart, alert and event messages, and the box temperature range (entered in °F, stored in °C).
- Phone navigation: menu button and slide-in sidebar below desktop width.
- Error page with "Try again" and a not-found page.

### Fixed
- Box settings could show °C values under a °F label right after page load; preferences now load once for the whole app and the form waits for them.
- Temperature range fields no longer round to the nearest 0.5.

## [0.5.0] - 2026-11-25

### Added
- Overview statistics: boxes, online, offline, average temperature (online boxes), open doors and alerts now, plus an "Active alerts" panel.
- **Alerts & events** page: everything needing attention now, and an event history table (door, temperature, compartment and data-gap events) for 1 hour to 30 days, filterable by box, with pagination.
- **Devices** page: each ESP32 with its box, connection status, last reading and Unpair.

### Fixed
- Event history no longer reports a false "no data" gap between evenly spaced readings.

## [0.4.0] - 2026-11-25

### Added
- **Per-compartment empty/filled tracking.** Select a compartment in the Shelf Builder and switch its signal off or on at any time; "Track all" / "Ignore all" set every compartment. Ignored compartments are greyed out, show "Ignored" and never raise alerts.
- Live empty/filled state on every tracked compartment in the Shelf Builder and on the box page's new full-width shelf layout.
- Per-compartment "shelf empty" alerts (e.g. "Main shelf B3 (Milk) is empty") when the device reports compartments; one shelf alert when it reports a single shelf signal.
- Telemetry mapper accepts `compartmentsFilled` (provisional ESP32 format).

### Changed
- Shelf status chips summarise tracked compartments only ("Main shelf: 2 empty").
- The shelf-wide "Track empty / filled" switch is replaced by per-compartment tracking; shelves saved with it off load as "all compartments ignored".

## [0.3.0] - 2026-11-25

### Added
- **Shelf layout grid** in the Shelf Builder: set rows and columns (1–10), drag the lines between them to resize compartments (or use the arrow keys on a focused line), and name each compartment. Live size readout while dragging; no compartment can shrink below 5%.
- Save / Discard bar for shelf edits; switching boxes is blocked while there are unsaved changes; "Even out" resets sizes.
- Rows and columns in the Connect box dialog.
- Read-only shelf layout on each box's page.

### Changed
- The Shelf Builder is a full-page editor for one box at a time (box picker when several are connected), replacing the per-shelf edit dialog.
- Connect box dialog is shorter and scrolls on small screens; contents and notes are edited in the Shelf Builder.
- Toasts appear top-right.

### Fixed
- Capacity field overflowing the narrow details panel.
- Fixed fields staying red until the next submit; errors now clear as you edit.

## [0.2.0] - 2026-11-25

### Added
- **Shelf Builder** (`/shelves`): each connected box's shelf, with what's stored, capacity, notes and live empty/filled status.
- Shelf setup inside the **Connect box** dialog. A shelf's empty/filled signal can be turned off; an ignored shelf shows no status and raises no alerts, while door and temperature alerts for the box keep working.
- Edit box (name, location, temperature range) and Remove box on the box page.
- `DELETE /api/boxes/:boxId` to unpair a box. Pairing is rate limited (5 attempts per user per 10 minutes).
- Demo-mode boxes persist in the browser.
- Sidebar shows the signed-in account and sign-out instead of template demo users.
- Browser smoke test (`npm run e2e`).

### Changed
- "Add box" is now "Connect box". The pairing code format is checked in the form before contacting the server.
- Alert rules return a list, so one rule can raise an alert per shelf.
- `/boxes` redirects to the Shelf Builder.

## [0.1.0] - 2026-11-25

### Added
- Next.js 16 App Router project with TypeScript, Tailwind CSS v4 and Board UI components.
- Domain layer (`src/core`):
  - box, telemetry and alert types
  - repository ports
  - temperature and connection status rules
  - alert engine with injectable rules
  - pairing-code service
- Realtime Database adapters, plus a mock data source for development (with a demo-mode banner).
- App shell with sidebar navigation and light/dark theme.
- Overview page with live box cards.
- Box detail page with live status and temperature history chart (1h / 24h / 7d / 30d).
- Firebase Auth sign-in and client route guard.
- `GET /api/health` and `POST /api/boxes/pair`. The pairing route is not yet tested against a real Firebase project.
- Realtime Database security rules, `.env.example`, `decision.md`, and Vitest unit tests.
