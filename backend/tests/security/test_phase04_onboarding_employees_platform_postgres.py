"""Live PostgreSQL integration tests for Phase 04: Onboarding, Provisioning, Employees & Super Admin."""

import asyncio
import os
import secrets
import uuid
from datetime import UTC, datetime

import asyncpg
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.password import hash_password
from app.core.config import Settings, get_settings
from app.core.constants import PlatformRoleCode
from app.database.session import get_master_session
from app.main import create_app
from app.models.master.models import (
    PlatformRole,
    User,
    UserPlatformRole,
)
from scripts.seed_master import seed_master_reference_data

TEST_MASTER_DSN = os.environ.get("TEST_MASTER_DATABASE_URL")


def _pg_ready() -> bool:
    if not TEST_MASTER_DSN:
        return False
    dsn = (
        TEST_MASTER_DSN.replace("postgresql+asyncpg://", "postgresql://")
        .replace("postgresql+psycopg://", "postgresql://")
        .split("?")[0]
    )
    ssl_arg = "require" if "ssl=" in TEST_MASTER_DSN else None

    async def _probe() -> bool:
        try:
            conn = await asyncpg.connect(dsn, ssl=ssl_arg, timeout=15)
            await conn.close()
            return True
        except Exception:
            return False

    return asyncio.run(_probe())


pytestmark = pytest.mark.skipif(
    not _pg_ready(),
    reason="Real PostgreSQL test master DB unavailable (set TEST_MASTER_DATABASE_URL).",
)


def _csrf_headers(client: AsyncClient) -> dict[str, str]:
    csrf = client.cookies.get("vkr36_csrf")
    return {"X-CSRF-Token": csrf} if csrf else {}


async def _drop_test_tenant_db_and_role(db_name: str, db_user: str) -> None:
    prov_url = get_settings().PROVISIONING_DATABASE_URL
    dsn = (
        prov_url.replace("postgresql+asyncpg://", "postgresql://")
        .replace("postgresql+psycopg://", "postgresql://")
        .replace("sslmode=require", "ssl=require")
        .replace("-pooler.", ".")
    )
    conn = await asyncpg.connect(dsn)
    try:
        try:
            await conn.execute(f'DROP DATABASE IF EXISTS "{db_name}" WITH (FORCE)')
        except Exception:
            await conn.execute(f'DROP DATABASE IF EXISTS "{db_name}"')
        await conn.execute(f'DROP ROLE IF EXISTS "{db_user}"')
    finally:
        await conn.close()


