# VKR36 — Foundation Endpoints (Phase 02)

| Method | Path | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Service banner & version | `200` |
| `GET` | `/api/v1/health/live` | Liveness probe (DB-independent) | `200` |
| `GET` | `/api/v1/health/ready` | Readiness probe (verifies `vkr36_master` `SELECT 1`) | `200`, `503` |
| `GET` | `/api/v1/health` | Combined health summary | `200`, `503` |
| `GET` | `/api/v1/system/version` | Non-sensitive app metadata & API prefix | `200` |
| `GET` | `/docs` | Swagger UI (disabled when `APP_ENV=production`) | `200` |
| `GET` | `/api/v1/openapi.json` | OpenAPI schema (disabled in production) | `200` |

