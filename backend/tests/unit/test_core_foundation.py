"""Unit tests for configuration, security, logging redaction, provisioning state, and connection manager."""

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.constants import ProvisioningState
from app.core.exceptions import TenantResolutionError, ValidationFailure
from app.core.logging import redact_secrets
from app.core.security import build_tenant_db_name, validate_safe_db_identifier
from app.database.connection_manager import TenantConnectionManager
from app.database.registry import TenantDbConfig, resolve_secret_reference
from app.services.provisioning import validate_state_transition


def test_production_forbids_debug_and_wildcard_cors() -> None:
    with pytest.raises(ValidationError):
        Settings(APP_ENV="production", DEBUG=True)

    with pytest.raises(ValidationError):
        Settings(APP_ENV="production", CORS_ALLOWED_ORIGINS=["*"])


def test_invalid_master_dsn_driver_rejected() -> None:
    with pytest.raises(ValidationError):
        Settings(MASTER_DATABASE_URL="sqlite+aiosqlite:///./test.db")


def test_secret_redaction_strips_dsn_and_bearer() -> None:
    raw = "Failed connecting postgresql+psycopg://vkr36:SuperSecret99@localhost:5432/vkr36_master Bearer tok_abc123"
    cleaned = redact_secrets(raw)
    assert "SuperSecret99" not in cleaned
    assert "tok_abc123" not in cleaned
    assert "***REDACTED***" in cleaned


def test_safe_db_identifier_allowlist() -> None:
    assert validate_safe_db_identifier("vkr36_tenant_agro_demo") == "vkr36_tenant_agro_demo"
    assert build_tenant_db_name("AGRO-01") == "vkr36_tenant_agro_01"
    with pytest.raises(ValidationFailure):
        validate_safe_db_identifier("bad; DROP TABLE users;--")
    with pytest.raises(ValidationFailure):
        validate_safe_db_identifier("1starts_with_digit")


def test_provisioning_state_transitions() -> None:
    validate_state_transition(ProvisioningState.PENDING, ProvisioningState.PROVISIONING)
    validate_state_transition(ProvisioningState.PROVISIONING, ProvisioningState.MIGRATING)
    validate_state_transition(ProvisioningState.MIGRATING, ProvisioningState.INITIALIZING)
    validate_state_transition(ProvisioningState.INITIALIZING, ProvisioningState.ACTIVE)
    with pytest.raises(ValidationFailure):
        validate_state_transition(ProvisioningState.PENDING, ProvisioningState.ACTIVE)


def test_missing_secret_reference_fails_closed() -> None:
    with pytest.raises(TenantResolutionError):
        resolve_secret_reference("VKR36_NONEXISTENT_SECRET_REF")


@pytest.mark.asyncio
async def test_connection_manager_rejects_empty_config_and_enforces_lru(monkeypatch) -> None:
    monkeypatch.setenv("VKR36_TEST_PWD_1", "pwd1")
    monkeypatch.setenv("VKR36_TEST_PWD_2", "pwd2")
    monkeypatch.setenv("VKR36_TEST_PWD_3", "pwd3")

    mgr = TenantConnectionManager(max_engines=2, idle_ttl_seconds=300)
    with pytest.raises(TenantResolutionError):
        await mgr.get_session_factory(TenantDbConfig("1", "", "db1", "127.0.0.1", 5432, "u1", "VKR36_TEST_PWD_1"))

    await mgr.get_session_factory(
        TenantDbConfig("1", "t1", "vkr36_tenant_t1", "127.0.0.1", 5432, "u1", "VKR36_TEST_PWD_1")
    )
    await mgr.get_session_factory(
        TenantDbConfig("2", "t2", "vkr36_tenant_t2", "127.0.0.1", 5432, "u2", "VKR36_TEST_PWD_2")
    )
    await mgr.get_session_factory(
        TenantDbConfig("3", "t3", "vkr36_tenant_t3", "127.0.0.1", 5432, "u3", "VKR36_TEST_PWD_3")
    )
    assert mgr.cached_tenant_codes == ["t2", "t3"]
    await mgr.dispose_all()
