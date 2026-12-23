"""Programmatic tenant Alembic migration manager and tracking (Phase 04)."""

import asyncio
import logging
import subprocess
import sys
import uuid
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlparse, urlunparse

import asyncpg
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import InfrastructureUnavailableError
from app.core.security import validate_safe_db_identifier
from app.models.master.models import PlatformAuditLog, Tenant, TenantDatabase, TenantMigrationRun

logger = logging.getLogger("vkr36.tenancy.migrations")

_BACKEND_DIR = Path(__file__).resolve().parents[2]


def build_privileged_tenant_dsn(db_name: str) -> str:
    """Build an asyncpg DSN for a specific tenant DB using provisioning credentials."""
    safe_db = validate_safe_db_identifier(db_name)
    settings = get_settings()
    parsed = urlparse(settings.PROVISIONING_DATABASE_URL)
    scheme = "postgresql+asyncpg"
    netloc = parsed.netloc.replace("-pooler.", ".")
    # Normalize sslmode=require -> ssl=require for asyncpg
    query = parsed.query.replace("sslmode=require", "ssl=require")
    if "channel_binding=" in query:
        parts = [p for p in query.split("&") if not p.startswith("channel_binding=")]
        query = "&".join(parts)
    return urlunparse((scheme, netloc, f"/{safe_db}", parsed.params, query, ""))


def _asyncpg_dsn(sqlalchemy_dsn: str) -> str:
    return (
        sqlalchemy_dsn.replace("postgresql+asyncpg://", "postgresql://")
        .replace("postgresql+psycopg://", "postgresql://")
        .replace("sslmode=require", "ssl=require")
    )


async def get_tenant_current_revision(dsn: str) -> str | None:
    """Read current Alembic revision directly from a tenant database."""
    conn = await asyncpg.connect(_asyncpg_dsn(dsn))
    try:
        exists = await conn.fetchval("SELECT to_regclass('public.alembic_version')")
        if exists is None:
            return None
        return await conn.fetchval("SELECT version_num FROM alembic_version LIMIT 1")
    finally:
        await conn.close()


def _run_alembic_sync(dsn: str, revision: str = "head") -> tuple[int, str]:
    cmd = [
        sys.executable,
        "-m",
        "alembic",
        "-c",
        "alembic-tenant.ini",
        "-x",
        f"dsn={dsn}",
        "upgrade",
        revision,
    ]
    proc = subprocess.run(
        cmd,
        cwd=str(_BACKEND_DIR),
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
    return proc.returncode, combined.strip()


async def run_tenant_alembic_upgrade(db_name: str, revision: str = "head") -> tuple[str | None, str]:
    """Apply tenant Alembic migrations to `db_name` without leaking DSN/credentials."""
    dsn = build_privileged_tenant_dsn(db_name)
    code, output = await asyncio.to_thread(_run_alembic_sync, dsn, revision)
    if code != 0:
        logger.error("Tenant migration failed for %s (exit %s)", db_name, code)
        raise InfrastructureUnavailableError(f"Tenant schema migration failed for {db_name}.")
    rev = await get_tenant_current_revision(dsn)
    return rev, output[-500:] if output else "Upgraded"


async def upgrade_tenant_and_record(
    master_session: AsyncSession,
    *,
    tenant: Tenant,
    db_meta: TenantDatabase,
    actor_user_id: uuid.UUID,
    target_revision: str = "head",
) -> TenantMigrationRun:
    """Upgrade a tenant DB and record a TenantMigrationRun + PlatformAuditLog."""
    dsn = build_privileged_tenant_dsn(db_meta.db_name)
    try:
        from_rev = await get_tenant_current_revision(dsn)
    except Exception:
        from_rev = db_meta.schema_version

    run = TenantMigrationRun(
        tenant_id=tenant.id,
        target_revision=target_revision,
        applied_revision=from_rev,
        status="running",
        started_by_user_id=actor_user_id,
    )
    master_session.add(run)
    await master_session.flush()

    try:
        to_rev, _ = await run_tenant_alembic_upgrade(db_meta.db_name, target_revision)
        run.applied_revision = to_rev or target_revision
        run.status = "completed"
        run.completed_at = datetime.now(UTC)
        db_meta.schema_version = run.applied_revision
        master_session.add(
            PlatformAuditLog(
                actor_user_id=actor_user_id,
                tenant_id=tenant.id,
                action="tenant_migration_completed",
                details={"from_revision": from_rev, "to_revision": run.applied_revision},
            )
        )
        await master_session.commit()
        return run
    except Exception as exc:
        run.status = "failed"
        run.error_message = str(exc)[:300]
        run.completed_at = datetime.now(UTC)
        master_session.add(
            PlatformAuditLog(
                actor_user_id=actor_user_id,
                tenant_id=tenant.id,
                action="tenant_migration_failed",
                details={"from_revision": from_rev, "target_revision": target_revision},
            )
        )
        await master_session.commit()
        raise
