# VKR36 — Neon PostgreSQL Capacity Assessment (Phase 04)

**Date:** 2026-12-13  
**Provider:** Neon Free Tier (`PostgreSQL 18.7`, `ep-spring-lake-b5tc5m8z.c-7.us-east-2.aws.neon.tech`)  
**Measured Expenditure:** **INR 0**

---

## 1. Measured Account State (Live Query)

- **Existing Databases (`9`):** `neondb` (`10.3 MB`), `postgres` (`8.1 MB`), `vkr36_master` (`8.8 MB`), `vkr36_tenant_agro_demo` (`8.0 MB`), `vkr36_tenant_aqua_demo` (`8.0 MB`), `vkr36_tenant_retail_demo` (`8.0 MB`), `vkr36_test_master` (`9.5 MB`), `vkr36_test_iso_a` (`7.7 MB`), `vkr36_test_iso_b` (`7.7 MB`). Total observed ≈ **76.1 MB**.
- **Existing Roles (`10`):** `neondb_owner` (`CREATEROLE`, `CREATEDB`), `5` restricted tenant roles (`vkr36_u_*`), plus Neon system roles.
- **Connection Limit:** `SHOW max_connections` = `901`. Application pool stays conservative (`DATABASE_POOL_SIZE=2`, `DATABASE_MAX_OVERFLOW=2`, `TENANT_ENGINE_CACHE_MAX=16`).
- **TLS:** Client connections enforce `ssl="require"` at Neon's TLS-terminating proxy.
- **Backup & Recovery:** No custom automated pg_dump/backup pipeline is implemented in Phase 04; relies on Neon's platform-level history within free-tier limits.

## 2. Configurable Provisioning Guardrail

Because free-tier storage and compute CU-hours are finite, VKR36 enforces `MAX_PROVISIONED_TENANTS` (default `10` in `Settings`) and `PROVISIONING_ENABLED`. When capacity is reached, new provisioning requests fail closed (`CAPACITY_EXHAUSTED`, HTTP `503`) while preserving the user's `onboarding_drafts` record.

