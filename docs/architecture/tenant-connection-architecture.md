# VKR36 — Tenant Connection Architecture

## Overview

VKR36 enforces **database-per-tenant isolation** using two completely separate SQLAlchemy `MetaData` registries (`MasterBase` and `TenantBase`) and a bounded async engine cache (`TenantConnectionManager`).

```mermaid
flowchart LR
  Req["Trusted Internal Tenant Context"] --> Reg["Master Registry (vkr36_master)"]
  Reg -->|Verify status=active & db_active| Sec["Secret Ref Lookup (Env / Vault)"]
  Sec --> Mgr["TenantConnectionManager (Bounded LRU Pool)"]
  Mgr -->|pool_size=2, max_overflow=2| T1["vkr36_tenant_agro_demo"]
  Mgr -->|pool_size=2, max_overflow=2| T2["vkr36_tenant_aqua_demo"]
```

## Safeguards
1. **Fail-Closed Resolution:** Unknown, inactive, or suspended tenants raise `TenantResolutionError` (HTTP 404/403) and never fall back to a default database.
2. **Hardware Optimization (i3 / 8 GB RAM):** `TENANT_ENGINE_CACHE_MAX=16`, `TENANT_ENGINE_IDLE_TTL_SECONDS=600`, `DATABASE_POOL_SIZE=2`, `DATABASE_MAX_OVERFLOW=2`.
3. **No Plaintext Passwords in Master DB:** `tenant_databases.credential_ref` stores a key reference only.

