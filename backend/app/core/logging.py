"""Structured JSON logging with automatic secret redaction."""

import contextvars
import json
import logging
import re
from datetime import UTC, datetime
from typing import Any

request_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
tenant_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("tenant_id", default="-")

_SECRET_PATTERNS = [
    re.compile(r"(postgresql(?:\+\w+)?://[^:\s]+:)([^@\s]+)(@)", re.IGNORECASE),
    re.compile(r"(password|secret|token|api_key|authorization)\s*[:=]\s*['\"]?([^\s,'\"]+)", re.IGNORECASE),
    re.compile(r"(Bearer\s+)([A-Za-z0-9._-]+)", re.IGNORECASE),
]


def redact_secrets(text: str) -> str:
    """Redact DSN passwords, bearer tokens, and secret key-value pairs from log text."""
    redacted = text
    redacted = _SECRET_PATTERNS[0].sub(r"\1***REDACTED***\3", redacted)
    redacted = _SECRET_PATTERNS[1].sub(r"\1=***REDACTED***", redacted)
    redacted = _SECRET_PATTERNS[2].sub(r"\1***REDACTED***", redacted)
    return redacted


class StructuredJsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "request_id": request_id_ctx.get(),
            "tenant_id": tenant_id_ctx.get(),
            "message": redact_secrets(record.getMessage()),
        }
        for attr in ("http_method", "route", "status_code", "duration_ms", "error_code"):
            val = getattr(record, attr, None)
            if val is not None:
                payload[attr] = val
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> None:
    root = logging.getLogger()
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    handler = logging.StreamHandler()
    handler.setFormatter(StructuredJsonFormatter())
    root.handlers = [handler]
