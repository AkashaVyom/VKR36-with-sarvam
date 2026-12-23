"""Secure HTTP-only cookie and double-submit CSRF protection helpers."""

import secrets

from fastapi import Request, Response, status

from app.core.config import get_settings
from app.core.exceptions import Vkr36Error

ACCESS_COOKIE_NAME = "vkr36_access"
REFRESH_COOKIE_NAME = "vkr36_refresh"
CSRF_COOKIE_NAME = "vkr36_csrf"
CSRF_HEADER_NAME = "X-CSRF-Token"


class CsrfError(Vkr36Error):
    def __init__(self, message: str = "CSRF validation failed") -> None:
        super().__init__(message, code="CSRF_FAILED", status_code=status.HTTP_403_FORBIDDEN)


def set_auth_cookies(
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
    remember_me: bool = False,
) -> str:
    settings = get_settings()
    csrf_token = secrets.token_urlsafe(32)
    refresh_max_age = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400 if remember_me else None

    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/api/v1",
    )
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        max_age=refresh_max_age,
        path="/api/v1/auth",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        max_age=refresh_max_age,
        path="/",
    )
    return csrf_token


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS_COOKIE_NAME, path="/api/v1")
    response.delete_cookie(REFRESH_COOKIE_NAME, path="/api/v1/auth")
    response.delete_cookie(CSRF_COOKIE_NAME, path="/")


def verify_csrf_if_cookie_auth(request: Request) -> None:
    """Enforce Origin + double-submit CSRF token on cookie-authenticated mutations."""
    settings = get_settings()
    if not settings.AUTH_CSRF_ENABLED:
        return
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    has_cookie = bool(request.cookies.get(ACCESS_COOKIE_NAME) or request.cookies.get(REFRESH_COOKIE_NAME))
    if not has_cookie:
        return

    origin = request.headers.get("Origin")
    if origin and origin not in settings.CORS_ALLOWED_ORIGINS:
        raise CsrfError("Untrusted request origin")

    cookie_csrf = request.cookies.get(CSRF_COOKIE_NAME)
    header_csrf = request.headers.get(CSRF_HEADER_NAME)
    if not cookie_csrf or not header_csrf or not secrets.compare_digest(cookie_csrf, header_csrf):
        raise CsrfError("Missing or mismatched CSRF token")
