# VKR36 Backend (Phase 02 Foundation)

Modular monolith backend built with **FastAPI**, **SQLAlchemy 2.0 (async)**, **Psycopg 3**, **Alembic**, and **PostgreSQL** (Master DB + Database-per-Tenant isolation).

## Setup (Python 3.12+)
```bash
python -m venv .venv
.venv\Scripts\activate   # Windows PowerShell
pip install -e ".[dev]"
```

## Run Local Server
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Migrations
```bash
alembic -c alembic-master.ini upgrade head
alembic -c alembic-tenant.ini -x dsn="<TENANT_DSN>" upgrade head
```

## Quality Checks
```bash
ruff check .
pytest
```

