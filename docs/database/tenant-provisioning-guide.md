# VKR36 — Tenant Provisioning Guide

Provisioning uses `TenantProvisioningService` (`app/services/provisioning.py`) and `scripts/provision_tenant.py`.

## State Machine
`pending` → `provisioning` → `migrating` → `initializing` → `active` (or `failed` with recoverable retry).

## CLI Usage (Development)
```bash
cd backend
python scripts/seed_master.py
python scripts/provision_tenant.py --code agro_demo --name "Sri Lakshmi Agro" --industry AGRO
```

## Security Controls
- `CREATE DATABASE` / `CREATE ROLE` run in `autocommit=True` using privileged `PROVISIONING_DATABASE_URL`, separate from app credentials.
- `REVOKE ALL ON DATABASE ... FROM PUBLIC` is executed on every newly created tenant database.

