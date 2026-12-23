"""Tenant database password storage: encryption for the master DB, or a local file in development."""

import base64
import hashlib
import json
import os
import tempfile
import threading
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken, MultiFernet

from app.core.config import get_settings
from app.core.exceptions import InfrastructureUnavailableError

_lock = threading.Lock()


def _cipher() -> MultiFernet | None:
    keys = [k.strip() for k in get_settings().TENANT_SECRETS_KEY.split(",") if k.strip()]
    if not keys:
        return None
    return MultiFernet([Fernet(base64.urlsafe_b64encode(hashlib.sha256(k.encode()).digest())) for k in keys])


def encrypt_secret(value: str) -> str | None:
    """None means no key is configured, so the caller should use the local file."""
    cipher = _cipher()
    return cipher.encrypt(value.encode()).decode() if cipher else None


def decrypt_secret(ciphertext: str | None) -> str | None:
    cipher = _cipher()
    if not ciphertext or cipher is None:
        return None
    try:
        return cipher.decrypt(ciphertext.encode()).decode()
    except InvalidToken as exc:
        raise InfrastructureUnavailableError("Tenant credentials cannot be unlocked with the current key.") from exc


def _path() -> Path | None:
    name = get_settings().TENANT_SECRETS_FILE.strip()
    return Path(name) if name else None


def _load(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def read_local_secret(key: str) -> str | None:
    path = _path()
    return _load(path).get(key) if path else None


def write_local_secret(key: str, value: str) -> None:
    path = _path()
    if path is None:
        return
    with _lock:
        data = _load(path)
        data[key] = value
        # mkstemp creates the file readable by the current user only; replace is atomic.
        fd, tmp = tempfile.mkstemp(dir=path.resolve().parent, prefix=path.name + ".")
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(data, handle, indent=2)
        os.replace(tmp, path)
