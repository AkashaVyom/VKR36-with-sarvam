"""Phase 04 Final Approval Gate: Live PostgreSQL verification of provisioning, recovery, isolation & lifecycle."""

import asyncio
import os
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import asyncpg
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.password import hash_password
from app.core.config import Settings, get_settings
from app.core.constants import PlatformRoleCode, ProvisioningState
from app.database.session import get_master_session
from app.main import create_app
from app.models.master.models import (
    PlatformRole,
    ProvisioningJob,
    Tenant,
    User,
    UserPlatformRole,
)
from app.tenancy.migration_manager import build_privileged_tenant_dsn
from app.workers.provisioning_worker import recover_stale_jobs, run_worker_once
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
    conn = await asyncpg.connect(dsn, timeout=15)
    try:
        try:
            await conn.execute(f'DROP DATABASE IF EXISTS "{db_name}" WITH (FORCE)')
        except Exception:
            await conn.execute(f'DROP DATABASE IF EXISTS "{db_name}"')
        await conn.execute(f'DROP ROLE IF EXISTS "{db_user}"')
    finally:
        await conn.close()


@pytest.mark.asyncio
async def test_phase04_final_gate_worker_isolation_lifecycle_and_flags():
    assert TEST_MASTER_DSN is not None
    engine = create_async_engine(TEST_MASTER_DSN, connect_args={"statement_cache_size": 0})
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async with factory() as seed_sess:
        await seed_master_reference_data(seed_sess)

    app = create_app(
        Settings(
            MASTER_DATABASE_URL=TEST_MASTER_DSN,
            JWT_SECRET_KEY=secrets.token_urlsafe(32),
            EMAIL_ENABLED=False,
            AUTH_RATE_LIMIT_LOGIN=50,
        )
    )

    async def _override_master():
        async with factory() as s:
            yield s

    app.dependency_overrides[get_master_session] = _override_master

    uid = uuid.uuid4().hex[:8]
    owner_email = f"g_owner_{uid}@vkr36.in"
    emp_email = f"g_emp_{uid}@vkr36.in"
    other_email = f"g_other_{uid}@vkr36.in"
    admin_email = f"g_admin_{uid}@vkr36.in"
    pwd = "StrongPassphrase!2026"

    provisioned_db_name: str | None = None
    provisioned_db_user: str | None = None
    created_tenant_id: str | None = None

    try:
        async with factory() as s:
            owner = User(
                full_name="Gate Owner",
                email=owner_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="en",
            )
            emp = User(
                full_name="Gate Employee",
                email=emp_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="en",
            )
            other = User(
                full_name="Gate Outsider",
                email=other_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="en",
            )
            admin = User(
                full_name="Gate SuperAdmin",
                email=admin_email,
                password_hash=hash_password(pwd),
                status="active",
                email_verified_at=datetime.now(UTC),
                preferred_language="en",
            )
            s.add_all([owner, emp, other, admin])
            await s.flush()
            sa_role = (
                await s.execute(
                    select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.PLATFORM_SUPER_ADMIN.value)
                )
            ).scalar_one()
            s.add(UserPlatformRole(user_id=admin.id, platform_role_id=sa_role.id))
            await s.commit()

        transport = ASGITransport(app=app)
        async with (
            AsyncClient(transport=transport, base_url="http://testserver") as owner_client,
            AsyncClient(transport=transport, base_url="http://testserver") as emp_client,
            AsyncClient(transport=transport, base_url="http://testserver") as other_client,
            AsyncClient(transport=transport, base_url="http://testserver") as sa_client,
        ):
            for client, email in (
                (owner_client, owner_email),
                (emp_client, emp_email),
                (other_client, other_email),
                (sa_client, admin_email),
            ):
                r_l = await client.post(
                    "/api/v1/auth/login", json={"email": email, "password": pwd, "remember_me": False}
                )
                assert r_l.status_code == 200

            # 1. Create & submit onboarding draft (and test duplicate submit idempotency)
            r_d = await owner_client.post("/api/v1/onboarding/drafts", headers=_csrf_headers(owner_client), json={})
            assert r_d.status_code == 201
            draft_id = r_d.json()["data"]["draft"]["id"]

            r_u = await owner_client.patch(
                f"/api/v1/onboarding/drafts/{draft_id}",
                headers=_csrf_headers(owner_client),
                json={
                    "version": 1,
                    "current_stage": 4,
                    "business_info": {"legal_name": f"Gate Agro {uid}", "city": "Guntur", "state": "AP"},
                    "industry_code": "AGRO",
                    "business_config": {"preferred_language": "en", "invoice_prefix": "GA", "payment_terms_days": 15},
                },
            )
            assert r_u.status_code == 200

            r_s1 = await owner_client.post(
                f"/api/v1/onboarding/drafts/{draft_id}/submit",
                headers=_csrf_headers(owner_client),
                json={},
            )
            assert r_s1.status_code in (201, 202)
            job_id = r_s1.json()["data"]["job"]["id"]

            # Duplicate submit returns same job without duplicating tenant
            r_s2 = await owner_client.post(
                f"/api/v1/onboarding/drafts/{draft_id}/submit",
                headers=_csrf_headers(owner_client),
                json={},
            )
            assert r_s2.status_code in (201, 202)
            assert r_s2.json()["data"]["job"]["id"] == job_id

            r_job = await owner_client.get(f"/api/v1/onboarding/jobs/{job_id}")
            job_data = r_job.json()["data"]["job"]
            assert job_data["state"] == "completed"
            tenant_code = job_data["tenant_code"]
            tenant_id = job_data["tenant_id"]
            created_tenant_id = tenant_id
            provisioned_db_name = f"vkr36_tenant_{tenant_code}"
            provisioned_db_user = f"vkr36_u_{tenant_code}"

            # Verify tenant DB actually contains BusinessProfile, Branch, Warehouse
            t_dsn = build_privileged_tenant_dsn(provisioned_db_name).replace("postgresql+asyncpg://", "postgresql://")
            t_conn = await asyncpg.connect(t_dsn, timeout=15)
            try:
                bp_count = await t_conn.fetchval("SELECT count(*) FROM business_profile")
                br_count = await t_conn.fetchval("SELECT count(*) FROM branches")
                wh_count = await t_conn.fetchval("SELECT count(*) FROM warehouses")
                assert bp_count >= 1 and br_count >= 1 and wh_count >= 1
            finally:
                await t_conn.close()

            # 2. Workspace appears in owner's authorized workspace list, outsider & super-admin denied tenant access
            r_ws = await owner_client.get("/api/v1/auth/workspaces")
            assert any(w["id"] == tenant_code for w in r_ws.json()["data"]["workspaces"])
            assert (await other_client.get(f"/api/v1/tenants/{tenant_code}/profile")).status_code in (403, 404)
            assert (await sa_client.get(f"/api/v1/tenants/{tenant_code}/employees")).status_code in (403, 404)

            # 3. Worker restart / interrupted lease recovery test on a simulated interrupted job
            async with factory() as w_sess:
                j = (
                    await w_sess.execute(select(ProvisioningJob).where(ProvisioningJob.id == uuid.UUID(job_id)))
                ).scalar_one()
                j.state = ProvisioningState.PROVISIONING.value
                j.locked_by = "crashed-worker"
                j.lease_expires_at = datetime.now(UTC) - timedelta(minutes=10)
                await w_sess.commit()

                recovered = await recover_stale_jobs(w_sess)
                assert uuid.UUID(job_id) in recovered
                processed = await run_worker_once(w_sess, "recovered-worker")
                assert processed == uuid.UUID(job_id)
                await w_sess.refresh(j)
                assert j.state == ProvisioningState.COMPLETED.value

            # 4. Employee invitation ownership, token reuse prevention, last-owner protection, membership revocation

            raw_invite_token = secrets.token_urlsafe(32)
            import hashlib

            from app.models.master.models import TenantInvitation

            async with factory() as inv_sess:
                inv_sess.add(
                    TenantInvitation(
                        tenant_id=uuid.UUID(tenant_id),
                        invited_by_user_id=owner.id,
                        invitee_email=emp_email,
                        role_code="manager",
                        token_hash=hashlib.sha256(raw_invite_token.encode()).hexdigest(),
                        status="pending",
                        expires_at=datetime.now(UTC) + timedelta(hours=24),
                    )
                )
                await inv_sess.commit()

            # Outsider cannot accept employee's invitation
            r_wrong = await other_client.post(
                "/api/v1/invitations/accept",
                headers=_csrf_headers(other_client),
                json={"token": raw_invite_token},
            )
            assert r_wrong.status_code == 403

            # Valid employee accepts, then token reuse fails
            r_acc = await emp_client.post(
                "/api/v1/invitations/accept",
                headers=_csrf_headers(emp_client),
                json={"token": raw_invite_token},
            )
            assert r_acc.status_code == 200
            emp_mem_id = r_acc.json()["data"]["membership_id"]

            r_reuse = await emp_client.post(
                "/api/v1/invitations/accept",
                headers=_csrf_headers(emp_client),
                json={"token": raw_invite_token},
            )
            assert r_reuse.status_code == 422

            # Last active owner protected from demotion & revocation
            emps_list = (await owner_client.get(f"/api/v1/tenants/{tenant_code}/employees")).json()["data"]["employees"]
            owner_mem_id = next(e["membership_id"] for e in emps_list if e["role_code"] == "business_owner")
            assert (
                await owner_client.delete(
                    f"/api/v1/tenants/{tenant_code}/employees/{owner_mem_id}",
                    headers=_csrf_headers(owner_client),
                )
            ).status_code in (403, 409)

            # Revoke employee membership -> employee loses tenant access
            r_rev = await owner_client.delete(
                f"/api/v1/tenants/{tenant_code}/employees/{emp_mem_id}",
                headers=_csrf_headers(owner_client),
            )
            assert r_rev.status_code == 200
            assert (await emp_client.get(f"/api/v1/tenants/{tenant_code}/profile")).status_code in (403, 404)

            # 5. Feature flag override & tenant lifecycle (suspend -> reactivate -> non-destructive archive)
            r_ff = await sa_client.put(
                f"/api/v1/platform/tenants/{tenant_id}/feature-flags/ai_enabled",
                headers=_csrf_headers(sa_client),
                json={"enabled": True},
            )
            assert r_ff.status_code == 200
            r_tf = await owner_client.get(f"/api/v1/tenants/{tenant_code}/features")
            assert r_tf.json()["data"]["features"]["ai_enabled"] is True

            assert (
                await sa_client.post(
                    f"/api/v1/platform/tenants/{tenant_id}/suspend",
                    headers=_csrf_headers(sa_client),
                    json={"reason": "Gate test"},
                )
            ).status_code == 200
            assert (await owner_client.get(f"/api/v1/tenants/{tenant_code}/profile")).status_code in (403, 404)

            assert (
                await sa_client.post(
                    f"/api/v1/platform/tenants/{tenant_id}/reactivate",
                    headers=_csrf_headers(sa_client),
                    json={"reason": "Gate restore"},
                )
            ).status_code == 200
            assert (await owner_client.get(f"/api/v1/tenants/{tenant_code}/profile")).status_code == 200

            assert (
                await sa_client.post(
                    f"/api/v1/platform/tenants/{tenant_id}/archive",
                    headers=_csrf_headers(sa_client),
                    json={"reason": "Gate archive"},
                )
            ).status_code == 200
            assert (await owner_client.get(f"/api/v1/tenants/{tenant_code}/profile")).status_code in (403, 404)

            # Verify archival was non-destructive: PostgreSQL DB still exists
            prov_conn = await asyncpg.connect(
                get_settings()
                .PROVISIONING_DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
                .replace("sslmode=require", "ssl=require")
                .replace("-pooler.", "."),
                timeout=15,
            )
            try:
                assert (
                    await prov_conn.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", provisioned_db_name) == 1
                )
            finally:
                await prov_conn.close()

            # 6. Capacity exhaustion check (MAX_PROVISIONED_TENANTS=0 -> 503 while preserving draft)
            orig_max = get_settings().MAX_PROVISIONED_TENANTS
            get_settings().MAX_PROVISIONED_TENANTS = 0
            try:
                r_d2 = await owner_client.post(
                    "/api/v1/onboarding/drafts", headers=_csrf_headers(owner_client), json={}
                )
                d2_id = r_d2.json()["data"]["draft"]["id"]
                await owner_client.patch(
                    f"/api/v1/onboarding/drafts/{d2_id}",
                    headers=_csrf_headers(owner_client),
                    json={
                        "version": 1,
                        "current_stage": 4,
                        "business_info": {"legal_name": "Cap Test", "city": "Guntur"},
                        "industry_code": "AGRO",
                        "business_config": {},
                    },
                )
                r_cap = await owner_client.post(
                    f"/api/v1/onboarding/drafts/{d2_id}/submit",
                    headers=_csrf_headers(owner_client),
                    json={},
                )
                assert r_cap.status_code == 503
                r_d2_check = await owner_client.get(f"/api/v1/onboarding/drafts/{d2_id}")
                assert r_d2_check.status_code == 200
                assert r_d2_check.json()["data"]["draft"]["status"] == "in_progress"
            finally:
                get_settings().MAX_PROVISIONED_TENANTS = orig_max

    finally:
        if provisioned_db_name and provisioned_db_user:
            await _drop_test_tenant_db_and_role(provisioned_db_name, provisioned_db_user)
        if created_tenant_id:
            async with factory() as clean_sess:
                await clean_sess.execute(delete(Tenant).where(Tenant.id == uuid.UUID(created_tenant_id)))
                await clean_sess.commit()
        await engine.dispose()
