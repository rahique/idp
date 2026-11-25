# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
