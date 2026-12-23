#!/bin/sh
# Start command for Render's free plan: update the master database, then run the server.
set -e
alembic -c alembic-master.ini upgrade head
python -m scripts.seed_master
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
