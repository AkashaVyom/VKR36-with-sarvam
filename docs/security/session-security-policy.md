# VKR36 — Session Security Policy

- **Cookies:** `vkr36_access` (`HttpOnly`, `path=/api/v1`), `vkr36_refresh` (`HttpOnly`, `path=/api/v1/auth`), `vkr36_csrf` (`SameSite=lax`, `HttpOnly=false` for double-submit `X-CSRF-Token`). `AUTH_COOKIE_SECURE=true` in HTTPS production.
- **Revocation:** Logout, logout-all, session deletion, password reset, and refresh token reuse immediately revoke the DB session.

