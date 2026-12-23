# Changelog

All notable changes to VKR36 will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to phase-wise milestones tracked in `docs/development/DEVELOPMENT_TRACKER.md`.

## [Unreleased]

### Added - Phase 05 mini ERP (2026-12-23)
- Products, batches, stock history, alerts, suppliers, purchases, customers, sales and Excel import.
- Phone scanner linked by QR code, and printable QR labels.
- Permissions for customers, suppliers and purchases.

### Added - Phase 06 AI agent (2026-12-23)
- Stock, price and order-request agent in Telugu, Hindi and English, with Sarvam voice in the browser.
- Staff approval of order requests, conversation history, shop information and a daily Sarvam limit.

### Added - Deployment (2026-12-23)
- Website runs on Cloudflare Workers; backend blueprint for Render; tests and publishing through GitHub Actions.
- Tenant database passwords can be stored encrypted in the master database.
- Next.js updated from 15.5.29 to 15.5.31, which the Cloudflare adapter requires.

### Fixed
- Tenant database passwords were held only in memory and lost on restart.

### Added — Phase 00 (2026-12-13)
- Initialized repository engineering constitution in `AGENTS.md` and `.agents/rules/vkr36-engineering-rules.md`.
- Created modular monolith backend, frontend, migrations, infrastructure, docs, scripts, tests, and CI directory structure with `.gitkeep` placeholders.
- Added foundation files: `README.md`, `.gitignore`, `.env.example`, `docker-compose.yml` (placeholder skeleton), `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`.
- Added `docs/development/DEVELOPMENT_TRACKER.md` and `docs/development/PHASE_00_REPORT.md`.

