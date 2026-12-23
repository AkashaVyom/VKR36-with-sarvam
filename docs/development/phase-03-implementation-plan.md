# VKR36 — Phase 03 Implementation Plan

**Phase:** Phase 03 — Authentication, Authorization and RBAC  
**Organization:** AkashaVyom Labs  
**Stack:** FastAPI, SQLAlchemy 2.0 (`asyncpg`), Alembic, Argon2id (`argon2-cffi`), PyJWT (`pyjwt[crypto]`), Resend HTTP API (`httpx`), Next.js App Router (same-origin `/api/v1` proxy + `AuthProvider`)

---

## Milestones

- **03-A:** Repository inspection & Phase 03 implementation plan
- **03-B:** Extend `users` table & add auth tables in `vkr36_master` (`0002_master_auth_rbac` Alembic migration)
- **03-C:** Argon2id password hashing, 12–128 char policy, weak password denylist, rehashing
- **03-D:** Email verification (`POST /auth/verify-email`, `POST /auth/resend-verification`) + Resend provider + EN/TE/HI templates
- **03-E:** Short-lived JWT access tokens (`15 min`, HS256/configurable, `sub/iss/aud/iat/exp/jti/sid/token_type`) + opaque refresh token rotation with family reuse detection
- **03-F:** DB-backed `auth_sessions`, HttpOnly/SameSite cookies, double-submit CSRF protection, origin validation
- **03-G:** Login, logout, logout-all, `/auth/me`, PostgreSQL-backed rate limiting (`login_attempts`)
- **03-H:** Forgot password, reset password (30-min single-use hashed token, revokes all sessions), change password
- **03-I:** Full RBAC permission catalogue, role-to-permission mappings, FastAPI `require_permission` & ownership dependencies
- **03-J:** Tenant membership validation (`/auth/workspaces`, `/auth/select-workspace`, `/auth/workspace-context`) + immutable `TrustedTenantContext`
- **03-K:** Minimal protected platform & tenant demonstration endpoints + platform admin bootstrap CLI (`scripts/bootstrap_admin.py`)
- **03-L:** Next.js same-origin API rewrite (`/api/v1/*`), `AuthProvider`, protected route guards, and wiring of Login, Register, Verify Email, Forgot/Reset Password, Workspaces, and Profile
- **03-M:** Ruff, Pytest (unit + live PostgreSQL auth/RBAC/isolation tests), Playwright auth E2E tests, TypeScript, ESLint, production build, security audit
- **03-N:** Complete Phase 03 architecture, database, API, security, testing, and completion documentation

