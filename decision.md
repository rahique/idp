# Decision log

Every major technical decision for this project, newest at the bottom.
Format: context → decision → consequences. Change a decision by adding a new
entry that supersedes the old one; don't edit history.

Status: **Accepted**, **Provisional** (waiting on information), or **Superseded by D-xxx**.

---

## D-001: Next.js App Router as both frontend and backend
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** We need a web dashboard plus a few server endpoints (pairing, later admin tasks).
**Decision:** A single Next.js 16 App Router project. Pages are under `src/app/(dashboard)`, and server endpoints are Route Handlers under `src/app/api`.
**Consequences:**
- One repo and one deploy.
- Next 16 differs from older versions: `middleware` is now `proxy`, and request-time data (`params`, `usePathname`) must be read inside `<Suspense>` so routes can prerender.
- Docs ship in `node_modules/next/dist/docs/`.

## D-002: Board UI as the component library
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** The user chose Board UI (boardui.com).
**Decision:** Install with `npx boardui@latest init` / `add`. Components are copied into `src/components/{base,application,foundations}` as source, with no runtime package.
**Consequences:**
- We own the code and can modify it. Modifications are marked with a "Project change" comment.
- Colors and typography come only from Board UI semantic tokens (see `AGENTS.md`), which gives dark mode for free.
- Tailwind CSS v4 and React Aria come with it.

## D-003: Firebase Realtime Database as the data store
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** The ESP32 firmware is a separate project and already writes to the Firebase Realtime Database.
**Decision:**
- The dashboard reads the same database. There is no device-ingestion API in this app.
- The original spec's Firestore design and `/api/iot/readings` endpoint are dropped.
- Offline buffering is the firmware's responsibility.

**Consequences:**
- Live updates come from RTDB `onValue` listeners.
- History queries use `orderByChild("timestamp")`, which needs `.indexOn` in the rules.

## D-004: SOLID layered architecture (ports and adapters)
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** The project must follow SOLID, and the firmware's data format is not final.
**Decision:**

| Layer | Location | Rule |
|---|---|---|
| Domain | `src/core` | Pure TypeScript: types, business rules, port interfaces. No React, Next or Firebase imports. |
| Infrastructure | `src/infrastructure` | Adapters that implement ports: RTDB, mock, crypto. |
| Composition roots | `src/providers/client-services.ts` (browser), `src/server/container.ts` (server) | The only places that pick concrete classes. |
| Features | `src/features/*` | UI and hooks per feature. They depend on ports via `useServices()`, never on Firebase directly. |
| Shared UI | `src/components/{layout,boards,charts}` | Presentational only. |

How each SOLID principle shows up:
- **S** (single responsibility): one class or function per job, e.g. `TemperatureHighRule`, `evaluateConnection`, `telemetry-mapper`.
- **O** (open/closed): `AlertEngine` takes a list of `AlertRule`s. A new alert type is a new class, and the engine doesn't change.
- **L** (Liskov substitution): `MockTelemetryRepository` and `RtdbTelemetryRepository` are interchangeable behind the same interfaces.
- **I** (interface segregation): `TelemetryStream` and `TelemetryHistory` are separate, and so are `BoxReader` and `BoxWriter`.
- **D** (dependency inversion): `PairingService` depends on the `DeviceRegistry` and `SecretHasher` ports, never on Firebase Admin.

**Consequences:**
- Business rules are unit-tested without Firebase.
- A firmware format change touches one mapper.

