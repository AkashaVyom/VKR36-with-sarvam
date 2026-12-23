"""Trusted tenant registry resolution and protected credential lookup."""

import os
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import TenantResolutionError
from app.core.secret_store import decrypt_secret, read_local_secret
from app.core.security import validate_safe_db_identifier
from app.models.master.models import Tenant, TenantDatabase, TenantSecret


@dataclass(frozen=True)
class TenantDbConfig:
    tenant_id: str
    tenant_code: str
    db_name: str
    db_host: str
    port: int
    db_username: str
    credential_ref: str
    encrypted_password: str | None = field(default=None, repr=False)

    def build_dsn(self, password: str) -> str:
        ssl_q = "?ssl=require" if self.db_host not in ("127.0.0.1", "localhost") else ""
        return f"postgresql+asyncpg://{self.db_username}:{password}@{self.db_host}:{self.port}/{self.db_name}{ssl_q}"


def resolve_secret_reference(credential_ref: str, encrypted: str | None = None) -> str:
    """
    Resolve protected credential reference: environment, then encrypted master record, then local file.
    Master DB never stores plaintext passwords.
    """
    env_key = credential_ref.strip()
    secret = os.environ.get(env_key) or decrypt_secret(encrypted) or read_local_secret(env_key)
    if not secret:
        raise TenantResolutionError("Tenant database credential reference is not configured.")
    return secret


async def resolve_active_tenant_db(session: AsyncSession, tenant_code: str) -> TenantDbConfig:
    """Resolve an active tenant database strictly from the trusted master registry."""
    if not tenant_code or not tenant_code.strip():
        raise TenantResolutionError("Tenant identifier is required.")

    stmt = (
        select(Tenant, TenantDatabase, TenantSecret.ciphertext)
        .join(TenantDatabase, TenantDatabase.tenant_id == Tenant.id)
        .outerjoin(TenantSecret, TenantSecret.credential_ref == TenantDatabase.credential_ref)
        .where(Tenant.tenant_code == tenant_code.strip().lower())
    )
    row = (await session.execute(stmt)).first()
    if row is None:
        raise TenantResolutionError("Unknown tenant identifier.")

    tenant, db_meta, encrypted = row
    if tenant.status != "active" or not db_meta.is_active:
        raise TenantResolutionError("Tenant workspace is not active.")

    safe_db = validate_safe_db_identifier(db_meta.db_name)
    return TenantDbConfig(
        tenant_id=str(tenant.id),
        tenant_code=tenant.tenant_code,
        db_name=safe_db,
        db_host=db_meta.db_host,
        port=db_meta.port,
        db_username=db_meta.db_username,
        credential_ref=db_meta.credential_ref,
        encrypted_password=encrypted,
    )
