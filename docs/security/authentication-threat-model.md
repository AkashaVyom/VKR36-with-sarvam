# VKR36 — Authentication Threat Model

| Threat | Mitigation Implemented |
| :--- | :--- |
| **Credential Stuffing / Brute Force** | PostgreSQL-backed `login_attempts` rate limiting (HTTP `429`) + Argon2id |
| **Account Enumeration** | Generic responses on `/register`, `/resend-verification`, `/forgot-password`, and `/login` |
| **Refresh Token Theft / Replay** | SHA-256 hashed opaque tokens + `FOR UPDATE` rotation + family-wide revocation on reuse |
| **XSS Token Exfiltration** | `HttpOnly` cookies; zero tokens in `localStorage`/`sessionStorage` |
| **CSRF** | `SameSite=lax` + Origin check + double-submit `X-CSRF-Token` header |
| **Email Scanner Token Consumption** | `/verify-email` accepts `POST` only (never `GET`) |
| **Cross-Tenant Privilege Escalation** | Server-side `tenant_memberships` lookup + separate `MasterBase`/`TenantBase` + DB-per-tenant |

