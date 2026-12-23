"""Real PostgreSQL integration tests (never substituted with SQLite)."""

import asyncio
import os
import subprocess
import sys

import asyncpg
import pytest

TEST_PG_ADMIN_DSN = os.environ.get("TEST_PROVISIONING_DATABASE_URL")


def _pg_available() -> bool:
    if not TEST_PG_ADMIN_DSN:
        return False
    dsn = (
        TEST_PG_ADMIN_DSN.replace("postgresql+asyncpg://", "postgresql://")
        .replace("postgresql+psycopg://", "postgresql://")
        .replace("sslmode=require", "ssl=require")
    )

    async def _probe() -> bool:
        try:
            clean = dsn.split("?")[0]
            ssl_arg = "require" if "ssl=" in dsn else None
            conn = await asyncpg.connect(clean, ssl=ssl_arg, timeout=15)
            await conn.close()
            return True
        except Exception:
            return False

    return asyncio.run(_probe())


pytestmark = pytest.mark.skipif(
    not _pg_available(),
    reason="Real PostgreSQL server unavailable (set TEST_PROVISIONING_DATABASE_URL to execute).",
)


def test_alembic_master_upgrade_and_downgrade() -> None:
    master_dsn = os.environ["TEST_MASTER_DATABASE_URL"]
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "alembic-master.ini", "-x", f"dsn={master_dsn}", "upgrade", "head"],
        check=True,
    )
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "alembic-master.ini", "-x", f"dsn={master_dsn}", "downgrade", "base"],
        check=True,
    )
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "alembic-master.ini", "-x", f"dsn={master_dsn}", "upgrade", "head"],
        check=True,
    )
