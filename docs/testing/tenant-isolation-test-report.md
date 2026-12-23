# VKR36 — Tenant Isolation Test Report (Phase 02)

**Date:** 2026-12-13  
**Status:** Passed (Live PostgreSQL 18.7 Cross-DB Isolation Verified)

---

## 1. Verified Isolation Controls
- Separate `MasterBase` and `TenantBase` SQLAlchemy `MetaData` registries.
- Dedicated PostgreSQL database and dedicated restricted role per tenant (`REVOKE ALL ON DATABASE ... FROM PUBLIC`).
- Fail-closed resolution for unknown/inactive tenants and missing `credential_ref` secrets.
- Bounded LRU `TenantConnectionManager` rejects empty tenant config and enforces `db_name` identity match.

## 2. Live PostgreSQL Cross-DB Isolation Suite (`tests/security/test_tenant_isolation.py`)
- **Result:** **1/1 PASSED**
- Verified `vkr36_u_iso_a` receives `asyncpg.exceptions.InsufficientPrivilegeError` when attempting to connect to `vkr36_test_iso_b` or `vkr36_test_master`.
