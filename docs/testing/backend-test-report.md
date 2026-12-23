# VKR36 — Backend Test Report (Phase 02)

**Date:** 2026-12-13  
**Python:** 3.12.10 (`backend/.venv`)  
**PostgreSQL:** PostgreSQL 18.7 (Neon Free Tier, INR 0)  
**Async Driver:** `asyncpg 0.30+` (used because `psycopg_binary` native DLL was blocked by Windows Application Control)  
**Linter:** Ruff `0.9.10`  
**Test Runner:** Pytest `8.3.5`

---

## 1. Ruff Lint Check
- **Command:** `.\.venv\Scripts\python.exe -m ruff check .`
- **Exit Code:** `0`
- **Result:** `All checks passed!`

## 2. Pytest Execution Summary
- **Command:** `.\.venv\Scripts\python.exe -m pytest -v` (with live Neon test DSNs)
- **Exit Code:** `0`
- **Results:** **15 passed, 0 failed, 0 skipped, 1 warning** (`60.25s`)
  - `tests/unit/test_core_foundation.py`: **7/7 passed**
  - `tests/integration/test_api_foundation.py`: **6/6 passed**
  - `tests/database/test_postgres_migrations_and_provisioning.py`: **1/1 passed** (`alembic upgrade head` -> `downgrade base` -> `upgrade head` on live PostgreSQL)
  - `tests/security/test_tenant_isolation.py`: **1/1 passed** (Tenant A rejected with `InsufficientPrivilegeError` when attempting to connect to Tenant B or Master DB)
