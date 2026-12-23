# VKR36 — Tenant Isolation Policy

- **Physical Isolation:** One PostgreSQL database per business tenant (`vkr36_tenant_*`), separate from `vkr36_master`.
- **Metadata Isolation:** `MasterBase` and `TenantBase` maintain separate SQLAlchemy `MetaData` and Alembic histories.
- **Fail-Closed Resolution:** Unknown, inactive, or mismatched tenant identifiers raise `TenantResolutionError`; never fall back to a default database.
- **No Trust in Arbitrary Client Headers:** `TenantConnectionManager` accepts a trusted internal `TenantDbConfig` resolved from `vkr36_master`. Authoritative JWT + membership verification is enforced in Phase 03/04.
- **Bounded Connection Pools:** LRU cache (`max_engines=16`, `idle_ttl=600s`, `pool_size=2`, `max_overflow=2`) prevents resource exhaustion on 8 GB RAM hardware.

