# VKR36 — Session Management Architecture

- **Storage:** `auth_sessions` and `refresh_tokens` tables in `vkr36_master`.
- **Same-Origin Cookies:** Next.js `rewrites()` proxies `/api/v1/*` to FastAPI so cookies (`vkr36_access`, `vkr36_refresh`, `vkr36_csrf`) operate same-origin with `HttpOnly`, `SameSite=lax`, and double-submit `X-CSRF-Token` validation.
- **Immediate Revocation:** Every authenticated endpoint validates `AuthSession.revoked_at is None` and `User.status == 'active'` against `vkr36_master`, so `POST /auth/logout`, `POST /auth/logout-all`, `DELETE /auth/sessions/{id}`, and password reset take effect immediately.

