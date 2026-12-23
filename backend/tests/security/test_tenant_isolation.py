"""Real PostgreSQL cross-tenant database isolation tests (never substituted with SQLite)."""

import os

import asyncpg
import pytest

TENANT_A_DSN = os.environ.get("TEST_TENANT_A_DSN")
TENANT_B_DSN = os.environ.get("TEST_TENANT_B_DSN")
MASTER_DSN = os.environ.get("TEST_MASTER_DATABASE_URL")


def _isolation_env_ready() -> bool:
    return bool(TENANT_A_DSN and TENANT_B_DSN and MASTER_DSN)


pytestmark = pytest.mark.skipif(
    not _isolation_env_ready(),
    reason=(
        "Real PostgreSQL tenant test DSNs unavailable "
        "(set TEST_TENANT_A_DSN, TEST_TENANT_B_DSN, TEST_MASTER_DATABASE_URL)."
    ),
)


def _norm(dsn: str) -> str:
    return (
        dsn.replace("postgresql+asyncpg://", "postgresql://")
        .replace("postgresql+psycopg://", "postgresql://")
        .replace("sslmode=require", "ssl=require")
    )


@pytest.mark.asyncio
async def test_tenant_a_cannot_connect_to_tenant_b_or_master() -> None:
    assert TENANT_A_DSN and TENANT_B_DSN and MASTER_DSN
    ssl_arg = "require" if "ssl=" in TENANT_A_DSN else None
    base_a = TENANT_A_DSN.split("?")[0]

    db_b = TENANT_B_DSN.rsplit("/", 1)[-1].split("?")[0]
    cross_b = _norm(base_a.rsplit("/", 1)[0] + f"/{db_b}")
    with pytest.raises(asyncpg.InsufficientPrivilegeError):
        await asyncpg.connect(cross_b, ssl=ssl_arg, timeout=15)

    master_db = MASTER_DSN.rsplit("/", 1)[-1].split("?")[0]
    cross_master = _norm(base_a.rsplit("/", 1)[0] + f"/{master_db}")
    with pytest.raises(asyncpg.InsufficientPrivilegeError):
        await asyncpg.connect(cross_master, ssl=ssl_arg, timeout=15)
