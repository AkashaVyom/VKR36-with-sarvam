"""API integration tests for root, health, readiness, version, CORS, and error envelopes."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def _make_test_client() -> TestClient:
    settings = Settings(
        APP_ENV="test",
        CORS_ALLOWED_ORIGINS=["http://localhost:3000"],
        MASTER_DATABASE_URL="postgresql+psycopg://vkr36_dev:test@127.0.0.1:5432/vkr36_master",
    )
    return TestClient(create_app(settings_override=settings))


def test_root_and_request_id_header() -> None:
    client = _make_test_client()
    resp = client.get("/", headers={"X-Request-ID": "req-test-001"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["data"]["service"] == "VKR36"
    assert body["request_id"] == "req-test-001"
    assert resp.headers["X-Request-ID"] == "req-test-001"


def test_liveness_independent_of_database() -> None:
    client = _make_test_client()
    resp = client.get("/api/v1/health/live")
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "alive"


def test_version_endpoint_exposes_only_safe_metadata() -> None:
    client = _make_test_client()
    resp = client.get("/api/v1/system/version")
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["name"] == "VKR36"
    assert data["api_prefix"] == "/api/v1"
    assert "MASTER_DATABASE_URL" not in str(data)


def test_readiness_returns_503_when_db_unavailable(monkeypatch) -> None:
    async def fake_down() -> tuple[bool, str]:
        return False, "unavailable"

    monkeypatch.setattr("app.api.v1.endpoints.health.check_master_db_connectivity", fake_down)
    client = _make_test_client()
    resp = client.get("/api/v1/health/ready")
    assert resp.status_code == 503
    body = resp.json()
    assert body["success"] is False
    assert body["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_readiness_returns_200_when_db_connected(monkeypatch) -> None:
    async def fake_up() -> tuple[bool, str]:
        return True, "connected"

    monkeypatch.setattr("app.api.v1.endpoints.health.check_master_db_connectivity", fake_up)
    client = _make_test_client()
    resp = client.get("/api/v1/health/ready")
    assert resp.status_code == 200
    assert resp.json()["data"]["master_database"] == "connected"


def test_cors_allows_configured_origin() -> None:
    client = _make_test_client()
    resp = client.options(
        "/api/v1/system/version",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:3000"
