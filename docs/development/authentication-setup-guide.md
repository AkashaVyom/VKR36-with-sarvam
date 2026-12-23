# VKR36 — Authentication Setup Guide

1. Generate a strong random `AUTH_JWT_SECRET` (>= 32 chars) in `backend/.env`.
2. Apply migrations & seed RBAC permissions:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m alembic -c alembic-master.ini upgrade head
   .\.venv\Scripts\python.exe scripts\seed_master.py
   ```
3. Bootstrap a Platform Super Admin (interactive password prompt, never in CLI args):
   ```powershell
   .\.venv\Scripts\python.exe scripts\bootstrap_admin.py --email admin@akashavyom.in --name "Platform Admin"
   ```
4. **Resend Live Email:** Set `EMAIL_ENABLED=true`, `RESEND_API_KEY`, and verified `EMAIL_FROM` in `backend/.env`. When `EMAIL_ENABLED=false`, live email delivery is disabled and marked unverified.

