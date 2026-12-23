"""Bounded async tenant SQLAlchemy engine cache & session manager."""

import asyncio
import logging
import time
from collections import OrderedDict
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.exceptions import InfrastructureUnavailableError, TenantResolutionError
from app.database.registry import TenantDbConfig, resolve_secret_reference

logger = logging.getLogger("vkr36.database.tenant_manager")


@dataclass
class _CachedTenantEngine:
    tenant_code: str
    db_name: str
    engine: AsyncEngine
    session_factory: async_sessionmaker[AsyncSession]
    last_used_at: float


class TenantConnectionManager:
    """
    Manages isolated per-tenant async engines with bounded LRU eviction
    and idle TTL disposal for i3 / 8 GB RAM hardware constraints.
    """

    def __init__(self, max_engines: int | None = None, idle_ttl_seconds: int | None = None) -> None:
        settings = get_settings()
        self._max_engines = max_engines or settings.TENANT_ENGINE_CACHE_MAX
        self._idle_ttl = idle_ttl_seconds or settings.TENANT_ENGINE_IDLE_TTL_SECONDS
        self._cache: OrderedDict[str, _CachedTenantEngine] = OrderedDict()
        self._lock = asyncio.Lock()

    async def get_session_factory(self, config: TenantDbConfig) -> async_sessionmaker[AsyncSession]:
        if not config.tenant_code or not config.db_name:
            raise TenantResolutionError("Invalid tenant database configuration.")

        async with self._lock:
            await self._evict_expired_locked()
            cached = self._cache.get(config.tenant_code)
            if cached is not None:
                if cached.db_name != config.db_name:
                    raise TenantResolutionError("Tenant database identity mismatch.")
                cached.last_used_at = time.monotonic()
                self._cache.move_to_end(config.tenant_code)
                return cached.session_factory

            if len(self._cache) >= self._max_engines:
                _, evicted = self._cache.popitem(last=False)
                await evicted.engine.dispose()
                logger.info("Evicted LRU tenant engine for %s", evicted.tenant_code)

            password = resolve_secret_reference(config.credential_ref, config.encrypted_password)
            settings = get_settings()
            try:
                engine = create_async_engine(
                    config.build_dsn(password),
                    pool_size=settings.DATABASE_POOL_SIZE,
                    max_overflow=settings.DATABASE_MAX_OVERFLOW,
                    pool_timeout=settings.DATABASE_POOL_TIMEOUT,
                    pool_pre_ping=True,
                    connect_args={"statement_cache_size": 0},
                )
            except Exception as exc:
                raise InfrastructureUnavailableError("Unable to initialize tenant engine.") from exc

            factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
            self._cache[config.tenant_code] = _CachedTenantEngine(
                tenant_code=config.tenant_code,
                db_name=config.db_name,
                engine=engine,
                session_factory=factory,
                last_used_at=time.monotonic(),
            )
            return factory

    async def _evict_expired_locked(self) -> None:
        now = time.monotonic()
        expired_keys = [key for key, entry in self._cache.items() if (now - entry.last_used_at) > self._idle_ttl]
        for key in expired_keys:
            entry = self._cache.pop(key)
            await entry.engine.dispose()
            logger.info("Disposed idle tenant engine for %s", entry.tenant_code)

    async def dispose_tenant(self, tenant_code: str) -> None:
        async with self._lock:
            entry = self._cache.pop(tenant_code, None)
            if entry is not None:
                await entry.engine.dispose()

    async def dispose_all(self) -> None:
        async with self._lock:
            while self._cache:
                _, entry = self._cache.popitem()
                await entry.engine.dispose()

    @property
    def cached_tenant_codes(self) -> list[str]:
        return list(self._cache.keys())


tenant_connection_manager = TenantConnectionManager()
