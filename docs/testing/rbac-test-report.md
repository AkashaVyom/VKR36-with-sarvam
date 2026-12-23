# VKR36 — RBAC & Tenant Access Test Report (Phase 03)

**Date:** 2026-12-13  
**Status:** Passed (Live PostgreSQL 18.7 Verified)

---

## Verified Authorization Controls
1. `GET /api/v1/platform/overview` succeeds (`200`) for `PLATFORM_SUPER_ADMIN`.
2. `GET /api/v1/tenants/pg_t_a/products-preview` succeeds (`200`) when user has `business_owner` membership.
3. `GET /api/v1/tenants/pg_t_c/products-preview` fails closed (`404`) even when user holds `PLATFORM_SUPER_ADMIN` (platform admin cannot bypass tenant membership).
4. `GET /api/v1/tenants/unknown_xyz/products-preview` fails closed (`404`).
5. `POST /api/v1/auth/select-workspace` returns exact role-scoped permissions (`credit.approve` present in `pg_t_a` as `business_owner`, absent in `pg_t_b` as `employee`).
6. Phase 02 cross-DB isolation (`tests/security/test_tenant_isolation.py`) remains intact and passing.

