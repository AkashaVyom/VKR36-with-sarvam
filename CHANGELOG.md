# Changelog

All notable changes to VKR36 will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to phase-wise milestones tracked in `docs/development/DEVELOPMENT_TRACKER.md`.

## [Unreleased]

### Changed - AkashaVyom Labs design (2026-12-24)
- New look for every screen: navy header and side menu, planet home page, light and dark pages, new V logo.
- Plain words instead of technical ones. The home page is in Telugu, Hindi and English, and lists only what works today.
- Parts that are not built yet (analytics, quotations, dispatch, dealer portal, notifications) say so, and are no longer in the menu.
- Fonts are kept in the project, so a build no longer depends on Google's font server.

### Fixed - 2026-12-24
- Platform admin: the list of businesses and the database page failed as soon as one business existed.
- "Add business" opened the last finished business instead of starting a new one.
- The business form asked for the city only after the last step, with a technical error. Each step now checks its own fields.
- Team, Settings, Profile and other pages showed the sample shop's name instead of the real one.
- The search box in the top bar did nothing. It now finds products.
- Platform admin had no menu on phones, and the dealer portal hid two of its pages there.
- The AI activity page was missing from Git, because `.gitignore` skipped its `logs` folder.
- A dark page flashed white while loading. Error messages on several pages had no colour.
- Pop-ups taller than the screen can be scrolled. A page that crashes now shows a message and a reload button.

### Added - Phase 05 mini ERP (2026-12-23)
- Products, batches, stock history, alerts, suppliers, purchases, customers, sales and Excel import.
- Phone scanner linked by QR code, and printable QR labels.
- Permissions for customers, suppliers and purchases.

### Added - Phase 07 (2026-12-23)
- Google Gemini for chat and voice, with Sarvam as a second choice.
- Payments by cash, UPI, card, bank transfer and cheque, discounts, customer dues, daily collection and printed bills.
- Public customer page for product availability, with the AI agent and order requests.
- Fixed: an invalid amount or quantity caused a server error instead of a message. Pop-ups now close with Escape.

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

