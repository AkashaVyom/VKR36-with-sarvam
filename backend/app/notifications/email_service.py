"""Provider-independent email notification service with Resend and EN/TE/HI templates."""

import logging
from dataclasses import dataclass
from typing import Protocol

import httpx

from app.core.config import get_settings

logger = logging.getLogger("vkr36.notifications.email")


@dataclass(frozen=True)
class EmailMessage:
    to: str
    subject: str
    html_body: str
    text_body: str


class EmailProvider(Protocol):
    async def send(self, message: EmailMessage) -> bool: ...


class ResendEmailProvider:
    """Resend REST API provider (https://api.resend.com/emails)."""

    def __init__(self, api_key: str, from_addr: str, reply_to: str) -> None:
        self._api_key = api_key
        self._from_addr = from_addr
        self._reply_to = reply_to

    async def send(self, message: EmailMessage) -> bool:
        if not self._api_key:
            logger.warning("Resend API key not configured; email delivery skipped.")
            return False

        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "from": self._from_addr,
            "to": [message.to],
            "reply_to": self._reply_to,
            "subject": message.subject,
            "html": message.html_body,
            "text": message.text_body,
        }
        for attempt in range(2):
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.post("https://api.resend.com/emails", json=payload, headers=headers)
                if resp.status_code in (200, 201):
                    return True
                logger.warning("Resend API returned status %s on attempt %s", resp.status_code, attempt + 1)
            except httpx.HTTPError as exc:
                logger.warning("Resend transport error on attempt %s: %s", attempt + 1, type(exc).__name__)
        return False


class TestEmailProvider:
    """Isolated in-memory email sink for automated tests (never sends live emails)."""

    def __init__(self) -> None:
        self.sent_messages: list[EmailMessage] = []

    async def send(self, message: EmailMessage) -> bool:
        self.sent_messages.append(message)
        return True


def _localized_subject(kind: str, lang: str) -> str:
    subjects = {
        "verify": {
            "en": "Verify your VKR36 email address",
            "te": "మీ VKR36 ఇమెయిల్ చిరునామాను ధృవీకరించండి",
            "hi": "अपना VKR36 ईमेल पता सत्यापित करें",
        },
        "reset": {
            "en": "Reset your VKR36 password",
            "te": "మీ VKR36 పాస్‌వర్డ్‌ను రీసెట్ చేయండి",
            "hi": "अपना VKR36 पासवर्ड रीसेट करें",
        },
        "changed": {
            "en": "Your VKR36 password was changed",
            "te": "మీ VKR36 పాస్‌వర్డ్ మార్చబడింది",
            "hi": "आपका VKR36 पासवर्ड बदल दिया गया है",
        },
        "welcome": {
            "en": "Welcome to VKR36 — AkashaVyom Labs",
            "te": "VKR36 కు స్వాగతం — AkashaVyom Labs",
            "hi": "VKR36 में आपका स्वागत है — AkashaVyom Labs",
        },
    }
    return subjects.get(kind, {}).get(lang, subjects[kind]["en"])


class EmailService:
    def __init__(self, provider: EmailProvider | None = None) -> None:
        self._override_provider = provider

    def _get_provider(self) -> EmailProvider | None:
        if self._override_provider is not None:
            return self._override_provider
        settings = get_settings()
        if not settings.EMAIL_ENABLED:
            return None
        if settings.EMAIL_PROVIDER == "resend":
            return ResendEmailProvider(settings.RESEND_API_KEY, settings.EMAIL_FROM, settings.EMAIL_REPLY_TO)
        return None

    async def send_verification_email(self, *, to_email: str, full_name: str, token: str, lang: str = "en") -> bool:
        settings = get_settings()
        link = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={token}"
        msg = EmailMessage(
            to=to_email,
            subject=_localized_subject("verify", lang),
            html_body=(
                f"<p>Hello {full_name},</p>"
                f"<p>Please verify your VKR36 account by clicking the link below:</p>"
                f'<p><a href="{link}">Verify Email Address</a></p>'
                f"<p>This link expires in {settings.EMAIL_VERIFICATION_EXPIRE_HOURS} hours.</p>"
            ),
            text_body=f"Hello {full_name}, verify your VKR36 account here: {link}",
        )
        provider = self._get_provider()
        if provider is None:
            return False
        return await provider.send(msg)

    async def send_password_reset_email(self, *, to_email: str, full_name: str, token: str, lang: str = "en") -> bool:
        settings = get_settings()
        link = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={token}"
        msg = EmailMessage(
            to=to_email,
            subject=_localized_subject("reset", lang),
            html_body=(
                f"<p>Hello {full_name},</p>"
                f"<p>Use the link below to reset your VKR36 password "
                f"(valid for {settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes):</p>"
                f'<p><a href="{link}">Reset Password</a></p>'
            ),
            text_body=f"Hello {full_name}, reset your VKR36 password here: {link}",
        )
        provider = self._get_provider()
        if provider is None:
            return False
        return await provider.send(msg)

    async def send_password_changed_notification(self, *, to_email: str, full_name: str, lang: str = "en") -> bool:
        msg = EmailMessage(
            to=to_email,
            subject=_localized_subject("changed", lang),
            html_body=(
                f"<p>Hello {full_name}, your VKR36 password was recently changed. "
                "If this was not you, revoke your sessions immediately.</p>"
            ),
            text_body=f"Hello {full_name}, your VKR36 password was recently changed.",
        )
        provider = self._get_provider()
        if provider is None:
            return False
        return await provider.send(msg)


email_service = EmailService()
