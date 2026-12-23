# VKR36 — Phase 02 Implementation Plan

**Phase:** Phase 02 — Backend and Database Foundation  
**Organization:** AkashaVyom Labs  
**Target Hardware:** Intel Core i3 Laptop, 8 GB RAM  
**Budget:** INR 0

---

## 1. Environment Audit Findings (Milestone 02-A)

- **Python:** `Python 3.12.10` available on host (`WindowsApps` alias requires running outside sandbox or via venv).
- **PostgreSQL:** Not installed on host (`psql` not found, no PostgreSQL Windows service).
- **Docker:** Not installed on host (`docker` not found).
- **Policy Decision:** Per Phase 02 rules (*"Do not install large system-level tools without project manager approval"* and *"Do not substitute SQLite for PostgreSQL isolation tests"*), Phase 02 will implement the full FastAPI, SQLAlchemy 2.0 + Psycopg 3 async, Master & Tenant Alembic migrations, Connection Manager, Provisioning CLI/Service, Unit/API tests, PostgreSQL integration/isolation test suites, Docker Compose + native setup docs, and safe frontend health connectivity. Live PostgreSQL execution will be gated until the Project Manager approves installing PostgreSQL or Docker.

---

## 2. Sequential Milestones

- **02-A:** Repository & environment audit + implementation plan
- **02-B:** FastAPI application factory, lifespan, Pydantic Settings (`config.py`), `pyproject.toml`
- **02-C:** Master PostgreSQL models (`10` tables), async session factory, `alembic-master.ini` + initial migration, industry/role seed script
- **02-D:** Tenant PostgreSQL models (`10` tables), separate `TenantBase` metadata, bounded async `TenantConnectionManager`
- **02-E:** Internal `TenantProvisioningService` state machine + CLI (`scripts/provision_tenant.py`) + `alembic-tenant.ini` + initial migration
- **02-F:** API response envelopes (`success`, `data`, `error`, `request_id`), custom exceptions, validation handler, OpenAPI
- **02-G:** Structured JSON logging with secret redaction, request timing/ID middleware, `/`, `/api/v1/health`, `/live`, `/ready`, `/system/version`
- **02-H:** `docker-compose.yml` (PostgreSQL + optional `backend` profile) + `backend/Dockerfile` + `docs/development/local-backend-setup.md`
- **02-I:** Safe frontend health/version integration (`src/lib/api/health.ts` + non-intrusive status indicator)
- **02-J:** Ruff, Pytest (unit + API integration + PG integration/isolation suite), frontend regression check
- **02-K:** Full Phase 02 architecture, database (with Mermaid ERDs), API, security, and completion documentation

