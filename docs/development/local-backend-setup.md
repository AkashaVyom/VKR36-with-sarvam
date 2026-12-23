# VKR36 — Local Backend Setup (i3 / 8 GB RAM Optimized)

## Option A: Native Python 3.12 + PostgreSQL 16 (Recommended for 8 GB RAM)
1. Install PostgreSQL 16 locally (listening on `127.0.0.1:5432` only).
2. Create `vkr36_master` database and local dev role.
3. Configure `backend/.env` from `backend/.env.example`.
4. Setup Python virtual environment:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -e ".[dev]"
   .\.venv\Scripts\python.exe -m alembic -c alembic-master.ini upgrade head
   .\.venv\Scripts\python.exe scripts\seed_master.py
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

## Option B: Docker Compose
```powershell
docker compose up -d postgres
# Optional containerized backend:
docker compose --profile backend up -d --build
```

