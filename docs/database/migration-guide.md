# VKR36 — Alembic Migration Guide

Two independent Alembic environments manage `vkr36_master` and `vkr36_tenant_*`.

## Master Migrations (`alembic-master.ini`)
```bash
cd backend
python -m alembic -c alembic-master.ini upgrade head
python -m alembic -c alembic-master.ini downgrade -1
```

## Tenant Migrations (`alembic-tenant.ini`)
Tenant migrations require an explicit `-x dsn=...` argument:
```bash
cd backend
python -m alembic -c alembic-tenant.ini -x dsn="postgresql+psycopg://user:pass@127.0.0.1:5432/vkr36_tenant_agro_demo" upgrade head
```

## Rules
- Never run `Base.metadata.create_all()` in production.
- Never auto-migrate all tenants at application startup.

