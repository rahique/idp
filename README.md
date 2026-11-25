# IDP Fridge: IoT box monitoring dashboard

A web dashboard for ESP32-monitored boxes (fridges, storage containers). Each box shows:
- temperature
- door open/closed
- shelf empty/filled
- too-cold/too-warm warnings

The data is live and viewable from anywhere.

**Boxes and shelves:**
- A **box** is a fridge with an ESP32, connected to your account with the code on its label. Door and temperature alerts apply to the box.
- A **shelf** is a space inside the box for items. You describe what it holds and how many items fit.
- The Shelf Builder lays the shelf out as a grid of compartments: you set the rows and columns, drag the lines to resize, and name each compartment.
- Each compartment's empty/filled signal can be tracked or ignored, and you can change this at any time. Ignored compartments show no status and raise no alerts.

The ESP32 firmware is a **separate project**. It writes to the Firebase Realtime Database, and this app reads from it.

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
cp .env.example .env.local   # optional: defaults to demo data
npm run dev                  # http://localhost:3000
```

With no configuration the app runs in **demo mode**, with generated data and a banner saying so. To use real data:
1. Fill in the Firebase values in `.env.local`.
2. Set `NEXT_PUBLIC_DATA_SOURCE=firebase`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run e2e` | Browser smoke test (needs `npm run build && npx next start -p 3200` running) |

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
    mock/                   Generated demo data (development only)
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
```

## Firebase setup (when ready)

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com). The free Spark plan is enough.
2. Turn on **Authentication → Email/Password** and create your user.
3. Turn on **Realtime Database**.
4. Paste `database.rules.json` into **Rules**. Agree the device auth model with the ESP32 project first, because these rules block unauthenticated device writes.
5. **Project settings → Your apps → Web**: copy the config into `.env.local`.
6. For pairing: **Service accounts → Generate new private key**. Base64-encode the file into `FIREBASE_SERVICE_ACCOUNT_BASE64`. Never commit it.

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
- [ ] **Phase 7b: Deployment.** Device provisioning script, security headers, deployment guide

## Contributing

- Branch from `main` as `feat/<topic>` or `fix/<topic>`.
- Use [Conventional Commits](https://www.conventionalcommits.org): `feat(boxes): add pairing form`.
- Before merging, `npm test`, `npm run lint` and `npm run build` must pass.
- Releases bump `package.json` (semver), update `CHANGELOG.md`, and get a `vX.Y.Z` tag.
