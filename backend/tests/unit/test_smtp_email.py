"""Unit tests for SmtpEmailProvider (mocked, no network calls)."""

import asyncio
import smtplib
from unittest.mock import MagicMock, patch

from app.notifications.email_service import EmailMessage, SmtpEmailProvider


def _sample_message() -> EmailMessage:
    return EmailMessage(
        to="recipient@example.com",
        subject="Verify your VKR36 email",
        html_body="<p>Hello</p>",
        text_body="Hello",
    )


def test_smtp_skips_when_incomplete() -> None:
    provider = SmtpEmailProvider(
        host="smtp.gmail.com",
        port=587,
        username="",
        password="",
        from_addr="sender@example.com",
        reply_to="sender@example.com",
    )
    assert asyncio.run(provider.send(_sample_message())) is False


def test_smtp_sends_with_starttls() -> None:
    provider = SmtpEmailProvider(
        host="smtp.gmail.com",
        port=587,
        username="sender@example.com",
        password="fake-app-password",
        from_addr="sender@example.com",
        reply_to="sender@example.com",
        use_tls=True,
        use_ssl=False,
    )
    mock_server = MagicMock()
    with patch("app.notifications.email_service.smtplib.SMTP") as smtp_cls:
        smtp_cls.return_value.__enter__.return_value = mock_server
        result = asyncio.run(provider.send(_sample_message()))

    assert result is True
    mock_server.starttls.assert_called_once()
    mock_server.login.assert_called_once_with("sender@example.com", "fake-app-password")
    mock_server.send_message.assert_called_once()


def test_smtp_handles_auth_error_without_raising() -> None:
    provider = SmtpEmailProvider(
        host="smtp.gmail.com",
        port=587,
        username="sender@example.com",
        password="wrong-password",
        from_addr="sender@example.com",
        reply_to="sender@example.com",
    )
    mock_server = MagicMock()
    mock_server.login.side_effect = smtplib.SMTPAuthenticationError(535, b"Bad credentials")
    with patch("app.notifications.email_service.smtplib.SMTP") as smtp_cls:
        smtp_cls.return_value.__enter__.return_value = mock_server
        result = asyncio.run(provider.send(_sample_message()))

    assert result is False

