"""FastAPI authentication dependencies (cookie or Bearer JWT + live session validation)."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.cookies import ACCESS_COOKIE_NAME, verify_csrf_if_cookie_auth
from app.auth.tokens import AuthenticationError, decode_access_token
from app.core.constants import AccountStatus
from app.database.session import get_master_session
from app.models.master.models import AuthSession, PlatformRole, User, UserPlatformRole


@dataclass(frozen=True)
class AuthenticatedPrincipal:
    user: User
    session: AuthSession
    platform_roles: tuple[str, ...]


def _extract_bearer_or_cookie_token(request: Request) -> str:
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    raise AuthenticationError("Missing authentication credentials")


async def get_current_principal(
    request: Request,
    master_session: AsyncSession = Depends(get_master_session),
) -> AuthenticatedPrincipal:
    verify_csrf_if_cookie_auth(request)
    raw_token = _extract_bearer_or_cookie_token(request)
    payload = decode_access_token(raw_token)

    try:
        user_id = uuid.UUID(payload["sub"])
        session_id = uuid.UUID(payload["sid"])
    except (KeyError, ValueError) as exc:
        raise AuthenticationError("Malformed token claims") from exc

    now = datetime.now(UTC)
    auth_session = (
        await master_session.execute(select(AuthSession).where(AuthSession.id == session_id))
    ).scalar_one_or_none()
    if (
        auth_session is None
        or auth_session.user_id != user_id
        or auth_session.revoked_at is not None
        or auth_session.expires_at <= now
    ):
        raise AuthenticationError("Session is expired or revoked")

    user = (await master_session.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if user is None or user.status != AccountStatus.ACTIVE.value or not user.is_active:
        raise AuthenticationError("User account is not active")

    role_rows = (
        await master_session.execute(
            select(PlatformRole.code)
            .join(UserPlatformRole, UserPlatformRole.platform_role_id == PlatformRole.id)
            .where(UserPlatformRole.user_id == user.id)
        )
    ).all()
    return AuthenticatedPrincipal(
        user=user,
        session=auth_session,
        platform_roles=tuple(r[0] for r in role_rows),
    )
