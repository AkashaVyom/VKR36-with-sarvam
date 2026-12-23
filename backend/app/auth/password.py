"""Argon2id password hashing and policy validation."""

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.exceptions import ValidationFailure

MIN_PASSWORD_LENGTH = 12
MAX_PASSWORD_LENGTH = 128

_COMMON_WEAK_PASSWORDS = {
    "password1234",
    "123456789012",
    "qwertyuiop12",
    "vkr36password",
    "akashavyom123",
    "administrator",
    "letmein12345",
}

# Tuned for Intel Core i3 / 8 GB RAM: 32 MiB memory, time_cost=2, parallelism=2
_HASHER = PasswordHasher(
    time_cost=2,
    memory_cost=32768,
    parallelism=2,
    hash_len=32,
    salt_len=16,
)


def validate_password_policy(password: str) -> None:
    """Enforce length (12..128) and reject known weak passwords without truncation."""
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValidationFailure(
            f"Password must be at least {MIN_PASSWORD_LENGTH} characters long.",
            code="WEAK_PASSWORD",
        )
    if len(password) > MAX_PASSWORD_LENGTH:
        raise ValidationFailure(
            f"Password must not exceed {MAX_PASSWORD_LENGTH} characters.",
            code="PASSWORD_TOO_LONG",
        )
    if password.strip().lower() in _COMMON_WEAK_PASSWORDS or len(set(password)) < 4:
        raise ValidationFailure(
            "Please choose a stronger, less predictable passphrase.",
            code="WEAK_PASSWORD",
        )


def hash_password(password: str) -> str:
    validate_password_policy(password)
    return _HASHER.hash(password)


def verify_password(password: str, password_hash: str) -> tuple[bool, bool]:
    """
    Verify password against Argon2id hash.
    Returns (is_valid, needs_rehash).
    """
    if len(password) > MAX_PASSWORD_LENGTH or not password_hash:
        return False, False
    try:
        _HASHER.verify(password_hash, password)
        return True, _HASHER.check_needs_rehash(password_hash)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False, False
