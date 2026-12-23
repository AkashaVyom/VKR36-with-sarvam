# VKR36 — Technical & Security Debt Register

| ID | Category | Finding | Severity | Status & Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **DEBT-01** | Email Delivery | `EMAIL_ENABLED=false`; live Resend API key & verified sender domain not yet configured | Medium | Isolated `TestEmailProvider` used in tests; live registration/invitation delivery marked external blocker |
| **DEBT-02** | Frontend NPM | `postcss <=8.5.22` (via `next@15.5.29`) — `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849` | High | Fix requires breaking major upgrade to `next@16.5.1`; deferred pending PM approval |
| **DEBT-03** | Frontend NPM | `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`) | High | Fix requires breaking major upgrade to `zod@4.6.7`; deferred pending PM approval |
| **DEBT-04** | Windows Host Driver | `psycopg_binary` native `pq` DLL blocked by Windows Application Control | Low | `asyncpg` is the active approved async PostgreSQL driver |
| **DEBT-05** | Brand Asset | Official VKR36 logo file missing from Stitch exports | Low | Placeholder SVG at `frontend/public/logos/vkr36-logo.svg` |

