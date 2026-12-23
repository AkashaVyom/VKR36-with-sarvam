"""Database session dependencies for Master and trusted Tenant contexts."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection_manager import tenant_connection_manager
from app.database.master import get_master_session_factory
from app.database.registry import resolve_active_tenant_db


async def get_master_session() -> AsyncIterator[AsyncSession]:
    factory = get_master_session_factory()
    async with factory() as session:
        yield session


async def get_tenant_session(master_session: AsyncSession, trusted_tenant_code: str) -> AsyncIterator[AsyncSession]:
    """
    Open a session for a trusted internal tenant code.
    Note: Phase 03/04 will derive trusted_tenant_code exclusively from validated JWT/membership.
    """
    config = await resolve_active_tenant_db(master_session, trusted_tenant_code)
    factory = await tenant_connection_manager.get_session_factory(config)
    async with factory() as session:
        yield session
