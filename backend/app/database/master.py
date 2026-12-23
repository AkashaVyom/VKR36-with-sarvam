"""Async Master PostgreSQL engine, session factory, and health probe."""

import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings

logger = logging.getLogger("vkr36.database.master")

_master_engine: AsyncEngine | None = None
_master_session_factory: async_sessionmaker[AsyncSession] | None = None


def get_master_engine() -> AsyncEngine:
    global _master_engine
    if _master_engine is None:
        settings = get_settings()
        _master_engine = create_async_engine(
            settings.MASTER_DATABASE_URL,
            pool_size=settings.DATABASE_POOL_SIZE,
            max_overflow=settings.DATABASE_MAX_OVERFLOW,
            pool_timeout=settings.DATABASE_POOL_TIMEOUT,
            pool_pre_ping=True,
            connect_args={"statement_cache_size": 0},
        )
    return _master_engine


def get_master_session_factory() -> async_sessionmaker[AsyncSession]:
    global _master_session_factory
    if _master_session_factory is None:
        _master_session_factory = async_sessionmaker(
            bind=get_master_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _master_session_factory


async def check_master_db_connectivity() -> tuple[bool, str]:
    """Execute a lightweight SELECT 1 against vkr36_master."""
    try:
        engine = get_master_engine()
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True, "connected"
    except Exception as exc:
        logger.warning("Master database readiness check failed: %s", type(exc).__name__)
        return False, "unavailable"


async def dispose_master_engine() -> None:
    global _master_engine, _master_session_factory
    if _master_engine is not None:
        await _master_engine.dispose()
        _master_engine = None
        _master_session_factory = None
