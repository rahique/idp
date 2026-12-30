# IDP Fridge: IoT box monitoring dashboard

A web dashboard for ESP32-monitored boxes (fridges, storage containers). Each box shows:
- temperature and humidity
- door open/closed
- shelf empty/filled
- too-cold/too-warm warnings

The data is live and viewable from anywhere.

**Boxes and shelves:**
- A **box** is a fridge with an ESP32, connected to your account with the code on its label. Door and temperature alerts apply to the box.
- A **shelf** is a space inside the box for items. You describe what it holds and how many items fit.
- The Shelf Builder lays the shelf out as a grid of compartments: you set the rows and columns, drag the lines to resize, and name each compartment.
- Each compartment's empty/filled signal can be tracked or ignored, and you can change this at any time. Ignored compartments show no status and raise no alerts.

The ESP32 firmware lives in [`firmware/`](./firmware/README.md), a separate PlatformIO project. It writes to the Firebase Realtime Database, and this app reads from it.

## Stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| UI | [Board UI](https://www.boardui.com) components (Tailwind CSS v4, React Aria), Remix Icons, Recharts |
| Data | Firebase Realtime Database + Firebase Auth |
| Validation | Zod |
| Tests | Vitest |
| Hosting | Vercel |

Every architectural choice is recorded in [`decision.md`](./decision.md).

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev                  # http://localhost:3000
```

There is no demo data. The dashboard shows real readings from one of two sources:
- **`firebase`**: the Realtime Database the ESP32 uploads to, which is what the firmware does by default. Fill in the Firebase values in `.env.local`; [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) lists where to find them.
- **`device`** (used when `NEXT_PUBLIC_DATA_SOURCE` is not set): one ESP32 read directly over the local network, without Firebase. Set `kCloudUploadEnabled = false` in the firmware and `NEXT_PUBLIC_DEVICE_URL=http://<board-ip>` (the IP is on the board's display). Connect the box with the pairing code on its display. See [firmware/README.md](./firmware/README.md#testing-without-firebase).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run provision` | Issue a box's pairing code; `--write` registers it in Firebase (see the deployment guide) |

## Project structure

```
src/
  app/                      Routes only: thin pages that render feature components
    (auth)/login/           Sign-in
    (dashboard)/            Overview, shelves (Shelf Builder), boxes/[boxId], devices, alerts, settings
    api/                    Route Handlers: /api/health, /api/boxes/pair, /api/boxes/[boxId]
  core/                     Domain layer: pure TypeScript, no framework imports
    domain/                 Box, telemetry, alert, status and pairing types
    ports/                  Interfaces the app depends on (repositories, registry, hasher)
    services/               Business rules: temperature/connection status, units, pairing
    alerts/                 AlertEngine + one class per alert rule
  infrastructure/           Adapters implementing the ports
    rtdb/                   Realtime Database: paths, payload mapper, repositories
    device/                 ESP32 on the local network: HTTP client, telemetry, pairing
    browser/                localStorage boxes and preferences (device mode)
    crypto/                 Secret hashing
  providers/                Client composition root + React context providers
  server/                   Server composition root, auth check, HTTP error mapping
  features/                 Feature modules: components, hooks and schemas per feature
    auth/  boxes/  shelves/  monitoring/  dashboard/  devices/  alerts/  settings/
  components/
    base/ application/ foundations/   Board UI source (vendored)
    layout/ boards/ charts/           App-wide presentational components
  config/                   Env parsing, navigation
  hooks/                    Generic React hooks
  lib/firebase/             Firebase client + Admin SDK initialization
  styles/                   Board UI theme + typography tokens
database.rules.json         Realtime Database security rules (paste into the Firebase console)
firmware/                   ESP32 firmware (PlatformIO): lib/<Module>/ per module, src/main.cpp
```

## Going live

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers setting up the Firebase project, registering boxes and deploying to Vercel.
- [docs/ESP32-INTEGRATION.md](docs/ESP32-INTEGRATION.md) is the step-by-step guide to the ESP32 firmware and Firebase: account, pairing code, sign-in, what to send and when, offline buffering, tests and troubleshooting.
- [docs/ESP32-DATA-CONTRACT.md](docs/ESP32-DATA-CONTRACT.md) is the field-by-field reference for what the ESP32 firmware must write.

## Roadmap

- [x] **Phase 1: Foundation.** Project setup, Board UI, domain layer, RTDB and mock adapters, app shell, overview and box detail pages, tests
- [x] **Phase 2: Shelf Builder.** Connect boxes by code with their shelf, edit shelves (contents, capacity, notes, ignore empty/filled signal), box settings and removal, rate-limited pairing
- [x] **Phase 2.1: Shelf grid.** Rows × columns, drag-to-resize lines, compartment names
- [x] **Phase 2.2: Compartment tracking.** Ignore or track empty/filled per compartment
- [x] **Phase 3: Dashboard.** Overview statistics and active alerts
- [ ] **Phase 4: Real data.** Connect to Firebase and confirm the ESP32 data format (decision D-005)
- [x] **Phase 5: Devices.** Device list, connection status, unpairing (provisioning script: Phase 7)
- [x] **Phase 6: Alerts.** Active alerts, event history table with ranges and box filter
- [x] **Phase 7a: Settings and polish.** °C/°F, alert categories, theme, phone navigation, error pages
- [x] **Phase 7b: Deployment.** Device provisioning script, security headers, deployment guide

## Contributing

- Branch from `main` as `feat/<topic>` or `fix/<topic>`.
- Use [Conventional Commits](https://www.conventionalcommits.org): `feat(boxes): add pairing form`.
- Before merging, `npm test`, `npm run lint` and `npm run build` must pass.
- Releases bump `package.json` (semver), update `CHANGELOG.md`, and get a `vX.Y.Z` tag.
