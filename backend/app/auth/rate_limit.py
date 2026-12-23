"""PostgreSQL-backed rate limiting using login_attempts."""

import hashlib
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import Vkr36Error
from app.models.master.models import LoginAttempt


class RateLimitExceededError(Vkr36Error):
    def __init__(self, retry_after_seconds: int = 60) -> None:
        super().__init__(
            f"Too many requests. Please retry after {retry_after_seconds} seconds.",
            code="RATE_LIMIT_EXCEEDED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )
        self.retry_after_seconds = retry_after_seconds


def _hash_identifier(identifier: str) -> str:
    return hashlib.sha256(identifier.strip().lower().encode("utf-8")).hexdigest()


async def enforce_rate_limit(
    session: AsyncSession,
    *,
    scope: str,
    identifier: str,
    ip_address: str | None,
    max_attempts: int,
    window_minutes: int,
) -> None:
    settings = get_settings()
    if not settings.AUTH_RATE_LIMIT_ENABLED:
        return

    since = datetime.now(UTC) - timedelta(minutes=window_minutes)
    ident_hash = _hash_identifier(f"{scope}:{identifier}")

    stmt = select(func.count(LoginAttempt.id)).where(
        LoginAttempt.scope == scope,
        LoginAttempt.identifier_hash == ident_hash,
        LoginAttempt.succeeded.is_(False),
        LoginAttempt.attempted_at >= since,
    )
    count = (await session.execute(stmt)).scalar_one()
    if count >= max_attempts:
        raise RateLimitExceededError(retry_after_seconds=window_minutes * 60)


async def record_attempt(
    session: AsyncSession,
    *,
    scope: str,
    identifier: str,
    ip_address: str | None,
    succeeded: bool,
) -> None:
    ident_hash = _hash_identifier(f"{scope}:{identifier}")
    session.add(
        LoginAttempt(
            scope=scope,
            identifier_hash=ident_hash,
            ip_address=ip_address,
            succeeded=succeeded,
        )
    )
    await session.flush()
