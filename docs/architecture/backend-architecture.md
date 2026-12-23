# VKR36 — Backend Architecture (Phase 02)

**Pattern:** Modular Monolith (`backend/app/`)  
**Stack:** Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2.0 (async), Psycopg 3, Alembic, Pydantic V2, Pydantic Settings

---

## 1. Layering & Module Boundaries

- **`app/main.py`:** Application factory (`create_app`), lifespan management (disposes master & tenant engines cleanly), CORS, global exception handlers, and root endpoint.
- **`app/core/`:** Validated `Settings`, `IndustryCode`/`ProvisioningState`/`PlatformRoleCode` enums, structured JSON logging with secret redaction, domain exceptions (`Vkr36Error`), and SQL identifier allowlist validation (`validate_safe_db_identifier`).
- **`app/middleware/`:** `RequestContextMiddleware` assigning/propagating `X-Request-ID`, recording timing, and setting `request_id` contextvars.
- **`app/api/v1/`:** Versioned API router (`/api/v1`) exposing `/health`, `/health/live`, `/health/ready`, and `/system/version`.
- **`app/database/`:** Separate `MasterBase` and `TenantBase` metadata, async Master engine/session factory, trusted registry resolution, and bounded LRU `TenantConnectionManager`.
- **`app/models/`:** Strict separation between `models/master/` (`vkr36_master`) and `models/tenant/` (`vkr36_tenant_*`).
- **`app/services/provisioning.py`:** Recoverable internal tenant provisioning state machine.