@pytest.mark.asyncio
async def test_phase04_end_to_end_onboarding_employees_and_super_admin():
    """Verify full 6-stage onboarding -> real tenant DB provisioning -> employee invite -> Super Admin lifecycle."""
    assert TEST_MASTER_DSN is not None
    engine = create_async_engine(TEST_MASTER_DSN, connect_args={"statement_cache_size": 0})
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    # Ensure test master has latest Phase 04 schema via alembic-master.ini
    import subprocess
    import sys
    from pathlib import Path

    backend_dir = Path(__file__).resolve().parents[2]
    env = os.environ.copy()
    env["MASTER_DATABASE_URL"] = TEST_MASTER_DSN
    proc = subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "alembic-master.ini", "upgrade", "head"],
        cwd=str(backend_dir),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"Test master migration failed: {proc.stderr}"

    async with factory() as seed_sess:
        await seed_master_reference_data(seed_sess)

    app = create_app(
        Settings(
            MASTER_DATABASE_URL=TEST_MASTER_DSN,
            JWT_SECRET_KEY=secrets.token_urlsafe(32),
            EMAIL_ENABLED=False,
            AUTH_RATE_LIMIT_LOGIN=50,
            MAX_PROVISIONED_TENANTS=20,
            PROVISIONING_ENABLED=True,
        )
    )

    async def _override_master():
        async with factory() as s:
            yield s

    app.dependency_overrides[get_master_session] = _override_master

    uid = uuid.uuid4().hex[:8]
    owner_email = f"owner_{uid}@vkr36.in"
    emp_email = f"emp_{uid}@vkr36.in"
    admin_email = f"super_{uid}@vkr36.in"
    pwd = "StrongPassphrase!2026"

    provisioned_db_name: str | None = None
    provisioned_db_user: str | None = None
    created_tenant_id: str | None = None

    try:
        async with factory() as s:
            owner = User(
                full_name="Phase04 Owner",
                email=owner_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="te",
            )
            emp_user = User(
                full_name="Phase04 Manager",
                email=emp_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="en",
            )
            super_user = User(
                full_name="Phase04 SuperAdmin",
                email=admin_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="en",
            )
            s.add_all([owner, emp_user, super_user])
            await s.flush()

            sa_role = (
                await s.execute(
                    select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.PLATFORM_SUPER_ADMIN.value)
                )
            ).scalar_one()
            s.add(UserPlatformRole(user_id=super_user.id, platform_role_id=sa_role.id))
            await s.commit()

        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as owner_client:
            # 1. Owner logs in
            r_login = await owner_client.post(
                "/api/v1/auth/login",
                json={"email": owner_email, "password": pwd, "remember_me": False},
            )
            assert r_login.status_code == 200

            # 2. Owner cannot access Super Admin endpoints
            r_forbid = await owner_client.get("/api/v1/platform/overview")
            assert r_forbid.status_code == 403

            # 3. Create onboarding draft
            r_draft = await owner_client.post(
                "/api/v1/onboarding/drafts",
                headers=_csrf_headers(owner_client),
                json={},
            )
            assert r_draft.status_code == 201
            draft_id = r_draft.json()["data"]["draft"]["id"]

            # 4. Update draft with business info, industry & config
            r_upd = await owner_client.patch(
                f"/api/v1/onboarding/drafts/{draft_id}",
                headers=_csrf_headers(owner_client),
                json={
                    "version": 1,
                    "current_stage": 4,
                    "business_info": {
                        "legal_name": f"P4Test {uid}",
                        "display_name": f"P4Test {uid}",
                        "city": "Guntur",
                        "state": "Andhra Pradesh",
                    },
                    "industry_code": "AGRO",
                    "business_config": {
                        "preferred_language": "te",
                        "invoice_prefix": "AG",
                        "payment_terms_days": 15,
                    },
                },
            )
            assert r_upd.status_code == 200

            # 5. Stale version conflict check -> 409
            r_conflict = await owner_client.patch(
                f"/api/v1/onboarding/drafts/{draft_id}",
                headers=_csrf_headers(owner_client),
                json={"version": 1, "current_stage": 4},
            )
            assert r_conflict.status_code == 409

            # 6. Validate & Submit -> executes durable provisioning onto real Neon test DB
            r_val = await owner_client.post(
                f"/api/v1/onboarding/drafts/{draft_id}/validate",
                headers=_csrf_headers(owner_client),
            )
            assert r_val.status_code == 200
            assert r_val.json()["data"]["valid"] is True

            r_sub = await owner_client.post(
                f"/api/v1/onboarding/drafts/{draft_id}/submit",
                headers=_csrf_headers(owner_client),
                json={"idempotency_key": f"idem-{uid}"},
            )
            assert r_sub.status_code in (201, 202)
            job_id = r_sub.json()["data"]["job"]["id"]

            r_job = await owner_client.get(f"/api/v1/onboarding/jobs/{job_id}")
            assert r_job.status_code == 200
            job_data = r_job.json()["data"]["job"]
            assert job_data["state"] == "completed"
            assert job_data["progress_pct"] == 100
            tenant_code = job_data["tenant_code"]
            tenant_id = job_data["tenant_id"]
            created_tenant_id = tenant_id
            provisioned_db_name = f"vkr36_tenant_{tenant_code}"
            provisioned_db_user = f"vkr36_u_{tenant_code}"

            # 7. Owner creates employee invitation (invalid role rejected)
            r_bad_inv = await owner_client.post(
                f"/api/v1/tenants/{tenant_code}/invitations",
                headers=_csrf_headers(owner_client),
                json={"email": emp_email, "role_code": "business_owner"},
            )
            assert r_bad_inv.status_code == 422

            r_inv = await owner_client.post(
                f"/api/v1/tenants/{tenant_code}/invitations",
                headers=_csrf_headers(owner_client),
                json={"email": emp_email, "role_code": "manager"},
            )
            assert r_inv.status_code == 201

            # Verify owner cannot suspend self
            r_emps = await owner_client.get(f"/api/v1/tenants/{tenant_code}/employees")
            assert r_emps.status_code == 200
            owner_mem_id = r_emps.json()["data"]["employees"][0]["membership_id"]
            r_self_susp = await owner_client.post(
                f"/api/v1/tenants/{tenant_code}/employees/{owner_mem_id}/suspend",
                headers=_csrf_headers(owner_client),
            )
            assert r_self_susp.status_code == 403

        # 8. Super Admin lifecycle & feature flags test
        async with AsyncClient(transport=transport, base_url="http://testserver") as sa_client:
            r_sa_login = await sa_client.post(
                "/api/v1/auth/login",
                json={"email": admin_email, "password": pwd, "remember_me": False},
            )
            assert r_sa_login.status_code == 200

            r_ov = await sa_client.get("/api/v1/platform/overview")
            assert r_ov.status_code == 200
            assert r_ov.json()["data"]["tenants"]["total"] >= 1

            # The admin lists used to fail as soon as one business had a database.
            r_list = await sa_client.get("/api/v1/platform/tenants")
            assert r_list.status_code == 200
            assert any(t["id"] == tenant_id for t in r_list.json()["data"]["tenants"])
            assert (await sa_client.get(f"/api/v1/platform/tenants/{tenant_id}")).status_code == 200
            assert (await sa_client.get("/api/v1/platform/migrations")).status_code == 200

            r_susp = await sa_client.post(
                f"/api/v1/platform/tenants/{tenant_id}/suspend",
                headers=_csrf_headers(sa_client),
                json={"reason": "QA lifecycle check"},
            )
            assert r_susp.status_code == 200
            assert r_susp.json()["data"]["status"] == "suspended"

            r_react = await sa_client.post(
                f"/api/v1/platform/tenants/{tenant_id}/reactivate",
                headers=_csrf_headers(sa_client),
                json={"reason": "QA reactivate"},
            )
            assert r_react.status_code == 200
            assert r_react.json()["data"]["status"] == "active"

            r_audit = await sa_client.get("/api/v1/platform/audit?limit=10")
            assert r_audit.status_code == 200
            assert len(r_audit.json()["data"]["logs"]) >= 1

    finally:
        if provisioned_db_name and provisioned_db_user:
            await _drop_test_tenant_db_and_role(provisioned_db_name, provisioned_db_user)
        if created_tenant_id:
            from sqlalchemy import delete

            from app.models.master.models import Tenant

            async with factory() as clean_sess:
                await clean_sess.execute(delete(Tenant).where(Tenant.id == uuid.UUID(created_tenant_id)))
                await clean_sess.commit()
        await engine.dispose()
