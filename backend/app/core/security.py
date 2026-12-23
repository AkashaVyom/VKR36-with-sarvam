"""Security helpers for safe SQL identifiers and secret reference handling."""

import re

from app.core.constants import SAFE_DB_IDENTIFIER_PATTERN
from app.core.exceptions import ValidationFailure

_IDENTIFIER_RE = re.compile(SAFE_DB_IDENTIFIER_PATTERN)


def validate_safe_db_identifier(identifier: str) -> str:
    """Validate PostgreSQL database/role identifier against strict allowlist."""
    if not _IDENTIFIER_RE.fullmatch(identifier):
        raise ValidationFailure(
            "Database identifier must be lowercase alphanumeric/underscore, 3-49 chars, starting with a-z.",
            code="INVALID_DB_IDENTIFIER",
        )
    return identifier


def build_tenant_db_name(immutable_tenant_code: str) -> str:
    """Derive deterministic tenant DB name from immutable tenant code."""
    normalized = immutable_tenant_code.strip().lower().replace("-", "_")
    candidate = f"vkr36_tenant_{normalized}"
    return validate_safe_db_identifier(candidate)
