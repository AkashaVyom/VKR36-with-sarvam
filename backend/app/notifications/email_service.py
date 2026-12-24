"""Provider-independent email notification service with Resend and EN/TE/HI templates."""

import asyncio
import logging
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage as MimeEmailMessage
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


class SmtpEmailProvider:
    """Standard SMTP provider (e.g. Gmail, Brevo, Zoho) using Python stdlib smtplib."""

    def __init__(
        self,
        *,
        host: str,
        port: int,
        username: str,
        password: str,
        from_addr: str,
        reply_to: str,
        use_tls: bool = True,
        use_ssl: bool = False,
    ) -> None:
        self._host = host
        self._port = port
        self._username = username
        self._password = password
        self._from_addr = from_addr
        self._reply_to = reply_to
        self._use_tls = use_tls
        self._use_ssl = use_ssl

    def _send_sync(self, message: EmailMessage) -> bool:
        if not self._host or not self._username or not self._password:
            logger.warning("SMTP settings incomplete; email delivery skipped.")
            return False

        mime = MimeEmailMessage()
        mime["From"] = self._from_addr
        mime["To"] = message.to
        mime["Reply-To"] = self._reply_to
        mime["Subject"] = message.subject
        mime.set_content(message.text_body)
        mime.add_alternative(message.html_body, subtype="html")

        context = ssl.create_default_context()
        try:
            if self._use_ssl:
                with smtplib.SMTP_SSL(self._host, self._port, timeout=15, context=context) as server:
                    server.login(self._username, self._password)
                    server.send_message(mime)
            else:
                with smtplib.SMTP(self._host, self._port, timeout=15) as server:
                    if self._use_tls:
                        server.starttls(context=context)
                    server.login(self._username, self._password)
                    server.send_message(mime)
            return True
        except (smtplib.SMTPException, OSError) as exc:
            logger.warning("SMTP send failed: %s", type(exc).__name__)
            return False

    async def send(self, message: EmailMessage) -> bool:
        return await asyncio.to_thread(self._send_sync, message)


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
        if settings.EMAIL_PROVIDER == "smtp":
            return SmtpEmailProvider(
                host=settings.SMTP_HOST,
                port=settings.SMTP_PORT,
                username=settings.SMTP_USERNAME,
                password=settings.SMTP_PASSWORD,
                from_addr=settings.EMAIL_FROM,
                reply_to=settings.EMAIL_REPLY_TO,
                use_tls=settings.SMTP_USE_TLS,
                use_ssl=settings.SMTP_USE_SSL,
            )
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
