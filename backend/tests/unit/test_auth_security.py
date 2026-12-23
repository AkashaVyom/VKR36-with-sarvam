"""Unit tests for Argon2id, JWT claims/validation, CSRF, email templates, and RBAC mappings."""

from datetime import UTC, datetime, timedelta

import jwt
import pytest
from starlette.requests import Request

from app.auth.cookies import CSRF_COOKIE_NAME, CSRF_HEADER_NAME, CsrfError, verify_csrf_if_cookie_auth
from app.auth.password import hash_password, verify_password
from app.auth.tokens import AuthenticationError, create_access_token, decode_access_token
from app.authorization.permissions import get_permissions_for_role
from app.core.config import get_settings
from app.core.constants import PlatformRoleCode
from app.core.exceptions import ValidationFailure
from app.notifications.email_service import EmailService, TestEmailProvider


def test_argon2id_hashing_and_policy() -> None:
    with pytest.raises(ValidationFailure):
        hash_password("short123")
    with pytest.raises(ValidationFailure):
        hash_password("password1234")
    with pytest.raises(ValidationFailure):
        hash_password("a" * 129)

    h = hash_password("Vkr36!StrongPassphrase#2026")
    assert h.startswith("$argon2id$")
    ok, _ = verify_password("Vkr36!StrongPassphrase#2026", h)
    assert ok is True
    bad, _ = verify_password("WrongPassphrase1234", h)
    assert bad is False


def test_jwt_claims_and_rejection_cases() -> None:
    settings = get_settings()
    tok = create_access_token(user_id="user-1", session_id="sess-1")
    claims = decode_access_token(tok)
    assert claims["sub"] == "user-1"
    assert claims["sid"] == "sess-1"
    assert claims["token_type"] == "access"

    # Expired token
    expired = jwt.encode(
        {
            "sub": "user-1",
            "sid": "sess-1",
            "iss": settings.AUTH_JWT_ISSUER,
            "aud": settings.AUTH_JWT_AUDIENCE,
            "iat": int((datetime.now(UTC) - timedelta(minutes=20)).timestamp()),
            "exp": int((datetime.now(UTC) - timedelta(minutes=5)).timestamp()),
            "jti": "j1",
            "token_type": "access",
        },
        settings.AUTH_JWT_SECRET,
        algorithm=settings.AUTH_JWT_ALGORITHM,
    )
    with pytest.raises(AuthenticationError):
        decode_access_token(expired)

    # Wrong token_type
    wrong_type = jwt.encode(
        {
            "sub": "user-1",
            "sid": "sess-1",
            "iss": settings.AUTH_JWT_ISSUER,
            "aud": settings.AUTH_JWT_AUDIENCE,
            "iat": int(datetime.now(UTC).timestamp()),
            "exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp()),
            "jti": "j2",
            "token_type": "refresh",
        },
        settings.AUTH_JWT_SECRET,
        algorithm=settings.AUTH_JWT_ALGORITHM,
    )
    with pytest.raises(AuthenticationError):
        decode_access_token(wrong_type)

    # Invalid signature
    with pytest.raises(AuthenticationError):
        decode_access_token(tok[:-4] + "abcd")


def test_csrf_double_submit_check() -> None:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/auth/logout",
        "headers": [
            (b"cookie", f"vkr36_access=abc; {CSRF_COOKIE_NAME}=tok123".encode()),
            (CSRF_HEADER_NAME.lower().encode(), b"tok123"),
        ],
    }
    req = Request(scope)
    verify_csrf_if_cookie_auth(req)

    bad_scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/auth/logout",
        "headers": [(b"cookie", f"vkr36_access=abc; {CSRF_COOKIE_NAME}=tok123".encode())],
    }
    with pytest.raises(CsrfError):
        verify_csrf_if_cookie_auth(Request(bad_scope))


@pytest.mark.asyncio
async def test_email_service_isolated_provider_multilingual() -> None:
    provider = TestEmailProvider()
    svc = EmailService(provider=provider)
    ok = await svc.send_verification_email(
        to_email="owner@test.in",
        full_name="Ramesh",
        token="raw-tok-123",
        lang="te",
    )
    assert ok is True
    assert len(provider.sent_messages) == 1
    assert "ధృవీకరించండి" in provider.sent_messages[0].subject


def test_rbac_role_isolation_and_permissions() -> None:
    admin_perms = get_permissions_for_role(PlatformRoleCode.PLATFORM_SUPER_ADMIN.value)
    assert "platform.tenants.read" in admin_perms
    assert "products.read" not in admin_perms

    owner_perms = get_permissions_for_role(PlatformRoleCode.BUSINESS_OWNER.value)
    assert "products.read" in owner_perms
    assert "platform.tenants.read" not in owner_perms

    cust_perms = get_permissions_for_role(PlatformRoleCode.CUSTOMER.value)
    assert "customer.orders.read_own" in cust_perms
    assert "ledger.read" not in cust_perms
