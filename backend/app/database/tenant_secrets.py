"""Load and save tenant database passwords."""

import os

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.secret_store import decrypt_secret, encrypt_secret, read_local_secret, write_local_secret
from app.models.master.models import TenantSecret


async def load_tenant_secret(session: AsyncSession, credential_ref: str) -> str | None:
    row = await session.get(TenantSecret, credential_ref)
    return (
        os.environ.get(credential_ref)
        or decrypt_secret(row.ciphertext if row else None)
        or read_local_secret(credential_ref)
    )


async def save_tenant_secret(session: AsyncSession, credential_ref: str, password: str) -> None:
    """Store encrypted in the master DB when a key is set, otherwise in the local development file."""
    ciphertext = encrypt_secret(password)
    if ciphertext is None:
        write_local_secret(credential_ref, password)
        return
    await session.merge(TenantSecret(credential_ref=credential_ref, ciphertext=ciphertext))
    await session.flush()
