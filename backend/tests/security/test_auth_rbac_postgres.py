"""Live PostgreSQL integration tests for Auth, Refresh Rotation, RBAC & Tenant Security."""

import asyncio
import os
import uuid

import asyncpg
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.tokens import generate_opaque_token, hash_opaque_token
from app.core.config import Settings
from app.core.constants import IndustryCode, PlatformRoleCode
from app.database.session import get_master_session
from app.main import create_app
from app.models.master.models import (
    EmailVerificationToken,
    Industry,
    PasswordResetToken,
    PlatformRole,
    Tenant,
    TenantDatabase,
    TenantMembership,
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


@pytest.mark.asyncio
async def test_full_auth_rbac_and_tenant_security_lifecycle() -> None:
    assert TEST_MASTER_DSN
    settings = Settings(
        APP_ENV="test",
        MASTER_DATABASE_URL=TEST_MASTER_DSN,
        AUTH_JWT_SECRET="test-only-random-secret-at-least-32-characters-long",
        AUTH_COOKIE_SECURE=False,
        EMAIL_ENABLED=False,
        AUTH_RATE_LIMIT_ENABLED=True,
    )
    app = create_app(settings_override=settings)
    test_engine = create_async_engine(
        TEST_MASTER_DSN,
        pool_size=2,
        max_overflow=2,
        pool_pre_ping=True,
        connect_args={"statement_cache_size": 0},
    )
    test_factory = async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)

    async def _override_master_session():
        async with test_factory() as s:
            yield s

    app.dependency_overrides[get_master_session] = _override_master_session
    os.environ["VKR36_TEST_DUMMY_PWD"] = "dummy-pwd"
    unique_email = f"qa_{uuid.uuid4().hex[:8]}@vkr36.in"
    strong_pwd = "Vkr36!LivePgPass#2026"

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
        # 1. Register user
        r_reg = await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "QA Distributor",
                "email": unique_email,
                "password": strong_pwd,
                "confirm_password": strong_pwd,
                "preferred_language": "en",
                "accept_terms": True,
            },
        )
        assert r_reg.status_code == 202

        # 2. Login blocked before verification
        r_unver = await client.post("/api/v1/auth/login", json={"email": unique_email, "password": strong_pwd})
        assert r_unver.status_code == 401
        assert r_unver.json()["error"]["code"] == "EMAIL_NOT_VERIFIED"

        # 3. Issue verification token & verify via POST
        raw_verif = generate_opaque_token()
        async with test_factory() as s:
            await seed_master_reference_data(s)
            u = (await s.execute(select(User).where(User.email == unique_email))).scalar_one()
            s.add(
                EmailVerificationToken(
                    user_id=u.id,
                    token_hash=hash_opaque_token(raw_verif),
                    expires_at=u.created_at.replace(year=u.created_at.year + 1),
                )
            )
            await s.commit()

        r_ver = await client.post("/api/v1/auth/verify-email", json={"token": raw_verif})
        assert r_ver.status_code == 200
        assert (await client.post("/api/v1/auth/verify-email", json={"token": raw_verif})).status_code == 422

        # 4. Seed multi-tenant memberships (owner in pg_t_a, employee in pg_t_b, no membership in pg_t_c)
        async with test_factory() as s:
            ind = (await s.execute(select(Industry).where(Industry.code == IndustryCode.AGRO.value))).scalar_one()
            owner_role = (
                await s.execute(select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.BUSINESS_OWNER.value))
            ).scalar_one()
            emp_role = (
                await s.execute(select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.EMPLOYEE.value))
            ).scalar_one()
            admin_role = (
                await s.execute(
                    select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.PLATFORM_SUPER_ADMIN.value)
                )
            ).scalar_one()
            u = (await s.execute(select(User).where(User.email == unique_email))).scalar_one()

            for code, role_obj in (("pg_t_a", owner_role), ("pg_t_b", emp_role)):
                t = (await s.execute(select(Tenant).where(Tenant.tenant_code == code))).scalar_one_or_none()
                if t is None:
                    t = Tenant(tenant_code=code, business_name=f"Tenant {code}", industry_id=ind.id, status="active")
                    s.add(t)
                    await s.flush()
                    s.add(
                        TenantDatabase(
                            tenant_id=t.id,
                            db_name=f"vkr36_tenant_{code}",
                            db_host="127.0.0.1",
                            port=5432,
                            db_username=f"vkr36_u_{code}",
                            credential_ref="VKR36_TEST_DUMMY_PWD",
                            is_active=True,
                        )
                    )
                m = (
                    await s.execute(
                        select(TenantMembership).where(
                            TenantMembership.user_id == u.id, TenantMembership.tenant_id == t.id
                        )
                    )
                ).scalar_one_or_none()
                if m is None:
                    s.add(
                        TenantMembership(
                            user_id=u.id,
                            tenant_id=t.id,
                            platform_role_id=role_obj.id,
                            is_active=True,
                        )
                    )

            t_c = (await s.execute(select(Tenant).where(Tenant.tenant_code == "pg_t_c"))).scalar_one_or_none()
            if t_c is None:
                t_c = Tenant(tenant_code="pg_t_c", business_name="Tenant C", industry_id=ind.id, status="active")
                s.add(t_c)
                await s.flush()
                s.add(
                    TenantDatabase(
                        tenant_id=t_c.id,
                        db_name="vkr36_tenant_pg_t_c",
                        db_host="127.0.0.1",
                        port=5432,
                        db_username="vkr36_u_pg_t_c",
                        credential_ref="VKR36_TEST_DUMMY_PWD",
                        is_active=True,
                    )
                )
            if (
                await s.execute(
                    select(UserPlatformRole).where(
                        UserPlatformRole.user_id == u.id, UserPlatformRole.platform_role_id == admin_role.id
                    )
                )
            ).scalar_one_or_none() is None:
                s.add(UserPlatformRole(user_id=u.id, platform_role_id=admin_role.id))
            await s.commit()

        # 5. Login & cookies
        r_login = await client.post("/api/v1/auth/login", json={"email": unique_email, "password": strong_pwd})
        assert r_login.status_code == 200
        assert "vkr36_access" in client.cookies
        assert "vkr36_refresh" in client.cookies

        # 6. Refresh token rotation & reuse detection
        old_refresh = client.cookies.get("vkr36_refresh")
        r_ref = await client.post("/api/v1/auth/refresh", headers=_csrf_headers(client))
        assert r_ref.status_code == 200
        new_refresh = client.cookies.get("vkr36_refresh")
        assert new_refresh and new_refresh != old_refresh

        client.cookies.set("vkr36_refresh", old_refresh)
        r_reuse = await client.post("/api/v1/auth/refresh", headers=_csrf_headers(client))
        assert r_reuse.status_code == 401
        assert r_reuse.json()["error"]["code"] == "TOKEN_REUSE"
        assert (await client.get("/api/v1/auth/me")).status_code == 401

        # 7. Re-login and verify RBAC & multi-tenant isolation
        assert (
            await client.post("/api/v1/auth/login", json={"email": unique_email, "password": strong_pwd})
        ).status_code == 200
        assert (await client.get("/api/v1/platform/overview")).status_code == 200
        assert (await client.get("/api/v1/tenants/pg_t_a/products-preview")).status_code == 200
        assert (await client.get("/api/v1/tenants/pg_t_c/products-preview")).status_code == 404
        assert (await client.get("/api/v1/tenants/unknown_xyz/products-preview")).status_code == 404

        r_sel_a = await client.post(
            "/api/v1/auth/select-workspace",
            json={"tenant_code": "pg_t_a"},
            headers=_csrf_headers(client),
        )
        assert r_sel_a.status_code == 200
        assert "credit.approve" in r_sel_a.json()["data"]["permissions"]

        r_sel_b = await client.post(
            "/api/v1/auth/select-workspace",
            json={"tenant_code": "pg_t_b"},
            headers=_csrf_headers(client),
        )
        assert r_sel_b.status_code == 200
        assert "credit.approve" not in r_sel_b.json()["data"]["permissions"]

        # 8. Customer resource ownership check (pg_t_cust)
        cust_email = f"cust_{uuid.uuid4().hex[:8]}@vkr36.in"
        cust_pwd = "Vkr36!CustPass#2026"
        assert (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Test Customer",
                    "email": cust_email,
                    "password": cust_pwd,
                    "confirm_password": cust_pwd,
                    "preferred_language": "en",
                    "accept_terms": True,
                },
            )
        ).status_code == 202
        cust_verif = generate_opaque_token()
        async with test_factory() as s:
            cust_u = (await s.execute(select(User).where(User.email == cust_email))).scalar_one()
            cust_role = (
                await s.execute(select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.CUSTOMER.value))
            ).scalar_one()
            t_a = (await s.execute(select(Tenant).where(Tenant.tenant_code == "pg_t_a"))).scalar_one()
            s.add(
                EmailVerificationToken(
                    user_id=cust_u.id,
                    token_hash=hash_opaque_token(cust_verif),
                    expires_at=cust_u.created_at.replace(year=cust_u.created_at.year + 1),
                )
            )
            s.add(
                TenantMembership(
                    user_id=cust_u.id,
                    tenant_id=t_a.id,
                    platform_role_id=cust_role.id,
                    is_active=True,
                )
            )
            await s.commit()
            cust_id = str(cust_u.id)

        assert (await client.post("/api/v1/auth/verify-email", json={"token": cust_verif})).status_code == 200
        assert (
            await client.post("/api/v1/auth/login", json={"email": cust_email, "password": cust_pwd})
        ).status_code == 200
        # Customer can read own order resource (200)
        assert (await client.get(f"/api/v1/tenants/pg_t_a/customer-orders/{cust_id}")).status_code == 200
        # Customer cannot read another customer's order resource (403)
        other_id = str(uuid.uuid4())
        assert (await client.get(f"/api/v1/tenants/pg_t_a/customer-orders/{other_id}")).status_code == 403

        # 9. Password reset token lifecycle + session revocation
        assert (await client.post("/api/v1/auth/forgot-password", json={"email": cust_email})).status_code == 200
        reset_tok = generate_opaque_token()
        async with test_factory() as s:
            cust_u = (await s.execute(select(User).where(User.email == cust_email))).scalar_one()
            s.add(
                PasswordResetToken(
                    user_id=cust_u.id,
                    token_hash=hash_opaque_token(reset_tok),
                    expires_at=cust_u.created_at.replace(year=cust_u.created_at.year + 1),
                )
            )
            await s.commit()

        new_cust_pwd = "Vkr36!NewCustPass#2026"
        assert (
            await client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_tok, "new_password": new_cust_pwd, "confirm_password": new_cust_pwd},
            )
        ).status_code == 200
        # Reset token is single-use
        assert (
            await client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_tok, "new_password": new_cust_pwd, "confirm_password": new_cust_pwd},
            )
        ).status_code == 422
        # Prior session revoked after password reset
        assert (await client.get("/api/v1/auth/me")).status_code == 401
        # Login with new password succeeds
        assert (
            await client.post("/api/v1/auth/login", json={"email": cust_email, "password": new_cust_pwd})
        ).status_code == 200

        # 10. Logout revokes session
        assert (await client.post("/api/v1/auth/logout", headers=_csrf_headers(client))).status_code == 200
        assert (await client.get("/api/v1/auth/me")).status_code == 401

    await test_engine.dispose()