## D-005: Firmware data contract isolated in two files
**Date:** 2026-11-25 · **Status:** Provisional (waiting for the ESP32 project's real format)

**Context:** The ESP32 reports temperature, door open/closed, shelf empty/filled and a too-low/too-high warning. The exact paths and field names are unknown.
**Decision:** Assume the format below. Everything that depends on it lives in `src/infrastructure/rtdb/paths.ts` and `telemetry-mapper.ts`.

```
devices/{deviceId}/latest             { temperature, doorOpen, shelfFilled, tempWarning: "low"|"high"|"none", timestamp }
devices/{deviceId}/readings/{pushId}  same shape, appended
timestamp: epoch seconds
```

**Consequences:**
- When the real format arrives, update those two files and their test.
- Malformed payloads are dropped (`null`) instead of crashing the UI.

## D-006: One box = one ESP32; box ID = device ID
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** There is one box today. Multiple units must be possible later.
**Decision:**
- Each box has exactly one ESP32, and the box ID is the ESP32's hardware ID (e.g. `FRIDGE-A1B2`).
- Everything is keyed by that ID, so adding a unit is data, not code.

**Consequences:** Swapping a box's ESP32 would need a migration. Revisit if that becomes a real need.

## D-007: Pairing a box with a code
**Date:** 2026-11-25 · **Status:** Accepted (Phase 2 completes the UI)

**Context:** The user wants to link a box and the dashboard "with a code".
**Decision:**
- Each box carries a pairing code: `<deviceId>-<6-char secret>`, e.g. `FRIDGE-A1B2-7K9P2Q`.
- `deviceClaims/{deviceId}` stores the SHA-256 of the secret and the `ownerUid`. Only the Admin SDK can read it.
- `POST /api/boxes/pair` verifies the code and claims the device in an RTDB transaction, so two users can't both claim it.
- "Unknown device" and "wrong secret" return the same error, so codes can't be probed.

**Consequences:**
- Provisioning a box means writing its claim hash. A provisioning script is still to be written.
- A 6-character secret is brute-forceable without rate limiting. Rate limiting must ship before the endpoint is public (Phase 2).

## D-008: Authentication with Firebase Auth; RTDB rules enforce access
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** Dashboard data must be private to each user.
**Decision:**
- Users sign in with email and password through the Firebase client SDK.
- Access is enforced by `database.rules.json`:
  - users read only `users/{theirUid}`
  - users read only `devices/{id}` for devices they own
  - a device writes only its own `devices/{id}`
- `AuthGate` redirects signed-out users in the browser. Our own API routes verify the Firebase ID token (`Authorization: Bearer`).
- No session cookies and no `proxy.ts` yet.

**Consequences:**
- Security does not depend on client-side code.
- If server-rendered private pages are needed later, add session cookies plus `proxy.ts`.

## D-009: Mock data source for development
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** No Firebase project exists yet, and the UI must be buildable now.
**Decision:**
- `NEXT_PUBLIC_DATA_SOURCE=mock` (the default) uses generated data from `src/infrastructure/mock`.
- The mock data source has its own adapters behind the same ports.
- A banner on every page says demo data is showing.
- The Firebase SDK is loaded with dynamic `import()`, so mock mode never initializes it.

**Consequences:** Set `NEXT_PUBLIC_DATA_SOURCE=firebase` plus the Firebase env vars to use real data.

## D-010: Hosting on Vercel
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** Free hosting with first-class Next.js support is needed.
**Decision:** Deploy to Vercel (Hobby plan) from the Git repo.
**Consequences:**
- Firebase App Hosting is not used, because it requires the paid Blaze plan.
- Environment variables are set in the Vercel dashboard.

## D-011: Lint rules relaxed only for vendored Board UI code
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** Board UI's copied components trip `react-hooks/set-state-in-effect` and one unused import.
**Decision:**
- Downgrade those two rules to warnings for `src/components/{base,application,foundations}` only.
- Project code keeps the full rule set.

**Consequences:** Upstream Board UI updates merge cleanly. The warnings stay visible.

## D-012: Testing with Vitest
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- Unit tests sit next to the code as `*.test.ts`.
- The domain layer and the mapper are tested first.
- `npm test` runs them.

## D-013: Git workflow and versioning
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- Conventional Commits: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, with an optional scope.
- Semantic versioning in `package.json`, with an annotated git tag per release (`v0.1.0`) and an entry in `CHANGELOG.md`.
- `main` always builds. New work goes on `feat/<topic>` branches and is merged once tests, lint and build pass.

## D-014: Status colors
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:** All status-to-color mapping lives in `components/boards/status-chip.tsx`.

| Color | Meaning |
|---|---|
| Green | normal, online, door closed, shelf filled |
| Red | too warm, door open |
| Amber | too cold, shelf empty |
| Gray | offline or unknown |

## D-015: Online/offline inferred from data age
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** The ESP32 writes to Firebase directly, so nothing reports a disconnect.
**Decision:**
- A device counts as offline when its latest reading is more than 2 minutes old (`DEFAULT_STALE_AFTER_MS`).
- The UI re-checks every 15 seconds (`useNow`).

**Consequences:**
- The firmware must write at least every 2 minutes, or the threshold must be raised.
- This is still provisional until the firmware's reporting interval is known.

## D-016: Shelves inside boxes; Shelf Builder replaces Box Builder
**Date:** 2026-11-25 · **Status:** Accepted · **Supersedes:** the layout editor added on this branch (never released)

**Context:** The user clarified the model:
- A **box** is a physical fridge with an ESP32, connected with its code. Several boxes can be connected.
- A **shelf** is a space inside a box for items (e.g. boxes of medicine). It has an empty/filled sensor.
- The user does not need a dashboard layout editor.

**Decision:**
- `Box.shelves: Shelf[]`. A shelf has a name, what's stored, capacity (item count), notes, and `monitorOccupancy`. A shelf's index is its sensor slot on the device.
- One shelf per box for now (`MAX_SHELVES_PER_BOX = 1`). Raise the constant when the hardware supports more.
- Shelves are set up in the "Connect box" dialog and edited later in the **Shelf Builder** (`/shelves`).
- Box settings (name, location, temperature range) and Remove moved to the box's own page. `/boxes` redirects to `/shelves`.
- The drag-and-drop layout editor, the layout storage and `@dnd-kit` were removed. The overview uses a fixed responsive grid.

**Consequences:**
- Boxes saved before shelves existed get a default shelf when read (`parseStoredBox`), so no data migration is needed.
- Telemetry carries `shelves: ShelfState[]` by slot. The mapper accepts today's single `shelfFilled` flag or a future `shelvesFilled` array.

## D-017: Alert scope (box vs shelf); ignoring a shelf signal
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- Temperature, door and connectivity alerts are **box-level**.
- "Shelf empty" is **shelf-level**. It fires only for shelves with `monitorOccupancy = true`.
- An ignored shelf shows "Ignored" in the Shelf Builder and no status anywhere else.
- `AlertRule.evaluate` now returns `Alert[]` so that one rule can raise an alert per shelf. `Alert.shelfId` is set for shelf alerts.

**Consequences:**
- Turning off a shelf's signal never affects the box's door or temperature alerts. This is covered by a unit test.

## D-018: Forms validate with zod, not the browser
**Date:** 2026-11-25 · **Status:** Accepted

**Context:**
- Native `required` popups fired before our checks, so our specific messages never showed.
- Number fields with `minValue` silently clamped 0 to 1 and saved it.

**Decision:**
- Forms use `noValidate`. The same zod schemas validate in the browser and in the API, and field errors show inline.
- The capacity field has no min/max, so out-of-range values are reported instead of silently corrected.
- The pairing code format is checked in the form as well as on the server.

## D-019: Browser smoke test with playwright-core and the installed Edge
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- `npm run e2e` drives the real UI in demo mode through the connect, shelf, box-settings and remove flows.
- It uses `playwright-core` with the locally installed Microsoft Edge (`E2E_CHANNEL=chrome` for Chrome), so no browser download is needed.
- It runs against `next start`.

## D-020: Shelf layout as a resizable compartment grid
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** The user wants to define a shelf in rows and columns and resize the compartments by dragging the row and column lines. A compartment is one space on the shelf. The user called these "boxes", but the app says "compartment" so they aren't confused with the physical box (the fridge with the ESP32).

**Decision:**
- `Shelf.grid` stores `columnWidths` and `rowHeights` as fractions that each sum to 1, plus optional compartment names keyed `"row-column"`. Fractions keep the layout the same at every screen size.
- Limits: 1–10 rows and columns. No track can go below 5% (`MIN_TRACK_FRACTION`).
- Dragging a line changes only the two tracks beside it (`moveDivider`), so the total stays 1. Each move is computed from the sizes at drag start, so rounding doesn't drift.
- Changing the row or column count evens out that direction and drops names outside the new grid. This is predictable, at the cost of losing custom sizes in that direction.
- The Shelf Builder page is an editor with a draft. It has Save and Discard, and you can't switch boxes while changes are unsaved.
- The lines are keyboard accessible: they are `role="separator"` elements, and the arrow keys move them 1% (Shift for 10%).
- Compartments are named "A1", "B3", … (row letter + column number). You can give each one your own name.
- The Connect dialog only asks for rows and columns. Resizing and naming happen in the Shelf Builder.

**Consequences:**
- Stored grids are repaired on read (`normalizeTracks`), and shelves saved before grids existed get a 2×3 grid.
- Compartments are layout only. The ESP32 still reports one empty/filled signal per shelf (D-016). Per-compartment sensing would need a firmware change.

## D-021: Form and overlay fixes found by the browser test
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- **Connect dialog:** its body scrolls, using Board UI's ScrollFade, and it asks only what's needed to connect. Before this, the Connect button could end up below the screen.
- **Toasts** appear at the top right, so they never cover the Shelf Builder's sticky Save bar.
- **Shelf form fields** sit side by side only when the form itself is wide enough (a container query). The fixed layout overflowed the narrow side panel.
- **Validation state:** required inputs use `validationBehavior="aria"`, so the invalid state comes only from our zod errors. React Aria's own required check kept fixed fields red until the next submit.
- **Errors clear as soon as the field is edited.**

## D-022: Empty/filled tracking per compartment
**Date:** 2026-11-25 · **Status:** Accepted · **Supersedes:** the shelf-wide switch in D-016/D-017

**Context:** The user wants to ignore the empty/filled signal of individual compartments, and to change this at any time after the shelf is built.

**Decision:**
- **Storage:** `ShelfGrid.ignored` lists the compartments whose signal is ignored. Every other compartment is tracked. `Shelf.monitorOccupancy` is removed.
- **Editing:** a switch in the Shelf Builder's compartment panel ignores or tracks the selected compartment. "Track all" and "Ignore all" set every compartment. The Connect dialog keeps one switch that sets all compartments.
- **Display:** ignored compartments are greyed out and labelled "Ignored". Tracked ones show their live state. Narrow cells show a coloured dot instead of the word.
- **Telemetry:**
  - `ShelfReading` = `{ state, compartments }`. The mapper accepts `compartmentsFilled: { "row-column": bool | null }` (provisional, D-005).
  - If the device sends per-compartment data, each tracked compartment uses its own reading.
  - If the device sends only one shelf signal, the tracked compartments share it (`occupancySource`).
- **Alerts:**
  - With per-compartment data, there is one "shelf empty" alert per tracked empty compartment ("Main shelf B3 (Milk) is empty").
  - With one shelf sensor, there is one alert for the shelf, as long as any compartment is tracked. This avoids N duplicate alerts from one sensor.
  - Ignored compartments never alert. Door and temperature stay box-level.
- **Summary:** a shelf is empty if any tracked compartment is empty, filled if all are filled, and unknown otherwise. When nothing is tracked, the shelf shows no status.

**Consequences:**
- **Migration:** shelves saved with `monitorOccupancy: false` are read as "all compartments ignored" (in `parseStoredBox`). No data migration is needed.
- **Firmware:** per-compartment sensing needs the ESP32 to send `compartmentsFilled`, using the same row-column keys as the Shelf Builder.

## D-023: Overview statistics, alerts and events computed from readings
**Date:** 2026-11-25 · **Status:** Accepted

**Context:** The ESP32 only writes readings. Nothing writes alert or event records, and with no backend job running on a schedule, nothing could.

**Decision:**
- **Overview statistics and active alerts:** `summarizeFleet` computes them from each box's latest reading, using the same `AlertEngine` as everywhere else.
- **Event history:** `deriveEvents` computes it in the browser from a box's reading history for the chosen range. Events are door opened/closed, temperature leaving or returning to range, tracked compartments emptying or refilling (one shelf event with a single sensor), and data gaps.
- **Gap detection:** a gap counts only if it is longer than both 2 minutes and 3× the history's median spacing. A fixed limit produced a false "no data" event between every reading of a downsampled 24-hour history, or of a device that reports every few minutes.
- **Timestamps:** events use the sensor's own timestamps, so readings uploaded late appear at the time they were taken.

**Consequences:**
- There's no event storage, and no offline/online notification while nobody has the dashboard open. Pushing notifications would need a scheduled server job, which is out of scope for now.
- Long ranges are only as detailed as the readings the query returns.
- Firmware fields the dashboard doesn't have yet aren't shown: firmware version and the count of readings waiting to sync. They will be added when the ESP32 data format is known (D-005).

## D-024: User preferences: temperature unit and alert categories
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- **Where they live:** `UserPreferences` holds the temperature unit (°C/°F) and which alert categories to show (temperature, door, shelf, connectivity). They're stored per user at `users/{uid}/preferences`, or in localStorage in demo mode.
- **Loading:** one `PreferencesProvider` loads them once for the whole app. When each component loaded its own copy, a dialog opened right after page load briefly saw the °C default and filled °C values into a field labelled °F, so saving would have stored the wrong range.
- **Unit:**
  - Temperatures are always stored in °C, and the unit is applied only for display and entry.
  - Alert and event messages are built in the user's unit.
  - The box settings form converts on save.
  - The form waits until the preferences have loaded.
  - Temperature fields step by 0.1, because React Aria snaps values to the step and 0.5 turned 35.6°F into 35.5°F.
- **Alert categories:** hidden ones are filtered when displayed (`visibleAlerts`, `visibleEvents`). They are left out of lists and counts but still evaluated.
- **Theme** stays per browser, using Board UI's ThemeToggle and localStorage.

## D-025: Phone navigation and error pages
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- **Phone menu:** below `lg` the sidebar is hidden, and a top bar with a menu button opens the same sidebar in Board UI's Drawer.
- **Error page:** `(dashboard)/error.tsx` shows a "Try again" message inside the app frame, using Next 16's `retry()`.
- **Not-found page:** `app/not-found.tsx` handles unknown addresses.

## D-026: Device provisioning, security headers and dependency override
**Date:** 2026-11-25 · **Status:** Accepted

**Decision:**
- **Provisioning script:** `scripts/provision-device.mjs` (`npm run provision`) issues a box's pairing code.
  - Secrets use an alphabet without 0/O/1/I, so they're easy to read off a label.
  - It stores only the SHA-256 hash at `deviceClaims/{deviceId}`, optionally with the ESP32's Firebase Auth UID (`deviceUid`), which the rules use for device writes.
  - It's a dry run unless `--write` is given.
  - A unit test checks that its codes and hashes match what the app parses and verifies.
- **Security headers on every response:** `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a restrictive Permissions-Policy. The `X-Powered-By` header is removed.
  - There's no full Content-Security-Policy yet, because a wrong policy would silently block Firebase's connections. Add one after the first real deployment.
- **Dependency override:** `npm audit` flagged 4 high-severity issues in `@grpc/grpc-js`, which Firebase's Firestore modules pull in. The app doesn't use them, and npm's suggested fix was a downgrade to firebase 9. Instead, an npm override pins `@grpc/grpc-js` to ^1.13.6 (patched). The audit now reports 0 issues.
- **Deployment docs:** `docs/DEPLOYMENT.md` (Firebase → local → provisioning → Vercel, with a check after each step) and `docs/ESP32-DATA-CONTRACT.md` (what the firmware must write).

**Consequences:** the Firebase steps are documented and the code is written for them, but they could not be run during development because no Firebase project exists yet. The guide lists a check for every step.

## D-027: ESP32 firmware in `firmware/`, PlatformIO + Arduino, one library per module
**Date:** 2026-12-06 · **Status:** Accepted · **Refines:** D-003 (the firmware is still its own concern; it now lives in this repo)

**Context:** The firmware was a separate project. The team wants it next to the dashboard, split into modules with a main file for the actual program.

**Decision:**
- **Location and tooling:** `firmware/` at the repo root, built with PlatformIO and the Arduino framework (what `docs/ESP32-INTEGRATION.md` already assumes). Not ESP-IDF, to keep the Firebase REST code and LittleFS buffer simple.
- **Modules:** each module is a PlatformIO library, `lib/<Module>/<Module>.h|cpp`: sensors (`TemperatureSensor`, `DoorSensor`, `ShelfSensors`), connectivity (`WifiManager`, `TimeSync`, `SecureClient`), Firebase (`FirebaseAuth`, `RtdbClient`), storage and sync (`ReadingBuffer`, `SyncService`), plus `Reading`, `DeviceId` and `Logger`.
- **Main file:** `src/main.cpp` only wires modules together and decides when to read and send. Hardware settings are in `include/config.h`. Credentials are in `include/secrets.h` (git-ignored).
- **No Firebase library:** plain HTTPS through `HTTPClient`, as in the integration guide, so there is one fewer dependency to track.
- **Testing:** modules without Arduino includes (`Reading`, `DeviceId`) are unit-tested on the host with `pio test -e native`. Hardware modules are checked by building.
- **Device ID from the MAC:** `DeviceId` uses the last two bytes in the usual order. The integration guide's "last 4 hex digits of `getEfuseMac()`" would pick the first two bytes of the MAC, which are the same on every chip of one batch.

**Consequences:**
- The sensor choices are assumptions until the real hardware is known: DS18B20, a reed switch and one IR obstacle sensor per compartment, with default pins in `config.h`. Swapping a sensor changes one module.
- TLS certificates are not verified until a root CA is set (`FRIDGE_ROOT_CA`). This is flagged in the firmware README and must be done before production.
- The firmware has not yet run against a real Firebase project (see D-005 and D-026).

## D-028: Local test mode: the dashboard reads the ESP32 directly
**Date:** 2026-12-07 · **Status:** Accepted · **Extends:** D-009 (mock data source)

**Context:** The board works (temperature probe tested), but there is no Firebase project yet (D-026, D-027). The team wants to see real readings in the dashboard now and add the database later.

**Decision:**
- **Firmware:** a read-only HTTP API on the board (`LocalApi`): `GET /api/reading` (latest) and `GET /api/readings` (the last 120 readings, in RAM). Same reading JSON as the database, CORS open, announced as `http://<device-id>.local`. The Firebase upload is switched off with `config::kCloudUploadEnabled`, not deleted.
- **Dashboard:** a third data source, `NEXT_PUBLIC_DATA_SOURCE=device` with `NEXT_PUBLIC_DEVICE_URL`. New adapters in `src/infrastructure/device/` implement the same ports and reuse `telemetry-mapper.ts`, so the rest of the app is unchanged. It polls every 2 s. Boxes and preferences are kept in the browser. No sign-in. (Revised by D-029: no demo mode, and the box is connected with its pairing code instead of being added automatically.)
- **Pull, not push:** the browser polls the board rather than the board posting to the dev server, so nothing has to listen on the developer's computer (no firewall rule, no server-side state).
- **Unwired sensors are "not connected" (`-1`)**, so a floating pin is never shown as a door state or a filled compartment.

**Consequences:**
- Development only: it needs the dashboard on `http://localhost` on the same network (a page served over HTTPS can't call `http://` on the LAN), history is limited to what the board holds in RAM, and the API has no authentication. `kLocalApiEnabled` must be off in production.
- Going to Firebase is a setting change on both sides; the reading format is the same.

## D-029: No demo data; several temperature probes per box; the board checks its own pairing code
**Date:** 2026-12-07 · **Status:** Accepted · **Supersedes:** D-009 (mock data source) · **Revises:** D-028

**Context:** The team wants only real data in the app. The box now has 5 DS18B20 probes at different spots. Connecting a box in device mode failed: without Firebase nothing issued a pairing code, so people typed only the box ID and the format check rejected it.

**Decision:**
- **No demo data.** The mock data source, generated readings and demo boxes are deleted. `device` is the default data source; `firebase` is the other. Unused BoardUI template parts with sample content (settings modal, team/user menus, stat cards) are removed too. The browser smoke test depended on the demo data and is removed; unit tests keep their own small fixtures.
- **Several probes, one box.** All probes share one one-wire bus (GPIO 21). The firmware orders them by serial number so probe numbers never change, and sends `temperatures: [..]` plus `temperature` = the warmest (so a single-sensor reader still works). The dashboard evaluates every probe: too warm if any probe is above the range, else too cold if any is below it (too warm wins; it spoils contents faster). The headline shows the probe behind the status.
- **Pairing in device mode.** The firmware holds the secret (`PAIRING_SECRET`, or generated once with the hardware RNG and kept in NVS), shows the full code on its display, and answers `GET /api/pair?secret=` with its ID or 403, locking for a minute after 5 wrong tries. The dashboard's `DevicePairing` asks the board and also checks the code's box ID matches the board's. For Firebase, `npm run provision -- --secret` registers the same secret, so the code on the display keeps working.

**Consequences:**
- A fresh checkout needs a board (or Firebase) to show anything; there is no offline demo.
- No browser test until one is rebuilt against a stand-in board.
- The secret travels in a URL on the local network in device mode. Acceptable for a development mode on a trusted network; Firebase mode checks it server-side as before.

## D-030: Firebase upload on by default; humidity, clock, LCD, LEDs and buzzer in the main firmware
**Date:** 2026-12-30 · **Status:** Accepted · **Revises:** D-027 (TLS), D-028 (upload switched off)

**Context:** `sandbox/` (a separate ESP-IDF test program, not used by the app) proved the path from the ESP32 through the Realtime Database to a web page. The team wants that in the main project, together with the rest of the hardware: a door switch, one HW-488 IR sensor for the shelf, a DHT22, a DS3231, a 16x2 I2C LCD, a buzzer and two LEDs.

**Decision:**
- **Upload:** the main firmware already had its own Firebase client, so the sandbox code is not copied. `kCloudUploadEnabled` is now `true`, and the local API is on only when it is `false`. Like the sandbox, an empty API key uploads without signing in, for a database in test mode only.
- **TLS:** certificates are verified by default against the root CA list in the ESP32 core. The device password and all readings travel over this connection.
- **Humidity:** new optional fields `humidity` and `airTemperature`. They are shown but raise no alerts: the DS18B20 probes stay the reference for the temperature range. With no probes configured, the DHT22's temperature is used as `temperature`.
- **Shelf:** one sensor (a 1 × 1 layout) is sent as `shelfFilled` for the whole shelf. Several sensors still send `compartmentsFilled`.
- **Clock:** the system clock starts from the DS3231 and is corrected by NTP, which also updates the DS3231. The RTC stores UTC.
- **Local alarm:** `AlarmPolicy` (host-tested) picks OK, warning or alarm. `StatusIndicator` shows it from a timer, so beeps keep their rhythm during uploads. An empty shelf doesn't trigger it, because that isn't urgent.
- **Displays:** the LCD and the OLED are both optional and found at boot.

**Consequences:**
- The alarm limits on the board (`kTempMinC`, `kTempMaxC`) are separate from the range set in the dashboard. The board never reads from the database, so both must be changed by hand.
- The HW-488's receiver can fade out a constant beam, so a box that stays put may read as empty. The firmware can pulse the beam through the EN pin (`kShelfEnablePin`). This is off by default, because driving EN with the module's jumper still fitted would short the supply.
- Compiled and unit-tested, but not yet run on the hardware or against a real Firebase project.
